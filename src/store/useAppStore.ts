import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  ActivityItem,
  Assignee,
  Bucket,
  Category,
  FirebaseConfigInput,
  HouseholdSettings,
  PersonId,
  Task,
  ToastMessage,
} from '../types';
import { DEFAULT_CATEGORIES } from '../data/categories';
import { createSampleActivity, createSampleTasks } from '../data/sampleTasks';
import { extractLearnableKeywords, suggestCategory } from '../lib/categorizer';
import {
  cloudAddActivity,
  cloudDeleteTask,
  cloudSaveSettings,
  cloudUploadLocalState,
  cloudUpsertTask,
  getEnvFirebaseConfig,
  initFirebaseRuntime,
  loadStoredFirebaseConfig,
  saveStoredFirebaseConfig,
  signInWithGoogle,
  signOutUser,
  subscribeHouseholdData,
  teardownFirebaseRuntime,
  watchAuth,
  type FirebaseRuntime,
} from '../lib/firebase';
import { sendNtfyNotification } from '../lib/ntfy';

const TASKS_KEY = 'our2027_tasks_v1';
const ACTIVITY_KEY = 'our2027_activity_v1';
const SETTINGS_KEY = 'our2027_settings_v1';
const ACTIVE_PERSON_KEY = 'our2027_active_person_v1';

export const DEFAULT_SETTINGS: HouseholdSettings = {
  appTitle: 'Our 2027',
  profiles: {
    me: { name: 'Thomas', email: 'thomaspavitte@gmail.com' },
    partner: { name: 'Jasmine', email: 'jasphoebe@gmail.com' },
  },
  categories: DEFAULT_CATEGORIES,
  learnedKeywords: {},
  ntfy: {
    enabled: false,
    topic: '',
    serverUrl: 'https://ntfy.sh',
    notifyOnAdd: true,
    notifyOnAssign: true,
    notifyOnComplete: false,
    notifyOnNudge: true,
  },
  theme: 'system',
};

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function mergeSettings(raw: Partial<HouseholdSettings> | null): HouseholdSettings {
  if (!raw) return DEFAULT_SETTINGS;
  const rawMe = { ...DEFAULT_SETTINGS.profiles.me, ...(raw.profiles?.me || {}) };
  if (!rawMe.name || rawMe.name === 'Me') {
    rawMe.name = 'Thomas';
  }
  const rawPartner = { ...DEFAULT_SETTINGS.profiles.partner, ...(raw.profiles?.partner || {}) };
  if (!rawPartner.email) {
    rawPartner.email = 'jasphoebe@gmail.com';
  }
  return {
    appTitle: raw.appTitle || DEFAULT_SETTINGS.appTitle,
    profiles: {
      me: rawMe,
      partner: rawPartner,
    },
    categories:
      Array.isArray(raw.categories) && raw.categories.length > 0
        ? raw.categories
        : DEFAULT_SETTINGS.categories,
    learnedKeywords: { ...(raw.learnedKeywords || {}) },
    ntfy: { ...DEFAULT_SETTINGS.ntfy, ...(raw.ntfy || {}) },
    theme: raw.theme || DEFAULT_SETTINGS.theme,
  };
}

export type SyncStatus = 'local' | 'connecting' | 'signed-out' | 'synced' | 'error';

