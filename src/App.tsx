import { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronRight, Cloud, LogIn, Moon, Search, Sparkles, Sun, X } from 'lucide-react';
import type { Assignee, Category, Task, ViewId } from './types';
import { useAppStore } from './store/useAppStore';
import { CATEGORY_COLOR_STYLES, PERSON_COLOR_STYLES } from './data/categories';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { QuickAdd } from './components/QuickAdd';
import { TaskRow } from './components/TaskRow';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { ActivityDrawer } from './components/ActivityDrawer';
import { WeeklyRecapModal } from './components/WeeklyRecapModal';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { getDueStatus } from './lib/dates';

type PersonFilter = 'all' | 'me' | 'partner' | 'both';

interface TaskGroup {
  key: string;
  title: string;
  emoji: string;
  category?: Category;
  tasks: Task[];
}

export default function App() {
  const store = useAppStore();

  const [activeView, setActiveView] = useState<ViewId>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [personFilter, setPersonFilter] = useState<PersonFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [activityOpen, setActivityOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');

  const categoryMap = useMemo(
    () => new Map(store.settings.categories.map((c) => [c.id, c])),
    [store.settings.categories]
  );

  const counts = useMemo(() => {
    const activeTasks = store.tasks.filter((t) => !t.completed);
    const byCategory: Record<string, number> = {};
    for (const t of activeTasks) {
      byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + 1;
    }
    return {
      all: activeTasks.length,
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
          if (activeView === 'upcoming' && !t.dueDate) return false;
        }

        if (selectedCategoryId && t.categoryId !== selectedCategoryId) return false;

        if (personFilter !== 'all') {
          if (personFilter === 'me' && t.assignee !== 'me' && t.assignee !== 'both') return false;
          if (personFilter === 'partner' && t.assignee !== 'partner' && t.assignee !== 'both')
            return false;
          if (personFilter === 'both' && t.assignee !== 'both') return false;
        }

        if (q) {
          const catName = categoryMap.get(t.categoryId)?.name.toLowerCase() || '';
          const haystack = `${t.title} ${t.notes} ${catName}`.toLowerCase();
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
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [activeView, categoryMap, personFilter, searchQuery, selectedCategoryId, store.tasks]);

  const groupedTasks: TaskGroup[] = useMemo(() => {
    if (activeView === 'done') {
      return [{ key: 'done', title: '', emoji: '', tasks: filteredTasks }];
    }

    if (activeView === 'upcoming') {
      const buckets: Record<string, { title: string; emoji: string; tasks: Task[] }> = {
        overdue: { title: 'Overdue', emoji: '⏰', tasks: [] },
        today: { title: 'Today', emoji: '☀️', tasks: [] },
        soon: { title: 'This Week', emoji: '📅', tasks: [] },
        later: { title: 'Later', emoji: '🗓️', tasks: [] },
      };

      for (const t of filteredTasks) {
        const u = getDueStatus(t.dueDate).urgency;
        if (u === 'overdue') buckets.overdue.tasks.push(t);
        else if (u === 'today') buckets.today.tasks.push(t);
        else if (u === 'tomorrow' || u === 'soon') buckets.soon.tasks.push(t);
        else buckets.later.tasks.push(t);
      }

      return Object.entries(buckets)
        .filter(([, g]) => g.tasks.length > 0)
        .map(([key, g]) => ({ key, ...g }));
    }

    // Default: Group cleanly by vibrant color-coded Category
    const groups: TaskGroup[] = [];
    for (const cat of store.settings.categories) {
      const list = filteredTasks.filter((t) => t.categoryId === cat.id);
      if (list.length > 0) {
        groups.push({ key: cat.id, title: cat.name, emoji: cat.emoji, category: cat, tasks: list });
      }
    }
    const uncategorized = filteredTasks.filter((t) => !categoryMap.has(t.categoryId));
    if (uncategorized.length > 0) {
      groups.push({ key: 'other', title: 'Other', emoji: '📝', tasks: uncategorized });
    }
    return groups;
  }, [activeView, categoryMap, filteredTasks, store.settings.categories]);

  const selectedTask = useMemo(
    () => store.tasks.find((t) => t.id === selectedTaskId) || null,
    [selectedTaskId, store.tasks]
  );

  const myName = store.settings.profiles.me.name || 'Thomas';
  const partnerName = store.settings.profiles.partner.name || 'Jasmine';
  const selectedCategory = selectedCategoryId ? categoryMap.get(selectedCategoryId) : null;

  const viewHeading = selectedCategory
    ? selectedCategory.name
    : activeView === 'all'
      ? store.settings.appTitle
      : activeView === 'upcoming'
        ? 'Deadlines'
        : 'Done in 2027';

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

  const defaultAssigneeForQuickAdd: Assignee =
    personFilter === 'me' || personFilter === 'partner' ? personFilter : 'both';

  const activePersonStyle = PERSON_COLOR_STYLES[store.activePerson];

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
        onOpenRecap={() => setRecapOpen(true)}
        onOpenSettings={openSettings}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-28 md:pb-12">
        <div className="mx-auto max-w-2xl px-4 pt-5 sm:px-8 sm:pt-9">
          {/* Clean, airy header */}
          <header className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {selectedCategory && (
                <span
                  className={`h-3.5 w-3.5 shrink-0 rounded-full ${CATEGORY_COLOR_STYLES[selectedCategory.color].dot}`}
                />
              )}
              <h2 className="font-editorial truncate text-[34px] leading-none tracking-tight text-[#1E1C1A] sm:text-[42px] dark:text-[#F2EFE9]">
                {viewHeading}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Mobile active-person colored pill */}
              <button
                type="button"
                onClick={() =>
                  store.setActivePerson(store.activePerson === 'me' ? 'partner' : 'me')
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold md:hidden ${activePersonStyle.pill}`}
                title="Tap to switch who is adding tasks"
              >
                <span className={`h-2 w-2 rounded-full ${activePersonStyle.dot}`} />
                {store.getPersonName(store.activePerson)}
              </button>

              <button
                type="button"
                onClick={() => setRecapOpen(true)}
                aria-label="Open weekly recap"
                title="Weekly Recap"
                className="rounded-xl p-2 text-[#A9391A] transition hover:bg-[#FDF0EB] dark:text-[#FFA68A] dark:hover:bg-[#2F1D18]"
              >
                <BarChart3 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  if (searchOpen) setSearchQuery('');
                }}
                aria-label="Search tasks"
                className={`rounded-xl p-2 transition ${
                  searchOpen || searchQuery
                    ? 'bg-[#1E1C1A] text-white dark:bg-[#F2EFE9] dark:text-[#161513]'
                    : 'text-[#7D766C] hover:bg-[#EFEAE0] dark:hover:bg-[#2A2723]'
                }`}
              >
                <Search className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle dark mode"
                className="rounded-xl p-2 text-[#7D766C] hover:bg-[#EFEAE0] md:hidden dark:hover:bg-[#2A2723]"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Expandable Search Input (hidden unless opened) */}
          {searchOpen && (
            <div className="animate-fade-up relative mb-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9389]" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks…"
                className="paper-card w-full rounded-2xl py-2.5 pl-10 pr-9 text-sm text-[#1E1C1A] placeholder:text-[#A19A90] focus:border-[#D9532F] focus:outline-none dark:text-[#F2EFE9]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9A9389]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Firebase Sign-In Banner when cloud is configured */}
          {store.syncStatus === 'signed-out' && (
            <div className="paper-card animate-fade-up mb-4 flex items-center justify-between gap-3 rounded-2xl border-[#3563A8]/30 bg-[#EEF4FC] px-4 py-3 dark:border-[#213A5E] dark:bg-[#172336]">
              <div className="flex min-w-0 items-center gap-2.5">
                <Cloud className="h-4 w-4 shrink-0 text-[#3563A8] dark:text-[#93BCFA]" />
                <p className="truncate text-xs font-medium text-[#234880] dark:text-[#BFDBFE]">
                  Sign in to sync live across devices
                </p>
              </div>
              <button
                type="button"
                onClick={() => void store.handleGoogleSignIn()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            </div>
          )}

          {store.syncStatus === 'error' && store.syncError && (
            <div className="mb-4 rounded-2xl border border-[#DC4469]/35 bg-[#FDF0F4] px-4 py-3 text-xs text-[#A62445] dark:border-[#5C1F31] dark:bg-[#2F161E] dark:text-[#FFA5BB]">
              <strong>Sync paused:</strong> {store.syncError}
            </div>
          )}

          {/* Bare-bones Quick-Add */}
          {activeView !== 'done' && (
            <div className="mb-4">
              <QuickAdd
                settings={store.settings}
                defaultBucket={activeView === 'upcoming' ? 'this-week' : 'brain-dump'}
                defaultAssignee={defaultAssigneeForQuickAdd}
                defaultCategoryId={selectedCategoryId}
                onAdd={(input) => {
                  store.addTask(input);
                }}
              />
            </div>
          )}

          {/* Color-coded Person Filter Bar (doubles as unmistakable color legend!) */}
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPersonFilter('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                personFilter === 'all'
                  ? 'bg-[#1E1C1A] text-white shadow-xs dark:bg-[#F2EFE9] dark:text-[#161513]'
                  : 'bg-white text-[#5C564E] ring-1 ring-inset ring-[#E6DFD4] hover:bg-[#F3EFE8] dark:bg-[#211F1C] dark:text-[#B5AEA4] dark:ring-[#322E29]'
              }`}
            >
              All
            </button>

            {(
              [
                { id: 'me', label: myName },
                { id: 'partner', label: partnerName },
                { id: 'both', label: 'Shared' },
              ] as const
            ).map((pill) => {
              const active = personFilter === pill.id;
              const style = PERSON_COLOR_STYLES[pill.id];
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setPersonFilter(active ? 'all' : pill.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active ? style.activeFilter : style.idleFilter
                  }`}
                >
                  {pill.id === 'both' ? (
                    <span className="flex -space-x-0.5">
                      <span
                        className={`h-2 w-2 rounded-full ring-1 ${
                          active
                            ? 'bg-white ring-[#D97706]'
                            : 'bg-[#2563EB] ring-[#FFFBEB] dark:ring-[#451A03]'
                        }`}
                      />
                      <span
                        className={`h-2 w-2 rounded-full ring-1 ${
                          active
                            ? 'bg-white/75 ring-[#D97706]'
                            : 'bg-[#C8286B] ring-[#FFFBEB] dark:ring-[#451A03]'
                        }`}
                      />
                    </span>
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${active ? 'bg-white' : style.dot}`}
                    />
                  )}
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Grouped Category Cards */}
          {filteredTasks.length === 0 ? (
            <div className="paper-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D9532F]/12 text-[#D9532F]">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-editorial text-2xl text-[#1E1C1A] dark:text-[#F2EFE9]">
                {searchQuery
                  ? 'No matches'
                  : activeView === 'done'
                    ? 'Nothing ticked off yet'
                    : 'All clear'}
              </h3>
              <p className="mt-1 text-sm text-[#847D73] dark:text-[#9A9389]">
                {searchQuery
                  ? 'Try another search word.'
                  : 'Add something above and it will auto-sort into its category.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedTasks.map((group) => {
                const collapsed = Boolean(collapsedGroups[group.key]);
                const cStyle = group.category
                  ? CATEGORY_COLOR_STYLES[group.category.color]
                  : CATEGORY_COLOR_STYLES.stone;

                return (
                  <section
                    key={group.key}
                    className={`overflow-hidden rounded-2xl border bg-white shadow-[0_1px_3px_rgba(30,28,26,0.04)] dark:bg-[#201E1B] ${cStyle.cardBorder}`}
                  >
                    {group.title && (
                      <button
                        type="button"
                        onClick={() => toggleGroupCollapse(group.key)}
                        className={`flex w-full items-center justify-between px-4 py-2.5 text-left transition ${cStyle.headerBg}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`h-2.5 w-2.5 rounded-full ${cStyle.dot}`} />
                          <span className="text-sm">{group.emoji}</span>
                          <h3 className={`text-[13px] font-bold tracking-tight ${cStyle.headerText}`}>
                            {group.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cStyle.countPill}`}
                          >
                            {group.tasks.length}
                          </span>
                          <span className={`${cStyle.headerText} opacity-70`}>
                            {collapsed ? (
                              <ChevronRight className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </span>
                        </div>
                      </button>
                    )}

                    {!collapsed && (
                      <div className="divide-y divide-[#F2ECE2] dark:divide-[#2B2824]">
                        {group.tasks.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            category={categoryMap.get(task.categoryId)}
                            settings={store.settings}
                            showCategoryBadge={!group.category}
                            isSelected={selectedTaskId === task.id}
                            onSelect={() => setSelectedTaskId(task.id)}
                            onToggleComplete={() => store.toggleComplete(task.id)}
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

      <WeeklyRecapModal
        open={recapOpen}
        tasks={store.tasks}
        settings={store.settings}
        onClose={() => setRecapOpen(false)}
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
