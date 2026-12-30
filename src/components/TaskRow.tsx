import { BellRing, Calendar, Check, ExternalLink, ListChecks, Star } from 'lucide-react';
import type { Category, HouseholdSettings, Task } from '../types';
import { CATEGORY_COLOR_STYLES } from '../data/categories';
import { getDueStatus } from '../lib/dates';

interface TaskRowProps {
  task: Task;
  category?: Category;
  settings: HouseholdSettings;
  showCategoryBadge: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onToggleComplete: () => void;
  onToggleStar: () => void;
  onNudge: () => void;
}

export function TaskRow({
  task,
  category,
  settings,
  showCategoryBadge,
  isSelected,
  onSelect,
  onToggleComplete,
  onToggleStar,
  onNudge,
}: TaskRowProps) {
  const due = getDueStatus(task.dueDate);
  const completedSubtasks = task.subtasks.filter((s) => s.done).length;
  const myName = settings.profiles.me.name || 'Me';
  const partnerName = settings.profiles.partner.name || 'Jasmine';

  const assigneeMeta =
    task.assignee === 'both'
      ? {
          label: 'Both',
          cls: 'bg-[#C8643B]/10 text-[#9B4927] dark:bg-[#C8643B]/20 dark:text-[#F0A484]',
          dot: 'bg-[#C8643B]',
        }
      : task.assignee === 'partner'
        ? {
            label: partnerName,
            cls: 'bg-[#8A5A7D]/10 text-[#6A3E5F] dark:bg-[#8A5A7D]/22 dark:text-[#DDAAD0]',
            dot: 'bg-[#8A5A7D]',
          }
        : task.assignee === 'me'
          ? {
              label: myName,
              cls: 'bg-[#4F7A5B]/10 text-[#355A40] dark:bg-[#4F7A5B]/22 dark:text-[#98C8A4]',
              dot: 'bg-[#4F7A5B]',
            }
          : {
              label: 'Up for grabs',
              cls: 'bg-[#7D756B]/10 text-[#6B645C] dark:bg-[#7D756B]/20 dark:text-[#BEB7AD]',
              dot: 'bg-[#A19A90]',
            };

  const dueClasses =
    due.urgency === 'overdue'
      ? 'text-[#B83B3B] bg-[#B83B3B]/10 dark:text-[#F08A8A] dark:bg-[#B83B3B]/20'
      : due.urgency === 'today'
        ? 'text-[#B54E24] bg-[#C8643B]/12 dark:text-[#F2A382] dark:bg-[#C8643B]/22'
        : due.urgency === 'tomorrow'
          ? 'text-[#966614] bg-[#C48B28]/12 dark:text-[#ECC26E] dark:bg-[#C48B28]/20'
          : 'text-[#6E685F] bg-[#F3EFE8] dark:text-[#ACA59B] dark:bg-[#2C2925]';

  const catStyle = category ? CATEGORY_COLOR_STYLES[category.color] : CATEGORY_COLOR_STYLES.stone;

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group flex items-start gap-3.5 rounded-2xl border px-4 py-3.5 transition-all cursor-pointer ${
        isSelected
          ? 'border-[#C8643B]/50 bg-[#FFFDF9] shadow-sm ring-2 ring-[#C8643B]/15 dark:border-[#C8643B]/60 dark:bg-[#262320]'
          : 'border-[#ECE6DC] bg-white hover:border-[#DCD3C5] hover:shadow-[0_2px_10px_-4px_rgba(30,28,26,0.08)] dark:border-[#2C2824] dark:bg-[#201E1B] dark:hover:border-[#3D3832]'
      } ${task.completed ? 'opacity-65' : ''}`}
    >
      {/* Tactile Things-style circular checkbox */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label={task.completed ? 'Mark task incomplete' : 'Complete task'}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.75px] transition-all ${
          task.completed
            ? 'animate-check-pop border-[#4F7A5B] bg-[#4F7A5B] text-white'
            : task.starred
              ? 'border-[#C8643B] bg-[#C8643B]/6 hover:bg-[#C8643B]/16'
              : 'border-[#C9C1B6] hover:border-[#8D857A] dark:border-[#554F47] dark:hover:border-[#9E968B]'
        }`}
      >
        {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
      </button>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-[15px] leading-snug font-medium ${
              task.completed
                ? 'text-[#8E877D] line-through dark:text-[#7F7970]'
                : 'text-[#1E1C1A] dark:text-[#F2EFE9]'
            }`}
          >
            {task.title}
          </p>

          {/* Subtle quick actions on hover */}
          <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            {!task.completed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNudge();
                }}
                title="Send a gentle nudge"
                className="rounded-lg p-1 text-[#9A9389] transition hover:bg-[#F3EFE7] hover:text-[#C8643B] dark:hover:bg-[#312D28]"
              >
                <BellRing className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar();
              }}
              title={task.starred ? 'Remove focus' : 'Mark as focus'}
              className={`rounded-lg p-1 transition hover:bg-[#F3EFE7] dark:hover:bg-[#312D28] ${
                task.starred ? 'text-[#D49B35] opacity-100!' : 'text-[#9A9389] hover:text-[#D49B35]'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${task.starred ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {task.notes && (
          <p className="mt-0.5 line-clamp-1 text-xs text-[#7D766C] dark:text-[#989187]">
            {task.notes}
          </p>
        )}

        {/* Compact meta pills */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {showCategoryBadge && category && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${catStyle.badge}`}
            >
              <span>{category.emoji}</span>
              <span>{category.name}</span>
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${assigneeMeta.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${assigneeMeta.dot}`} />
            {assigneeMeta.label}
          </span>

          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${dueClasses}`}
            >
              <Calendar className="h-3 w-3" />
              {due.label}
            </span>
          )}

          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[11px] font-medium text-[#6B645C] dark:bg-[#2C2925] dark:text-[#ABA49A]">
              <ListChecks className="h-3 w-3" />
              {completedSubtasks}/{task.subtasks.length}
            </span>
          )}

          {task.budget && (
            <span className="rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[11px] font-medium text-[#6B645C] dark:bg-[#2C2925] dark:text-[#ABA49A]">
              {task.budget}
            </span>
          )}

          {task.link && (
            <a
              href={task.link.startsWith('http') ? task.link : `https://${task.link}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE8] px-2 py-0.5 text-[11px] font-medium text-[#526D82] hover:underline dark:bg-[#2C2925] dark:text-[#A4C1D8]"
            >
              <ExternalLink className="h-2.5 w-2.5" />
              Link
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
