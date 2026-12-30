import { useEffect, useState } from 'react';
import {
  BellRing,
  Calendar,
  Check,
  ExternalLink,
  Link2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { Assignee, Bucket, HouseholdSettings, Task } from '../types';
import { addDaysIso, formatRelativeTime, nextWeekendIso, todayIso } from '../lib/dates';

interface TaskDetailDrawerProps {
  task: Task | null;
  settings: HouseholdSettings;
  onClose: () => void;
  onUpdate: (
    taskId: string,
    patch: Partial<Task>,
    options?: { learnCategory?: boolean; silent?: boolean }
  ) => void;
  onToggleComplete: (taskId: string) => void;
  onDelete: (taskId: string) => void;
  onNudge: (taskId: string) => void;
}

const BUCKETS: { id: Bucket; label: string }[] = [
  { id: 'brain-dump', label: 'Brain Dump' },
  { id: 'this-week', label: 'This Week' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'someday', label: 'Someday 2027' },
];

export function TaskDetailDrawer({
  task,
  settings,
  onClose,
  onUpdate,
  onToggleComplete,
  onDelete,
  onNudge,
}: TaskDetailDrawerProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const [link, setLink] = useState('');
  const [budget, setBudget] = useState('');

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes);
    setLink(task.link);
    setBudget(task.budget);
    setNewSubtask('');
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const myName = settings.profiles.me.name || 'Me';
  const partnerName = settings.profiles.partner.name || 'Jasmine';
  const creatorName = settings.profiles[task.createdBy]?.name || task.createdBy;

  const commitTitle = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== task.title) {
      onUpdate(task.id, { title: trimmed }, { silent: true });
    } else if (!trimmed) {
      setTitle(task.title);
    }
  };

  const commitNotes = () => {
    if (notes !== task.notes) {
      onUpdate(task.id, { notes }, { silent: true });
    }
  };

  const commitLink = () => {
    if (link.trim() !== task.link) {
      onUpdate(task.id, { link: link.trim() }, { silent: true });
    }
  };

  const commitBudget = () => {
    if (budget.trim() !== task.budget) {
      onUpdate(task.id, { budget: budget.trim() }, { silent: true });
    }
  };

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newSubtask.trim();
    if (!text) return;
    const next = [
      ...task.subtasks,
      { id: `st-${Date.now().toString(36)}`, text, done: false },
    ];
    onUpdate(task.id, { subtasks: next }, { silent: true });
    setNewSubtask('');
  };

  const toggleSubtask = (subId: string) => {
    const next = task.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    onUpdate(task.id, { subtasks: next }, { silent: true });
  };

  const removeSubtask = (subId: string) => {
    const next = task.subtasks.filter((s) => s.id !== subId);
    onUpdate(task.id, { subtasks: next }, { silent: true });
  };

  const assignees: { id: Assignee; label: string }[] = [
    { id: 'both', label: 'Both of us' },
    { id: 'me', label: myName },
    { id: 'partner', label: partnerName },
    { id: 'unassigned', label: 'Up for grabs' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1E1C1A]/25 backdrop-blur-[2px] transition-opacity dark:bg-black/50"
      />

      {/* Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E8E1D6] bg-[#FAF8F4] shadow-2xl dark:border-[#302C27] dark:bg-[#1B1917]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE4DA] px-5 py-4 dark:border-[#2C2824]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleComplete(task.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                task.completed
                  ? 'border-[#4F7A5B] bg-[#4F7A5B] text-white'
                  : 'border-[#DDD4C6] bg-white text-[#4C463F] hover:border-[#4F7A5B] hover:text-[#4F7A5B] dark:border-[#3B3630] dark:bg-[#24211E] dark:text-[#D1CBC1]'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {task.completed ? 'Completed' : 'Mark done'}
            </button>

            <button
              type="button"
              onClick={() => onUpdate(task.id, { starred: !task.starred }, { silent: true })}
              className={`rounded-full border p-1.5 transition ${
                task.starred
                  ? 'border-[#D49B35]/40 bg-[#D49B35]/15 text-[#B8801A] dark:text-[#F2C97D]'
                  : 'border-[#DDD4C6] bg-white text-[#8D867C] hover:text-[#D49B35] dark:border-[#3B3630] dark:bg-[#24211E]'
              }`}
              title={task.starred ? 'Remove focus' : 'Mark as focus'}
            >
              <Star className={`h-3.5 w-3.5 ${task.starred ? 'fill-current' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="rounded-xl p-1.5 text-[#7D766C] transition hover:bg-[#ECE6DC] hover:text-[#1E1C1A] dark:hover:bg-[#2C2824] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Title & Notes */}
          <div className="paper-card rounded-2xl p-4">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="w-full bg-transparent text-lg font-semibold text-[#1E1C1A] focus:outline-none dark:text-[#F2EFE9]"
            />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={commitNotes}
              rows={3}
              placeholder="Add notes, measurements, ideas, or context…"
              className="mt-2 w-full resize-none bg-transparent text-sm leading-relaxed text-[#5C564E] placeholder:text-[#A49D93] focus:outline-none dark:text-[#C5BEB4] dark:placeholder:text-[#736D65]"
            />
          </div>

          {/* Assignee */}
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wide text-[#7D766C] uppercase">
              Who’s on this?
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {assignees.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onUpdate(task.id, { assignee: a.id })}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                    task.assignee === a.id
                      ? 'border-[#C8643B] bg-[#C8643B]/10 text-[#9F4724] dark:bg-[#C8643B]/20 dark:text-[#F1A382]'
                      : 'border-[#E6DFD4] bg-white text-[#524C44] hover:border-[#D3C9B9] dark:border-[#302C27] dark:bg-[#22201D] dark:text-[#C7C0B6]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category (with learning feedback) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold tracking-wide text-[#7D766C] uppercase">
                Category
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#9A9389]">
                <Sparkles className="h-3 w-3 text-[#C8643B]" />
                Changes teach auto-sort
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {settings.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    onUpdate(
                      task.id,
                      { categoryId: cat.id, categoryAutoAssigned: false },
                      { learnCategory: true, silent: true }
                    )
                  }
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                    task.categoryId === cat.id
                      ? 'border-[#C8643B] bg-[#C8643B]/10 text-[#1E1C1A] dark:bg-[#C8643B]/20 dark:text-[#F2EFE9]'
                      : 'border-[#E6DFD4] bg-white text-[#524C44] hover:border-[#D3C9B9] dark:border-[#302C27] dark:bg-[#22201D] dark:text-[#C7C0B6]'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span className="truncate">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Deadline & Horizon */}
          <div className="paper-card space-y-3 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#7D766C] uppercase">
                <Calendar className="h-3.5 w-3.5" /> Deadline
              </span>
              {task.dueDate && (
                <button
                  type="button"
                  onClick={() => onUpdate(task.id, { dueDate: null }, { silent: true })}
                  className="text-xs font-medium text-[#9A9389] hover:text-[#B83B3B]"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Today', date: todayIso() },
                { label: 'Tomorrow', date: addDaysIso(1) },
                { label: 'Weekend', date: nextWeekendIso() },
                { label: 'Next Week', date: addDaysIso(7) },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() =>
                    onUpdate(
                      task.id,
                      {
                        dueDate: opt.date,
                        bucket: task.bucket === 'brain-dump' ? 'this-week' : task.bucket,
                      },
                      { silent: true }
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    task.dueDate === opt.date
                      ? 'bg-[#C8643B] text-white'
                      : 'bg-[#FAF8F4] text-[#524C44] hover:bg-[#EFEAE0] dark:bg-[#2B2824] dark:text-[#D1CBC1]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="date"
              value={task.dueDate || ''}
              onChange={(e) =>
                onUpdate(task.id, { dueDate: e.target.value || null }, { silent: true })
              }
              className="w-full rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#1A1816] dark:text-[#F2EFE9]"
            />

            <div className="pt-1">
              <label className="mb-1.5 block text-xs font-semibold tracking-wide text-[#7D766C] uppercase">
                Timeframe
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {BUCKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onUpdate(task.id, { bucket: b.id }, { silent: true })}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                      task.bucket === b.id
                        ? 'border-[#C8643B] bg-[#C8643B]/10 text-[#9F4724] dark:bg-[#C8643B]/20 dark:text-[#F1A382]'
                        : 'border-[#EAE4DA] bg-[#FAF8F4] text-[#5C564E] hover:border-[#D4CBB9] dark:border-[#322E29] dark:bg-[#2A2723] dark:text-[#C5BEB4]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Subtasks mini-checklist */}
          <div className="paper-card rounded-2xl p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-[#7D766C] uppercase">
                Mini Checklist
              </span>
              {task.subtasks.length > 0 && (
                <span className="text-xs text-[#9A9389]">
                  {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length} done
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {task.subtasks.map((st) => (
                <div
                  key={st.id}
                  className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1 hover:bg-[#FAF8F4] dark:hover:bg-[#282521]"
                >
                  <button
                    type="button"
                    onClick={() => toggleSubtask(st.id)}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                      st.done
                        ? 'border-[#4F7A5B] bg-[#4F7A5B] text-white'
                        : 'border-[#C5BDB2] hover:border-[#7D766C] dark:border-[#554F47]'
                    }`}
                  >
                    {st.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className={`flex-1 text-sm ${
                      st.done ? 'text-[#9A9389] line-through' : 'text-[#2B2825] dark:text-[#E5DFD6]'
                    }`}
                  >
                    {st.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSubtask(st.id)}
                    className="rounded p-1 text-[#A49D93] opacity-0 transition hover:text-[#B83B3B] group-hover:opacity-100"
                    aria-label="Remove step"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSubtask} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add a step…"
                className="flex-1 rounded-xl border border-[#E6DFD4] bg-[#FAF8F4] px-3 py-1.5 text-sm text-[#1E1C1A] placeholder:text-[#A49D93] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#1A1816] dark:text-[#F2EFE9]"
              />
              <button
                type="submit"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFEAE0] text-[#524C44] transition hover:bg-[#C8643B] hover:text-white dark:bg-[#2E2A26] dark:text-[#D1CBC1]"
                aria-label="Add step"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Link & Rough Budget */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="paper-card rounded-2xl p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#7D766C] uppercase">
                <Link2 className="h-3.5 w-3.5" /> Reference Link
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  onBlur={commitLink}
                  placeholder="bunnings.com.au/…"
                  className="w-full bg-transparent text-sm text-[#1E1C1A] placeholder:text-[#A49D93] focus:outline-none dark:text-[#F2EFE9]"
                />
                {link.trim() && (
                  <a
                    href={link.startsWith('http') ? link : `https://${link}`}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg p-1 text-[#526D82] hover:bg-[#F3EFE8] dark:text-[#A4C1D8]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="paper-card rounded-2xl p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#7D766C] uppercase">
                <Wallet className="h-3.5 w-3.5" /> Rough Budget
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                onBlur={commitBudget}
                placeholder="e.g. $150"
                className="w-full bg-transparent text-sm text-[#1E1C1A] placeholder:text-[#A49D93] focus:outline-none dark:text-[#F2EFE9]"
              />
            </div>
          </div>

          <p className="text-center text-xs text-[#9A9389]">
            Added by {creatorName} · {formatRelativeTime(task.createdAt)}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-[#EAE4DA] bg-[#FAF8F4] px-5 py-3.5 dark:border-[#2C2824] dark:bg-[#1B1917]">
          <button
            type="button"
            onClick={() => onNudge(task.id)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C8643B]/30 bg-[#C8643B]/10 px-3.5 py-2 text-xs font-semibold text-[#9F4724] transition hover:bg-[#C8643B]/18 dark:text-[#F1A382]"
          >
            <BellRing className="h-3.5 w-3.5" />
            Send gentle nudge
          </button>

          <button
            type="button"
            onClick={() => {
              onDelete(task.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#8E877D] transition hover:bg-[#B83B3B]/10 hover:text-[#B83B3B]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </aside>
    </div>
  );
}
