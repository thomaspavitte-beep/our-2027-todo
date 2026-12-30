import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { ActivityItem, FirebaseConfigInput, HouseholdSettings, Task } from '../types';

const STORAGE_KEY = 'our2027_firebase_config_v1';

export function getEnvFirebaseConfig(): FirebaseConfigInput | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '';
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain:
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket:
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
    householdId: import.meta.env.VITE_HOUSEHOLD_ID?.trim() || 'our-2027',
  };
}

export function loadStoredFirebaseConfig(): FirebaseConfigInput | null {
  const envConfig = getEnvFirebaseConfig();
  if (envConfig) return envConfig;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfigInput>;
    if (!parsed.apiKey || !parsed.projectId) return null;
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain?.trim() || `${parsed.projectId.trim()}.firebaseapp.com`,
      projectId: parsed.projectId.trim(),
      storageBucket:
        parsed.storageBucket?.trim() || `${parsed.projectId.trim()}.firebasestorage.app`,
      messagingSenderId: parsed.messagingSenderId?.trim() || '',
      appId: parsed.appId?.trim() || '',
      householdId: parsed.householdId?.trim() || 'our-2027',
    };
  } catch {
    return null;
  }
}

export function saveStoredFirebaseConfig(config: FirebaseConfigInput | null): void {
  if (!config) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }
}

export interface FirebaseRuntime {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  householdId: string;
}

let activeRuntime: FirebaseRuntime | null = null;

export async function initFirebaseRuntime(
  config: FirebaseConfigInput
): Promise<FirebaseRuntime> {
  if (activeRuntime) {
    try {
      await deleteApp(activeRuntime.app);
    } catch {
      // ignore teardown errors
    }
    activeRuntime = null;
  }

  for (const existing of getApps()) {
    try {
      await deleteApp(existing);
    } catch {
      // ignore
    }
  }

  const app = initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  });

  const auth = getAuth(app);
  const db = getFirestore(app);
  activeRuntime = {
    app,
    auth,
    db,
    householdId: config.householdId || 'our-2027',
  };
  return activeRuntime;
}

export async function teardownFirebaseRuntime(): Promise<void> {
  if (activeRuntime) {
    try {
      await deleteApp(activeRuntime.app);
    } catch {
      // ignore
    }
    activeRuntime = null;
  }
}

export function watchAuth(
  runtime: FirebaseRuntime,
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(runtime.auth, callback);
}

export async function signInWithGoogle(runtime: FirebaseRuntime): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(runtime.auth, provider);
  return result.user;
}

export async function signOutUser(runtime: FirebaseRuntime): Promise<void> {
  await fbSignOut(runtime.auth);
}

export function subscribeHouseholdData(
  runtime: FirebaseRuntime,
  handlers: {
    onTasks: (tasks: Task[]) => void;
    onActivity: (items: ActivityItem[]) => void;
    onSettings: (settings: Partial<HouseholdSettings> | null) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const { db, householdId } = runtime;
  const tasksRef = collection(db, 'households', householdId, 'tasks');
  const activityRef = query(
    collection(db, 'households', householdId, 'activity'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  const settingsRef = doc(db, 'households', householdId, 'meta', 'settings');

  const unsubTasks = onSnapshot(
    tasksRef,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Task);
      handlers.onTasks(list);
    },
    (err) => handlers.onError(err)
  );

  const unsubActivity = onSnapshot(
    activityRef,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ActivityItem);
      handlers.onActivity(list);
    },
    (err) => handlers.onError(err)
  );

  const unsubSettings = onSnapshot(
    settingsRef,
    (snap) => {
      handlers.onSettings(snap.exists() ? (snap.data() as Partial<HouseholdSettings>) : null);
    },
    (err) => handlers.onError(err)
  );

  return () => {
    unsubTasks();
    unsubActivity();
    unsubSettings();
  };
}

export async function cloudUpsertTask(runtime: FirebaseRuntime, task: Task): Promise<void> {
  const ref = doc(runtime.db, 'households', runtime.householdId, 'tasks', task.id);
  await setDoc(ref, task, { merge: true });
}

export async function cloudDeleteTask(runtime: FirebaseRuntime, taskId: string): Promise<void> {
  const ref = doc(runtime.db, 'households', runtime.householdId, 'tasks', taskId);
  await deleteDoc(ref);
}

export async function cloudAddActivity(
  runtime: FirebaseRuntime,
  item: ActivityItem
): Promise<void> {
  const ref = doc(runtime.db, 'households', runtime.householdId, 'activity', item.id);
  await setDoc(ref, item);
}

export async function cloudSaveSettings(
  runtime: FirebaseRuntime,
  settings: HouseholdSettings
): Promise<void> {
  const ref = doc(runtime.db, 'households', runtime.householdId, 'meta', 'settings');
  await setDoc(ref, settings, { merge: true });
}

export async function cloudUploadLocalState(
  runtime: FirebaseRuntime,
  tasks: Task[],
  activity: ActivityItem[],
  settings: HouseholdSettings
): Promise<void> {
  const batch = writeBatch(runtime.db);
  for (const t of tasks) {
    batch.set(doc(runtime.db, 'households', runtime.householdId, 'tasks', t.id), t);
  }
  for (const a of activity.slice(0, 40)) {
    batch.set(doc(runtime.db, 'households', runtime.householdId, 'activity', a.id), a);
  }
  batch.set(doc(runtime.db, 'households', runtime.householdId, 'meta', 'settings'), settings);
  await batch.commit();
}