export function useAppStore() {
  const [tasks, setTasks] = useState<Task[]>(() => loadJson(TASKS_KEY, createSampleTasks));
  const [activity, setActivity] = useState<ActivityItem[]>(() =>
    loadJson(ACTIVITY_KEY, createSampleActivity)
  );
  const [settings, setSettings] = useState<HouseholdSettings>(() =>
    mergeSettings(loadJson<Partial<HouseholdSettings> | null>(SETTINGS_KEY, () => null))
  );
  const [activePerson, setActivePersonState] = useState<PersonId>(() => {
    const saved = localStorage.getItem(ACTIVE_PERSON_KEY);
    return saved === 'partner' ? 'partner' : 'me';
  });

  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfigInput | null>(() =>
    loadStoredFirebaseConfig()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadStoredFirebaseConfig() ? 'connecting' : 'local'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [unreadActivityCount, setUnreadActivityCount] = useState<number>(0);

  const runtimeRef = useRef<FirebaseRuntime | null>(null);
  const knownTaskIdsRef = useRef<Set<string>>(new Set(tasks.map((t) => t.id)));
  const initialCloudLoadDoneRef = useRef(false);
  const activePersonRef = useRef<PersonId>(activePerson);
  activePersonRef.current = activePerson;
  const settingsRef = useRef<HouseholdSettings>(settings);
  settingsRef.current = settings;

  const isCloudLive = syncStatus === 'synced' && !!runtimeRef.current && !!authUser;

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActivePerson = useCallback((person: PersonId) => {
    setActivePersonState(person);
    localStorage.setItem(ACTIVE_PERSON_KEY, person);
  }, []);

  // Persist locally when not in cloud mode (and keep a local cache even when synced)
  useEffect(() => {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity));
  }, [activity]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark =
        settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };

    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  // Initialize Firebase whenever config changes
  useEffect(() => {
    let cancelled = false;
    let unsubAuth: (() => void) | null = null;
    let unsubData: (() => void) | null = null;

    const cleanup = async () => {
      if (unsubData) unsubData();
      if (unsubAuth) unsubAuth();
      runtimeRef.current = null;
      await teardownFirebaseRuntime();
    };

    if (!firebaseConfig) {
      setSyncStatus('local');
      setAuthUser(null);
      setSyncError(null);
      void cleanup();
      return;
    }

    setSyncStatus('connecting');
    setSyncError(null);
    initialCloudLoadDoneRef.current = false;

    initFirebaseRuntime(firebaseConfig)
      .then((runtime) => {
        if (cancelled) return;
        runtimeRef.current = runtime;

        unsubAuth = watchAuth(runtime, (user) => {
          if (cancelled) return;
          setAuthUser(user);

          if (unsubData) {
            unsubData();
            unsubData = null;
          }

          if (!user) {
            setSyncStatus('signed-out');
            return;
          }

          // Auto-select person if email matches profile
          const email = user.email?.toLowerCase().trim();
          if (email) {
            const p = settingsRef.current.profiles;
            if (p.partner.email && p.partner.email.toLowerCase().trim() === email) {
              setActivePerson('partner');
            } else if (p.me.email && p.me.email.toLowerCase().trim() === email) {
              setActivePerson('me');
            }
          }

          setSyncStatus('synced');
          setSyncError(null);

          unsubData = subscribeHouseholdData(runtime, {
            onTasks: (cloudTasks) => {
              if (initialCloudLoadDoneRef.current) {
                for (const ct of cloudTasks) {
                  if (
                    !knownTaskIdsRef.current.has(ct.id) &&
                    ct.createdBy !== activePersonRef.current
                  ) {
                    const who =
                      settingsRef.current.profiles[ct.createdBy]?.name || 'Your partner';
                    pushToast({
                      title: `${who} added "${ct.title}"`,
                      subtitle: 'Synced live from your shared list',
                      tone: 'accent',
                    });
                    setUnreadActivityCount((n) => n + 1);
                  }
                }
              }
              knownTaskIdsRef.current = new Set(cloudTasks.map((t) => t.id));
              initialCloudLoadDoneRef.current = true;
              setTasks(cloudTasks);
            },
            onActivity: (cloudActivity) => {
              setActivity(cloudActivity);
            },
            onSettings: (cloudSettings) => {
              if (cloudSettings) {
                setSettings((prev) => mergeSettings({ ...prev, ...cloudSettings }));
              }
            },
            onError: (err) => {
              setSyncStatus('error');
              setSyncError(err.message);
            },
          });
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Failed to initialize Firebase');
      });

    return () => {
      cancelled = true;
      void cleanup();
    };
  }, [firebaseConfig, pushToast, setActivePerson]);

  const getPersonName = useCallback(
    (person: PersonId) => settings.profiles[person]?.name || (person === 'me' ? 'Thomas' : 'Jasmine'),
    [settings.profiles]
  );

  const logActivity = useCallback(
    (entry: Omit<ActivityItem, 'id' | 'createdAt'>) => {
      const item: ActivityItem = {
        ...entry,
        id: uid('act'),
        createdAt: new Date().toISOString(),
      };
      setActivity((prev) => [item, ...prev].slice(0, 80));
      if (runtimeRef.current && authUser) {
        void cloudAddActivity(runtimeRef.current, item);
      }
    },
    [authUser]
  );

  const updateSettings = useCallback(
    (updater: (prev: HouseholdSettings) => HouseholdSettings) => {
      setSettings((prev) => {
        const next = updater(prev);
        if (runtimeRef.current && authUser) {
          void cloudSaveSettings(runtimeRef.current, next);
        }
        return next;
      });
    },
    [authUser]
  );

  const addTask = useCallback(
    (input: {
      title: string;
      notes?: string;
      categoryId?: string;
      categoryAutoAssigned?: boolean;
      assignee?: Assignee;
      dueDate?: string | null;
      bucket?: Bucket;
      starred?: boolean;
      link?: string;
      budget?: string;
    }) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return null;

      const auto = suggestCategory(cleanTitle, settings.categories, settings.learnedKeywords);
      const chosenCategoryId = input.categoryId || auto.categoryId;
      const isAuto = input.categoryAutoAssigned ?? !input.categoryId;

      const now = new Date().toISOString();
      const task: Task = {
        id: uid('task'),
        title: cleanTitle,
        notes: input.notes?.trim() || '',
        categoryId: chosenCategoryId,
        categoryAutoAssigned: isAuto,
        assignee: input.assignee ?? 'both',
        dueDate: input.dueDate ?? null,
        bucket: input.bucket ?? (input.dueDate ? 'this-week' : 'brain-dump'),
        starred: Boolean(input.starred),
        completed: false,
        completedAt: null,
        completedBy: null,
        createdAt: now,
        createdBy: activePerson,
        updatedAt: now,
        subtasks: [],
        link: input.link?.trim() || '',
        budget: input.budget?.trim() || '',
      };

      knownTaskIdsRef.current.add(task.id);
      setTasks((prev) => [task, ...prev]);

      if (runtimeRef.current && authUser) {
        void cloudUpsertTask(runtimeRef.current, task);
      }

      // If user explicitly picked a category different from auto-suggestion, learn it!
      if (!isAuto && chosenCategoryId !== auto.categoryId) {
        const words = extractLearnableKeywords(cleanTitle);
        if (words.length > 0) {
          updateSettings((prev) => {
            const nextLearned = { ...prev.learnedKeywords };
            for (const w of words) nextLearned[w] = chosenCategoryId;
            return { ...prev, learnedKeywords: nextLearned };
          });
        }
      }

      const cat = settings.categories.find((c) => c.id === chosenCategoryId);
      const actorName = getPersonName(activePerson);
      logActivity({
        type: 'added',
        actor: activePerson,
        taskId: task.id,
        taskTitle: task.title,
        detail: cat ? `${cat.emoji} ${cat.name}` : undefined,
      });

      if (settings.ntfy.enabled && settings.ntfy.notifyOnAdd) {
        const assigneeLabel =
          task.assignee === 'both'
            ? 'Both of us'
            : task.assignee === 'unassigned'
              ? 'Up for grabs'
              : getPersonName(task.assignee);
        void sendNtfyNotification(settings.ntfy, {
          title: `${actorName} added a task`,
          message: `${task.title}${cat ? ` · ${cat.name}` : ''} (${assigneeLabel})`,
          tags: ['memo'],
        });
      }

      return task;
    },
    [activePerson, authUser, getPersonName, logActivity, settings, updateSettings]
  );

  const updateTask = useCallback(
    (
      taskId: string,
      patch: Partial<Task>,
      options?: { learnCategory?: boolean; silent?: boolean }
    ) => {
      let previousTask: Task | undefined;
      let updatedTask: Task | undefined;

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          previousTask = t;
          updatedTask = {
            ...t,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          return updatedTask;
        })
      );

      if (!updatedTask || !previousTask) return;

      if (runtimeRef.current && authUser) {
        void cloudUpsertTask(runtimeRef.current, updatedTask);
      }

      // Learn keyword-to-category mapping when user corrects category
      if (
        options?.learnCategory &&
        patch.categoryId &&
        patch.categoryId !== previousTask.categoryId
      ) {
        const words = extractLearnableKeywords(updatedTask.title);
        if (words.length > 0) {
          const targetCatId = patch.categoryId;
          const targetCat = settings.categories.find((c) => c.id === targetCatId);
          updateSettings((prev) => {
            const nextLearned = { ...prev.learnedKeywords };
            for (const w of words) nextLearned[w] = targetCatId;
            return { ...prev, learnedKeywords: nextLearned };
          });
          pushToast({
            title: `Learned "${words[0]}" → ${targetCat?.name ?? 'category'}`,
            subtitle: 'Similar tasks will auto-sort here next time',
            tone: 'neutral',
          });
        }
      }

      // Notify on assignment change
      if (
        !options?.silent &&
        patch.assignee &&
        patch.assignee !== previousTask.assignee
      ) {
        const actorName = getPersonName(activePerson);
        const targetLabel =
          patch.assignee === 'both'
            ? 'Both'
            : patch.assignee === 'unassigned'
              ? 'Up for grabs'
              : getPersonName(patch.assignee);

        logActivity({
          type: 'assigned',
          actor: activePerson,
          taskId: updatedTask.id,
          taskTitle: updatedTask.title,
          detail: `Assigned to ${targetLabel}`,
        });

        if (
          settings.ntfy.enabled &&
          settings.ntfy.notifyOnAssign &&
          patch.assignee !== activePerson &&
          patch.assignee !== 'unassigned'
        ) {
          void sendNtfyNotification(settings.ntfy, {
            title: `${actorName} assigned a task`,
            message: `"${updatedTask.title}" → ${targetLabel}`,
            tags: ['point_right'],
          });
        }
      }
    },
    [activePerson, authUser, getPersonName, logActivity, pushToast, settings, updateSettings]
  );

  const toggleComplete = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextCompleted = !target.completed;
      const now = new Date().toISOString();

      const updated: Task = {
        ...target,
        completed: nextCompleted,
        completedAt: nextCompleted ? now : null,
        completedBy: nextCompleted ? activePerson : null,
        updatedAt: now,
      };

      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));

      if (runtimeRef.current && authUser) {
        void cloudUpsertTask(runtimeRef.current, updated);
      }

      logActivity({
        type: nextCompleted ? 'completed' : 'reopened',
        actor: activePerson,
        taskId: target.id,
        taskTitle: target.title,
      });

      if (nextCompleted) {
        pushToast({
          title: `Completed "${target.title}"`,
          tone: 'success',
          actionLabel: 'Undo',
          onAction: () => {
            const reverted: Task = {
              ...target,
              completed: false,
              completedAt: null,
              completedBy: null,
              updatedAt: new Date().toISOString(),
            };
            setTasks((prev) => prev.map((t) => (t.id === taskId ? reverted : t)));
            if (runtimeRef.current && authUser) {
              void cloudUpsertTask(runtimeRef.current, reverted);
            }
          },
        });

        if (settings.ntfy.enabled && settings.ntfy.notifyOnComplete) {
          const actorName = getPersonName(activePerson);
          void sendNtfyNotification(settings.ntfy, {
            title: `${actorName} ticked one off`,
            message: target.title,
            tags: ['white_check_mark'],
          });
        }
      }
    },
    [activePerson, authUser, getPersonName, logActivity, pushToast, settings.ntfy, tasks]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;

      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (runtimeRef.current && authUser) {
        void cloudDeleteTask(runtimeRef.current, taskId);
      }

      pushToast({
        title: `Removed "${target.title}"`,
        tone: 'neutral',
        actionLabel: 'Undo',
        onAction: () => {
          setTasks((prev) => [target, ...prev]);
          if (runtimeRef.current && authUser) {
            void cloudUpsertTask(runtimeRef.current, target);
          }
        },
      });
    },
    [authUser, pushToast, tasks]
  );

  const nudgeTask = useCallback(
    async (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;

      const actorName = getPersonName(activePerson);
      const otherPerson: PersonId = activePerson === 'me' ? 'partner' : 'me';
      const otherName = getPersonName(otherPerson);

      logActivity({
        type: 'nudged',
        actor: activePerson,
        taskId: target.id,
        taskTitle: target.title,
        detail: `Sent a gentle nudge to ${otherName}`,
      });

      if (settings.ntfy.enabled && settings.ntfy.notifyOnNudge) {
        const res = await sendNtfyNotification(settings.ntfy, {
          title: `Gentle nudge from ${actorName}`,
          message: target.title,
          tags: ['wave'],
        });
        if (res.ok) {
          pushToast({
            title: `Nudged ${otherName}`,
            subtitle: `Sent a ping for "${target.title}"`,
            tone: 'accent',
          });
        } else {
          pushToast({
            title: 'Logged nudge in Activity',
            subtitle: `Phone ping failed: ${res.error}`,
            tone: 'neutral',
          });
        }
      } else {
        pushToast({
          title: `Nudged ${otherName} in Activity`,
          subtitle: 'Enable ntfy.sh in Settings to also send a phone ping',
          tone: 'accent',
        });
      }
    },
    [activePerson, getPersonName, logActivity, pushToast, settings.ntfy, tasks]
  );

  const clearSampleTasks = useCallback(() => {
    setTasks((prev) => prev.filter((t) => !t.id.startsWith('sample-')));
    setActivity((prev) => prev.filter((a) => !a.id.startsWith('act-')));
    pushToast({ title: 'Cleared sample items', subtitle: 'Your 2027 canvas is fresh!' });
  }, [pushToast]);

  const addCategory = useCallback(
    (category: Omit<Category, 'id'>) => {
      const id =
        category.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || uid('cat');
      const uniqueId = settings.categories.some((c) => c.id === id) ? `${id}-${Date.now().toString(36).slice(-3)}` : id;
      updateSettings((prev) => ({
        ...prev,
        categories: [...prev.categories, { ...category, id: uniqueId }],
      }));
    },
    [settings.categories, updateSettings]
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      if (categoryId === 'general') return;
      updateSettings((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }));
      setTasks((prev) =>
        prev.map((t) => (t.categoryId === categoryId ? { ...t, categoryId: 'general' } : t))
      );
    },
    [updateSettings]
  );

  const connectFirebase = useCallback(
    (config: FirebaseConfigInput) => {
      saveStoredFirebaseConfig(config);
      setFirebaseConfig(config);
      pushToast({
        title: 'Firebase config saved',
        subtitle: 'Sign in with Google to start live two-person sync',
        tone: 'accent',
      });
    },
    [pushToast]
  );

  const disconnectFirebase = useCallback(() => {
    if (getEnvFirebaseConfig()) {
      pushToast({
        title: 'Using .env Firebase config',
        subtitle: 'Remove VITE_FIREBASE_* variables to switch back to local-only mode',
      });
      return;
    }
    saveStoredFirebaseConfig(null);
    setFirebaseConfig(null);
    pushToast({ title: 'Switched to Local Mode' });
  }, [pushToast]);

  const handleGoogleSignIn = useCallback(async () => {
    if (!runtimeRef.current) return;
    try {
      await signInWithGoogle(runtimeRef.current);
      pushToast({ title: 'Signed in', subtitle: 'Real-time sync is active', tone: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      setSyncError(msg);
      pushToast({ title: 'Sign-in failed', subtitle: msg });
    }
  }, [pushToast]);

  const handleSignOut = useCallback(async () => {
    if (!runtimeRef.current) return;
    await signOutUser(runtimeRef.current);
    pushToast({ title: 'Signed out' });
  }, [pushToast]);

  const pushLocalToCloud = useCallback(async () => {
    if (!runtimeRef.current || !authUser) return;
    await cloudUploadLocalState(runtimeRef.current, tasks, activity, settings);
    pushToast({
      title: 'Uploaded local list to Firebase',
      subtitle: `${tasks.length} tasks synced`,
      tone: 'success',
    });
  }, [activity, authUser, pushToast, settings, tasks]);

  const exportBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      tasks,
      activity,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `our-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [activity, settings, tasks]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as {
          tasks?: Task[];
          activity?: ActivityItem[];
          settings?: Partial<HouseholdSettings>;
        };
        if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
        if (Array.isArray(parsed.activity)) setActivity(parsed.activity);
        if (parsed.settings) setSettings(mergeSettings(parsed.settings));
        pushToast({ title: 'Backup restored', tone: 'success' });
      } catch {
        pushToast({ title: 'Invalid backup file', subtitle: 'Please select a valid JSON export.' });
      }
    },
    [pushToast]
  );

  return {
    tasks,
    activity,
    settings,
    activePerson,
    setActivePerson,
    getPersonName,
    firebaseConfig,
    isEnvFirebase: Boolean(getEnvFirebaseConfig()),
    syncStatus,
    syncError,
    authUser,
    isCloudLive,
    toasts,
    dismissToast,
    pushToast,
    unreadActivityCount,
    clearUnreadActivity: () => setUnreadActivityCount(0),
    addTask,
    updateTask,
    toggleComplete,
    deleteTask,
    nudgeTask,
    updateSettings,
    addCategory,
    deleteCategory,
    clearSampleTasks,
    connectFirebase,
    disconnectFirebase,
    handleGoogleSignIn,
    handleSignOut,
    pushLocalToCloud,
    exportBackupJson,
    importBackupJson,
  };
}
