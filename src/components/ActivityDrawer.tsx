import { Bell, BellRing, CheckCircle2, PlusCircle, RotateCcw, Users, X } from 'lucide-react';
import type { ActivityItem, HouseholdSettings } from '../types';
import { formatRelativeTime } from '../lib/dates';

interface ActivityDrawerProps {
  open: boolean;
  activity: ActivityItem[];
  settings: HouseholdSettings;
  onClose: () => void;
  onSelectTask: (taskId: string) => void;
}

export function ActivityDrawer({
  open,
  activity,
  settings,
  onClose,
  onSelectTask,
}: ActivityDrawerProps) {
  if (!open) return null;

  const getName = (actor: ActivityItem['actor']) =>
    settings.profiles[actor]?.name || (actor === 'me' ? 'Thomas' : 'Jasmine');

  const getMeta = (item: ActivityItem) => {
    switch (item.type) {
      case 'added':
        return {
          icon: <PlusCircle className="h-4 w-4 text-[#C8643B]" />,
          verb: 'added',
        };
      case 'completed':
        return {
          icon: <CheckCircle2 className="h-4 w-4 text-[#4F7A5B]" />,
          verb: 'completed',
        };
      case 'reopened':
        return {
          icon: <RotateCcw className="h-4 w-4 text-[#8E877D]" />,
          verb: 'reopened',
        };
      case 'assigned':
        return {
          icon: <Users className="h-4 w-4 text-[#526D82]" />,
          verb: 'updated',
        };
      case 'nudged':
        return {
          icon: <BellRing className="h-4 w-4 text-[#C48B28]" />,
          verb: 'nudged about',
        };
      default:
        return {
          icon: <Bell className="h-4 w-4 text-[#8E877D]" />,
          verb: 'updated',
        };
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1E1C1A]/25 backdrop-blur-[2px] dark:bg-black/50"
      />
      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[#E8E1D6] bg-[#FAF8F4] shadow-2xl dark:border-[#302C27] dark:bg-[#1B1917]">
        <div className="flex items-center justify-between border-b border-[#EAE4DA] px-5 py-4 dark:border-[#2C2824]">
          <div>
            <h2 className="font-editorial text-2xl text-[#1E1C1A] dark:text-[#F2EFE9]">
              Activity
            </h2>
            <p className="text-xs text-[#8B847A]">
              Live updates between {settings.profiles.me.name} & {settings.profiles.partner.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#7D766C] hover:bg-[#ECE6DC] dark:hover:bg-[#2C2824]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {activity.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bell className="h-8 w-8 text-[#C5BDB2]" />
              <p className="mt-3 text-sm font-medium text-[#6E685F]">No activity yet</p>
              <p className="mt-1 text-xs text-[#9A9389]">
                New tasks, completions, and nudges will show up here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activity.map((item) => {
                const { icon, verb } = getMeta(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTask(item.taskId);
                      onClose();
                    }}
                    className="paper-card flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition hover:border-[#D4CBB9] dark:hover:border-[#433D36]"
                  >
                    <div className="mt-0.5 shrink-0">{icon}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-[#2B2825] dark:text-[#EAE4DB]">
                        <span className="font-semibold">{getName(item.actor)}</span>{' '}
                        <span className="text-[#6E685F] dark:text-[#A39C92]">{verb}</span>{' '}
                        <span className="font-medium">“{item.taskTitle}”</span>
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#968F85]">
                        <span>{formatRelativeTime(item.createdAt)}</span>
                        {item.detail && (
                          <>
                            <span>·</span>
                            <span>{item.detail}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
