import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudOff,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { Assignee, Bucket, GroupBy, Task, ViewId } from './types';
import { useAppStore } from './store/useAppStore';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { QuickAdd } from './components/QuickAdd';
import { TaskRow } from './components/TaskRow';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { ActivityDrawer } from './components/ActivityDrawer';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { getDueStatus } from './lib/dates';

type PersonFilter = 'all' | Assignee;

const BUCKET_LABELS: Record<Bucket, { title: string; emoji: string }> = {
  'this-week': { title: 'This Week', emoji: '🎯' },
  upcoming: { title: 'Upcoming', emoji: '🗓️' },
  'brain-dump': { title: 'Brain Dump', emoji: '💡' },
  someday: { title: 'Someday in 2027', emoji: '✨' },
};

export default function App() {
  const store = useAppStore();

  const [activeView, setActiveView] = useState<ViewId>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [personFilter, setPersonFilter] = useState<PersonFilter>('all');
  const [groupBy, setGroupBy] = useState<GroupBy>('category');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [activityOpen, setActivityOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');

  const categoryMap = useMemo(() => {
    const map = new Map(store.settings.categories.map((c) => [c.id, c]));
    return map;
  }, [store.settings.categories]);

  const counts = useMemo(() => {
    const activeTasks = store.tasks.filter((t) => !t.completed);
    const byCategory: Record<string, number> = {};
    for (const t of activeTasks) {
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + 1;
    }
    return {
      all: activeTasks.length,
      brainDump: activeTasks.filter((t) => t.bucket === 'brain-dump' && !t.dueDate).length,
      upcoming: activeTasks.filter((t) => Boolean(t.dueDate)).length,
      done: store.tasks.filter((t) => t.completed).length,
      byCategory,
    };
  }, [store.tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return store.tasks
      .filter((t) => {
        if (activeView === 'done') {
          if (!t.completed) return false;
        } else {
          if (t.completed) return false;
          if (activeView === 'brain-dump' && (t.bucket !== 'brain-dump' || Boolean(t.dueDate))) {
            return false;
          }
          if (activeView === 'upcoming' && !t.dueDate) {
            return false;
          }
        }

        if (selectedCategoryId && t.categoryId !== selectedCategoryId) return false;

        if (personFilter !== 'all') {
          if (personFilter === 'me' && t.assignee !== 'me' && t.assignee !== 'both') return false;
          if (personFilter === 'partner' && t.assignee !== 'partner' && t.assignee !== 'both')
            return false;
          if (personFilter === 'both' && t.assignee !== 'both') return false;
          if (personFilter === 'unassigned' && t.assignee !== 'unassigned') return false;
        }

        if (q) {
          const catName = categoryMap.get(t.categoryId)?.name.toLowerCase() || '';
          const haystack = `${t.title} ${t.notes} ${catName} ${t.subtasks.map((s) => s.text).join(' ')}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (activeView === 'done') {
          return (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt);
        }
        if (activeView === 'upcoming') {
          return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
        }
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [activeView, categoryMap, personFilter, searchQuery, selectedCategoryId, store.tasks]);

  const effectiveGroupBy: GroupBy =
    activeView === 'upcoming'
      ? 'due'
      : activeView === 'done' || selectedCategoryId
        ? 'none'
        : groupBy;

  const groupedTasks = useMemo(() => {
    if (effectiveGroupBy === 'none') {
      return [{ key: 'flat', title: '', emoji: '', tasks: filteredTasks }];
    }

    if (effectiveGroupBy === 'category') {
      const groups: { key: string; title: string; emoji: string; tasks: Task[] }[] = [];
      for (const cat of store.settings.categories) {
        const list = filteredTasks.filter((t) => t.categoryId === cat.id);
        if (list.length > 0) {
          groups.push({ key: cat.id, title: cat.name, emoji: cat.emoji, tasks: list });
        }
      }
      const uncategorized = filteredTasks.filter((t) => !categoryMap.has(t.categoryId));
      if (uncategorized.length > 0) {
        groups.push({ key: 'other', title: 'Other', emoji: '📝', tasks: uncategorized });
      }
      return groups;
    }

    if (effectiveGroupBy === 'bucket') {
      const order: Bucket[] = ['this-week', 'upcoming', 'brain-dump', 'someday'];
      return order
        .map((b) => ({
          key: b,
          title: BUCKET_LABELS[b].title,
          emoji: BUCKET_LABELS[b].emoji,
          tasks: filteredTasks.filter((t) => t.bucket === b),
        }))
        .filter((g) => g.tasks.length > 0);
    }

    // Group by due urgency
    const buckets: Record<string, { title: string; emoji: string; tasks: Task[] }> = {
      overdue: { title: 'Overdue', emoji: '⏰', tasks: [] },
      today: { title: 'Today', emoji: '☀️', tasks: [] },
      soon: { title: 'Coming Up This Week', emoji: '📅', tasks: [] },
      later: { title: 'Later in 2027', emoji: '🗓️', tasks: [] },
      none: { title: 'No Deadline', emoji: '💭', tasks: [] },
    };

    for (const t of filteredTasks) {
      const u = getDueStatus(t.dueDate).urgency;
      if (u === 'overdue') buckets.overdue.tasks.push(t);
      else if (u === 'today') buckets.today.tasks.push(t);
      else if (u === 'tomorrow' || u === 'soon') buckets.soon.tasks.push(t);
      else if (u === 'later') buckets.later.tasks.push(t);
      else buckets.none.tasks.push(t);
    }

    return Object.entries(buckets)
      .filter(([, g]) => g.tasks.length > 0)
      .map(([key, g]) => ({ key, ...g }));
  }, [categoryMap, effectiveGroupBy, filteredTasks, store.settings.categories]);

  const selectedTask = useMemo(
    () => store.tasks.find((t) => t.id === selectedTaskId) || null,
    [selectedTaskId, store.tasks]
  );

  const myName = store.settings.profiles.me.name || 'Me';
  const partnerName = store.settings.profiles.partner.name || 'Jasmine';
  const selectedCategory = selectedCategoryId ? categoryMap.get(selectedCategoryId) : null;

  const viewHeading = selectedCategory
    ? `${selectedCategory.emoji} ${selectedCategory.name}`
    : activeView === 'all'
      ? 'Shared Action List'
      : activeView === 'brain-dump'
        ? 'Brain Dump'
        : activeView === 'upcoming'
          ? 'Upcoming Deadlines'
          : '2027 Done Together';

  const viewSubheading = selectedCategory
    ? `Auto-sorted tasks & ideas in ${selectedCategory.name}`
    : activeView === 'all'
      ? `${myName} & ${partnerName} · Automatically sorted by category`
      : activeView === 'brain-dump'
        ? 'Capture rough ideas, house wishes, and someday thoughts — no deadline needed'
        : activeView === 'upcoming'
          ? 'Everything with a target date, in chronological order'
          : `${counts.done} ${counts.done === 1 ? 'thing' : 'things'} accomplished together so far`;

  const toggleGroupCollapse = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTheme = () => {
    store.updateSettings((prev) => {
      const darkNow = document.documentElement.classList.contains('dark');
      return { ...prev, theme: darkNow ? 'light' : 'dark' };
    });
  };

  const openSettings = (tab: SettingsTab = 'general') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const isDark =
    store.settings.theme === 'dark' ||
    (store.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const personFilterPills: { id: PersonFilter; label: string }[] = [
    { id: 'all', label: 'Everyone' },
    { id: 'me', label: myName },
    { id: 'partner', label: partnerName },
    { id: 'both', label: 'Together' },
    { id: 'unassigned', label: 'Up for grabs' },
  ];

  const defaultAssigneeForQuickAdd: Assignee =
    personFilter === 'me' || personFilter === 'partner' || personFilter === 'unassigned'
      ? personFilter
      : 'both';

  const defaultBucketForQuickAdd: Bucket =
    activeView === 'brain-dump'
      ? 'brain-dump'
      : activeView === 'upcoming'
        ? 'this-week'
        : 'brain-dump';

  return (
    <div className="flex min-h-dvh bg-[#FAF8F4] text-[#1E1C1A] dark:bg-[#161513] dark:text-[#F2EFE9]">
      <Sidebar
        settings={store.settings}
        activeView={activeView}
        selectedCategoryId={selectedCategoryId}
        activePerson={store.activePerson}
        syncStatus={store.syncStatus}
        unreadActivityCount={store.unreadActivityCount}
        counts={counts}
        onSelectView={setActiveView}
        onSelectCategory={setSelectedCategoryId}
        onSwitchPerson={store.setActivePerson}
        onOpenActivity={() => {
          setActivityOpen(true);
          store.clearUnreadActivity();
        }}
        onOpenSettings={openSettings}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-28 md:pb-12">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#EAE4DA] bg-[#FAF8F4]/92 px-4 py-3 backdrop-blur-md md:hidden dark:border-[#2A2622] dark:bg-[#161513]/92">
          <div>
            <span className="font-editorial text-2xl leading-none">{store.settings.appTitle}</span>
            <button
              type="button"
              onClick={() => openSettings('cloud')}
              className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#EFEAE0] px-2 py-0.5 text-[10px] font-semibold text-[#6E685F] dark:bg-[#262320] dark:text-[#ABA49A]"
            >
              {store.syncStatus === 'synced' ? (
                <>
                  <Cloud className="h-2.5 w-2.5 text-[#4F7A5B]" /> Live
                </>
              ) : (
                <>
                  <CloudOff className="h-2.5 w-2.5" /> Local
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                store.setActivePerson(store.activePerson === 'me' ? 'partner' : 'me')
              }
              className="rounded-full border border-[#E5DDD1] bg-white px-2.5 py-1 text-xs font-semibold text-[#4C463F] dark:border-[#35312C] dark:bg-[#24211E] dark:text-[#D1CBC1]"
              title="Tap to switch who is adding tasks"
            >
              As: {store.getPersonName(store.activePerson)}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl p-1.5 text-[#7D766C]"
              aria-label="Toggle dark mode"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-8 sm:pt-9">
          {/* Page Header */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-editorial text-4xl leading-tight tracking-tight text-[#1E1C1A] sm:text-[42px] dark:text-[#F2EFE9]">
                {viewHeading}
              </h2>
              <p className="mt-1 text-sm text-[#7D766C] dark:text-[#9A9389]">{viewSubheading}</p>
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9389]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks or notes…"
                className="w-full rounded-xl border border-[#E6DFD4] bg-white py-2 pl-9 pr-8 text-sm text-[#1E1C1A] placeholder:text-[#A19A90] focus:border-[#C8643B] focus:outline-none dark:border-[#302C27] dark:bg-[#201E1B] dark:text-[#F2EFE9]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9A9389] hover:text-[#1E1C1A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Quick-Add Brain Dump Composer */}
          {activeView !== 'done' && (
            <div className="mb-6">
              <QuickAdd
                settings={store.settings}
                defaultBucket={defaultBucketForQuickAdd}
                defaultAssignee={defaultAssigneeForQuickAdd}
                defaultCategoryId={selectedCategoryId}
                onAdd={(input) => {
                  store.addTask(input);
                }}
              />
            </div>
          )}

          {/* Filter & Grouping Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {personFilterPills.map((pill) => {
                const active = personFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setPersonFilter(pill.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#1E1C1A] text-[#FAF8F4] dark:bg-[#F2EFE9] dark:text-[#171614]'
                        : 'border border-[#E6DFD4] bg-white text-[#5C564E] hover:border-[#CFC4B4] dark:border-[#302C27] dark:bg-[#201E1B] dark:text-[#B5AEA4]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {activeView !== 'upcoming' && activeView !== 'done' && !selectedCategoryId && (
              <div className="flex items-center gap-1.5 text-xs text-[#7D766C]">
                <span>Group:</span>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as GroupBy)}
                  aria-label="Group tasks by"
                  className="rounded-lg border border-[#E6DFD4] bg-white px-2.5 py-1 text-xs font-semibold text-[#3D3832] focus:border-[#C8643B] focus:outline-none dark:border-[#302C27] dark:bg-[#201E1B] dark:text-[#DFD9D0]"
                >
                  <option value="category">Category (auto)</option>
                  <option value="bucket">Timeframe</option>
                  <option value="due">Deadline</option>
                  <option value="none">Flat list</option>
                </select>
              </div>
            )}
          </div>

          {/* Mobile category horizontal strip */}
          {activeView === 'all' && (
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden">
              <button
                type="button"
                onClick={() => setSelectedCategoryId(null)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                  !selectedCategoryId
                    ? 'bg-[#C8643B] text-white'
                    : 'bg-[#EFEAE0] text-[#5C564E] dark:bg-[#262320] dark:text-[#B5AEA4]'
                }`}
              >
                All categories
              </button>
              {store.settings.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategoryId(selectedCategoryId === cat.id ? null : cat.id)
                  }
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#C8643B] text-white'
                      : 'bg-[#EFEAE0] text-[#5C564E] dark:bg-[#262320] dark:text-[#B5AEA4]'
                  }`}
                >
                  {cat.emoji} {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Task Groups */}
          {filteredTasks.length === 0 ? (
            <div className="paper-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C8643B]/10 text-[#C8643B]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-editorial text-2xl text-[#1E1C1A] dark:text-[#F2EFE9]">
                {searchQuery
                  ? 'No matching tasks'
                  : activeView === 'done'
                    ? 'Nothing ticked off yet'
                    : 'All clear here'}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-[#7D766C] dark:text-[#9A9389]">
                {searchQuery
                  ? 'Try a different keyword or clear the person filter.'
                  : activeView === 'done'
                    ? 'Completed tasks will gather here as your 2027 highlight reel.'
                    : 'Drop an idea in the quick-add box above and it will sort itself into the right category.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedTasks.map((group) => {
                const collapsed = Boolean(collapsedGroups[group.key]);
                return (
                  <section key={group.key}>
                    {group.title && (
                      <button
                        type="button"
                        onClick={() => toggleGroupCollapse(group.key)}
                        className="mb-2.5 flex w-full items-center gap-2 px-1 text-left group"
                      >
                        <span className="text-[#9A9389] transition group-hover:text-[#1E1C1A] dark:group-hover:text-white">
                          {collapsed ? (
                            <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                        <span className="text-base">{group.emoji}</span>
                        <h3 className="text-sm font-bold tracking-tight text-[#3A3530] dark:text-[#E5DFD6]">
                          {group.title}
                        </h3>
                        <span className="rounded-full bg-[#EFEAE0] px-2 py-0.5 text-[11px] font-semibold text-[#7D766C] dark:bg-[#292622] dark:text-[#9E978D]">
                          {group.tasks.length}
                        </span>
                      </button>
                    )}

                    {!collapsed && (
                      <div className="space-y-2">
                        {group.tasks.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            category={categoryMap.get(task.categoryId)}
                            settings={store.settings}
                            showCategoryBadge={effectiveGroupBy !== 'category'}
                            isSelected={selectedTaskId === task.id}
                            onSelect={() => setSelectedTaskId(task.id)}
                            onToggleComplete={() => store.toggleComplete(task.id)}
                            onToggleStar={() =>
                              store.updateTask(
                                task.id,
                                { starred: !task.starred },
                                { silent: true }
                              )
                            }
                            onNudge={() => void store.nudgeTask(task.id)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <MobileNav
        activeView={activeView}
        unreadActivityCount={store.unreadActivityCount}
        onSelectView={(v) => {
          setSelectedCategoryId(null);
          setActiveView(v);
        }}
        onOpenActivity={() => {
          setActivityOpen(true);
          store.clearUnreadActivity();
        }}
        onOpenSettings={() => openSettings('general')}
      />

      <TaskDetailDrawer
        task={selectedTask}
        settings={store.settings}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={store.updateTask}
        onToggleComplete={store.toggleComplete}
        onDelete={store.deleteTask}
        onNudge={(id) => void store.nudgeTask(id)}
      />

      <ActivityDrawer
        open={activityOpen}
        activity={store.activity}
        settings={store.settings}
        onClose={() => setActivityOpen(false)}
        onSelectTask={(taskId) => {
          const exists = store.tasks.some((t) => t.id === taskId);
          if (exists) setSelectedTaskId(taskId);
        }}
      />

      <SettingsModal
        key={`${settingsOpen}-${settingsTab}`}
        open={settingsOpen}
        initialTab={settingsTab}
        settings={store.settings}
        firebaseConfig={store.firebaseConfig}
        isEnvFirebase={store.isEnvFirebase}
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        authUser={store.authUser}
        hasSampleTasks={store.tasks.some((t) => t.id.startsWith('sample-'))}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={store.updateSettings}
        onAddCategory={store.addCategory}
        onDeleteCategory={store.deleteCategory}
        onClearSamples={store.clearSampleTasks}
        onConnectFirebase={store.connectFirebase}
        onDisconnectFirebase={store.disconnectFirebase}
        onGoogleSignIn={store.handleGoogleSignIn}
        onSignOut={store.handleSignOut}
        onPushLocalToCloud={store.pushLocalToCloud}
        onExportBackup={store.exportBackupJson}
        onImportBackup={store.importBackupJson}
      />

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}
