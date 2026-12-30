import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  Cloud,
  CloudOff,
  ListTodo,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import type { HouseholdSettings, PersonId, ViewId } from '../types';
import type { SyncStatus } from '../store/useAppStore';
import { CATEGORY_COLOR_STYLES, PERSON_COLOR_STYLES } from '../data/categories';

interface SidebarProps {
  settings: HouseholdSettings;
  activeView: ViewId;
  selectedCategoryId: string | null;
  activePerson: PersonId;
  syncStatus: SyncStatus;
  unreadActivityCount: number;
  counts: {
    all: number;
    upcoming: number;
    done: number;
    byCategory: Record<string, number>;
  };
  onSelectView: (view: ViewId) => void;
  onSelectCategory: (catId: string | null) => void;
  onSwitchPerson: (person: PersonId) => void;
  onOpenActivity: () => void;
  onOpenRecap: () => void;
  onOpenSettings: (tab?: 'general' | 'categories' | 'notifications' | 'cloud') => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  settings,
  activeView,
  selectedCategoryId,
  activePerson,
  syncStatus,
  unreadActivityCount,
  counts,
  onSelectView,
  onSelectCategory,
  onSwitchPerson,
  onOpenActivity,
  onOpenRecap,
  onOpenSettings,
  onToggleTheme,
}: SidebarProps) {
  const navItems: { id: ViewId; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'all', label: 'All Tasks', icon: <ListTodo className="h-4 w-4" />, count: counts.all },
    {
      id: 'upcoming',
      label: 'Deadlines',
      icon: <CalendarClock className="h-4 w-4" />,
      count: counts.upcoming,
    },
    {
      id: 'done',
      label: 'Done',
      icon: <CheckCircle2 className="h-4 w-4" />,
      count: counts.done,
    },
  ];

  const myName = settings.profiles.me.name || 'Thomas';
  const partnerName = settings.profiles.partner.name || 'Jasmine';
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[#EAE4DA] bg-[#F5F1EA]/80 px-3.5 py-5 md:flex dark:border-[#2A2622] dark:bg-[#1A1816]">
      {/* Brand */}
      <div className="mb-5 flex items-center justify-between px-2">
        <div>
          <h1 className="font-editorial text-[28px] leading-none text-[#1E1C1A] dark:text-[#F2EFE9]">
            {settings.appTitle}
          </h1>
          <button
            type="button"
            onClick={() => onOpenSettings('cloud')}
            className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7D766C] transition hover:text-[#D9532F] dark:text-[#989187]"
          >
            {syncStatus === 'synced' ? (
              <>
                <Cloud className="h-3 w-3 text-[#288B53]" />
                <span className="text-[#1B683C] dark:text-[#7CE0A6]">Live Sync</span>
              </>
            ) : syncStatus === 'signed-out' ? (
              <>
                <Cloud className="h-3 w-3 text-[#DC8A0B]" />
                <span>Sign in to sync</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3 w-3" />
                <span>Local · Set up sync</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title="Switch light/dark theme"
          className="rounded-xl p-2 text-[#7D766C] transition hover:bg-[#E9E2D7] hover:text-[#1E1C1A] dark:hover:bg-[#2A2723] dark:hover:text-white"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      {/* Primary views */}
      <nav className="space-y-1">
        {navItems.map((item) => {
          const active = activeView === item.id && !selectedCategoryId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectCategory(null);
                onSelectView(item.id);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-white text-[#1E1C1A] shadow-xs ring-1 ring-[#E6DFD4] dark:bg-[#262320] dark:text-[#F2EFE9] dark:ring-[#35312C]'
                  : 'text-[#5C564E] hover:bg-[#ECE6DC]/70 hover:text-[#1E1C1A] dark:text-[#B3ACA2] dark:hover:bg-[#25221E] dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className={active ? 'text-[#D9532F]' : 'text-[#8D867C]'}>{item.icon}</span>
                {item.label}
              </span>
              <span
                className={`text-xs ${
                  active ? 'font-semibold text-[#D9532F]' : 'text-[#9A9389]'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Color-coded Categories */}
      <div className="mt-6 flex-1 overflow-y-auto">
        <div className="mb-1.5 flex items-center justify-between px-3">
          <span className="text-[11px] font-semibold tracking-wider text-[#8E877D] uppercase">
            Categories
          </span>
          {selectedCategoryId && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="text-[11px] font-medium text-[#D9532F] hover:underline"
            >
              All
            </button>
          )}
        </div>

        <div className="space-y-0.5">
          {settings.categories.map((cat) => {
            const count = counts.byCategory[cat.id] || 0;
            const active = selectedCategoryId === cat.id;
            const cStyle = CATEGORY_COLOR_STYLES[cat.color];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectView('all');
                  onSelectCategory(active ? null : cat.id);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-sm transition ${
                  active
                    ? `${cStyle.headerBg} font-semibold ${cStyle.headerText}`
                    : 'text-[#5C564E] hover:bg-[#ECE6DC]/60 dark:text-[#B3ACA2] dark:hover:bg-[#25221E]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cStyle.dot}`} />
                  <span className="truncate">{cat.name}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                      active ? cStyle.countPill : 'text-[#9A9389]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom switcher & controls */}
      <div className="mt-4 space-y-2 border-t border-[#E6DFD4] pt-4 dark:border-[#2C2824]">
        <div>
          <p className="mb-1.5 px-1 text-[10px] font-semibold tracking-wider text-[#968F85] uppercase">
            Adding as
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAE3D8] p-1 dark:bg-[#25221E]">
            {(['me', 'partner'] as PersonId[]).map((pid) => {
              const label = pid === 'me' ? myName : partnerName;
              const isCurrent = activePerson === pid;
              const pStyle = PERSON_COLOR_STYLES[pid];
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => onSwitchPerson(pid)}
                  className={`flex items-center justify-center gap-1.5 truncate rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                    isCurrent
                      ? pStyle.solid
                      : 'text-[#706960] hover:text-[#1E1C1A] dark:text-[#989187]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      isCurrent ? 'bg-white' : pStyle.dot
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRecap}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#F2CFC4] bg-[#FDF0EB] px-3 py-2 text-xs font-semibold text-[#A9391A] transition hover:bg-[#FCE4DB] dark:border-[#5C2D20] dark:bg-[#2F1D18] dark:text-[#FFA68A]"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Weekly Recap
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenActivity}
            className="relative flex items-center justify-center gap-1.5 rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-xs font-semibold text-[#524C44] transition hover:border-[#D2C7B7] dark:border-[#322E29] dark:bg-[#22201D] dark:text-[#D1CBC1]"
          >
            <Bell className="h-3.5 w-3.5" />
            Activity
            {unreadActivityCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D9532F] px-1 text-[10px] font-bold text-white">
                {unreadActivityCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('general')}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-xs font-semibold text-[#524C44] transition hover:border-[#D2C7B7] dark:border-[#322E29] dark:bg-[#22201D] dark:text-[#D1CBC1]"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
        </div>
      </div>
    </aside>
  );
}
