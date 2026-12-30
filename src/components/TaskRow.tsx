import { Calendar, Check, ListChecks } from 'lucide-react';
import type { Category, HouseholdSettings, Task } from '../types';
import { CATEGORY_COLOR_STYLES, PERSON_COLOR_STYLES } from '../data/categories';
import { getDueStatus } from '../lib/dates';

interface TaskRowProps {
  task: Task;
  category?: Category;
  settings: HouseholdSettings;
  showCategoryBadge: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onToggleComplete: () => void;
}

export function TaskRow({
  task,
  category,
  settings,
  showCategoryBadge,
  isSelected,
  onSelect,
  onToggleComplete,
}: TaskRowProps) {
  const due = getDueStatus(task.dueDate);
  const completedSubtasks = task.subtasks.filter((s) => s.done).length;
  const myName = settings.profiles.me.name || 'Thomas';
  const partnerName = settings.profiles.partner.name || 'Jasmine';

  const catStyle = category ? CATEGORY_COLOR_STYLES[category.color] : CATEGORY_COLOR_STYLES.stone;
  const personStyle = PERSON_COLOR_STYLES[task.assignee];

  const assigneeLabel =
    task.assignee === 'both'
      ? 'Shared'
      : task.assignee === 'partner'
        ? partnerName
        : task.assignee === 'me'
          ? myName
          : 'Open';

  const dueTextClass =
    due.urgency === 'overdue'
      ? 'text-[#C62828] dark:text-[#F87171]'
      : due.urgency === 'today'
        ? 'text-[#C84A24] dark:text-[#FB923C]'
        : 'text-[#847D73] dark:text-[#9C958B]';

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
      className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer ${
        isSelected
          ? 'bg-[#FAF6EE] dark:bg-[#2A2622]'
          : 'hover:bg-[#FAF8F4]/80 dark:hover:bg-[#262320]'
      } ${task.completed ? 'opacity-60' : ''}`}
    >
      {/* Category-colored tactile checkbox */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label={task.completed ? 'Mark task incomplete' : 'Complete task'}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
          task.completed
            ? `animate-check-pop text-white ${catStyle.checkboxFill}`
            : catStyle.checkboxRing
        }`}
      >
        {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
      </button>

      {/* Clean title + minimal inline meta only when needed */}
      <div className="min-w-0 flex-1">
        <p
          className={`text-[15px] leading-snug font-medium ${
            task.completed
              ? 'text-[#8E877D] line-through dark:text-[#7F7970]'
              : 'text-[#1E1C1A] dark:text-[#F2EFE9]'
          }`}
        >
          {task.title}
        </p>

        {(task.dueDate || task.subtasks.length > 0 || (showCategoryBadge && category)) && (
          <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs">
            {showCategoryBadge && category && (
              <span className={`inline-flex items-center gap-1 font-semibold ${catStyle.headerText}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${catStyle.dot}`} />
                {category.name}
              </span>
            )}

            {task.dueDate && (
              <span className={`inline-flex items-center gap-1 font-medium ${dueTextClass}`}>
                <Calendar className="h-3 w-3" />
                {due.label}
              </span>
            )}

            {task.subtasks.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[#8D867C] dark:text-[#9A9389]">
                <ListChecks className="h-3 w-3" />
                {completedSubtasks}/{task.subtasks.length}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Unmistakable right-aligned color badge for Me / Jasmine / Shared */}
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${personStyle.pill}`}
      >
        {task.assignee === 'both' ? (
          <span className="flex -space-x-0.5">
            <span className="h-2 w-2 rounded-full bg-[#2563EB] ring-1 ring-white dark:ring-[#211F1C]" />
            <span className="h-2 w-2 rounded-full bg-[#C8286B] ring-1 ring-white dark:ring-[#211F1C]" />
          </span>
        ) : (
          <span className={`h-2 w-2 rounded-full ${personStyle.dot}`} />
        )}
        <span>{assigneeLabel}</span>
      </span>
    </div>
  );
}
