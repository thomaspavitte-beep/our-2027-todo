import { Bell, CalendarClock, CheckCircle2, Layers, Lightbulb, Settings } from 'lucide-react';
import type { ViewId } from '../types';

interface MobileNavProps {
  activeView: ViewId;
  unreadActivityCount: number;
  onSelectView: (view: ViewId) => void;
  onOpenActivity: () => void;
  onOpenSettings: () => void;
}

export function MobileNav({
  activeView,
  unreadActivityCount,
  onSelectView,
  onOpenActivity,
  onOpenSettings,
}: MobileNavProps) {
  const items: { id: ViewId; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All', icon: <Layers className="h-5 w-5" /> },
    { id: 'brain-dump', label: 'Dump', icon: <Lightbulb className="h-5 w-5" /> },
    { id: 'upcoming', label: 'Due', icon: <CalendarClock className="h-5 w-5" /> },
    { id: 'done', label: 'Done', icon: <CheckCircle2 className="h-5 w-5" /> },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#EAE4DA] bg-[#FAF8F4]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden dark:border-[#2C2824] dark:bg-[#171614]/95">
      <div className="mx-auto grid max-w-lg grid-cols-6">
        {items.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition ${
                active ? 'text-[#C8643B]' : 'text-[#847D73] dark:text-[#989187]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenActivity}
          className="relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold text-[#847D73] dark:text-[#989187]"
        >
          <Bell className="h-5 w-5" />
          <span>Feed</span>
          {unreadActivityCount > 0 && (
            <span className="absolute right-3 top-0.5 h-2 w-2 rounded-full bg-[#C8643B]" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold text-[#847D73] dark:text-[#989187]"
        >
          <Settings className="h-5 w-5" />
          <span>Setup</span>
        </button>
      </div>
    </nav>
  );
}
