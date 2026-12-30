import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Plus, Sparkles, Star, Users, X } from 'lucide-react';
import type { Assignee, Bucket, HouseholdSettings } from '../types';
import { CATEGORY_COLOR_STYLES } from '../data/categories';
import { parseQuickAddInput, suggestCategory } from '../lib/categorizer';
import { addDaysIso, getDueStatus, nextWeekendIso, todayIso } from '../lib/dates';

interface QuickAddProps {
  settings: HouseholdSettings;
  defaultBucket: Bucket;
  defaultAssignee: Assignee;
  defaultCategoryId: string | null;
  onAdd: (input: {
    title: string;
    categoryId: string;
    categoryAutoAssigned: boolean;
    assignee: Assignee;
    dueDate: string | null;
    bucket: Bucket;
    starred: boolean;
  }) => void;
}

const BUCKET_OPTIONS: { id: Bucket; label: string }[] = [
  { id: 'brain-dump', label: 'Brain Dump' },
  { id: 'this-week', label: 'This Week' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'someday', label: 'Someday' },
];

export function QuickAdd({
  settings,
  defaultBucket,
  defaultAssignee,
  defaultCategoryId,
  onAdd,
}: QuickAddProps) {
  const [rawText, setRawText] = useState('');
  const [manualCategoryId, setManualCategoryId] = useState<string | null>(defaultCategoryId);
  const [assignee, setAssignee] = useState<Assignee>(defaultAssignee);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>(defaultBucket);
  const [starred, setStarred] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showDateMenu, setShowDateMenu] = useState(false);
  const [showCatMenu, setShowCatMenu] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBucket(defaultBucket);
  }, [defaultBucket]);

  useEffect(() => {
    setManualCategoryId(defaultCategoryId);
  }, [defaultCategoryId]);

  useEffect(() => {
    setAssignee(defaultAssignee);
  }, [defaultAssignee]);

  // Global keyboard shortcut: press "n" or "/" when not in an input to jump to quick-add
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inField) return;
      if (e.key === 'n' || e.key === '/') {
        e.preventDefault();
        setExpanded(true);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const parsed = useMemo(() => parseQuickAddInput(rawText, settings), [rawText, settings]);

  const autoSuggestion = useMemo(
    () => suggestCategory(parsed.cleanTitle, settings.categories, settings.learnedKeywords),
    [parsed.cleanTitle, settings.categories, settings.learnedKeywords]
  );

  const effectiveCategoryId =
    manualCategoryId || parsed.detectedCategoryId || autoSuggestion.categoryId;
  const effectiveCategory =
    settings.categories.find((c) => c.id === effectiveCategoryId) || settings.categories[0];
  const isAutoSorted = !manualCategoryId && !parsed.detectedCategoryId;

  const effectiveAssignee = parsed.detectedAssignee ?? assignee;
  const effectiveDueDate = parsed.detectedDueDate ?? dueDate;
  const effectiveBucket = parsed.detectedBucket ?? (effectiveDueDate ? (bucket === 'brain-dump' ? 'this-week' : bucket) : bucket);
  const effectiveStarred = parsed.detectedStarred || starred;

  const dueInfo = getDueStatus(effectiveDueDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.cleanTitle.trim()) return;

    onAdd({
      title: parsed.cleanTitle,
      categoryId: effectiveCategoryId,
      categoryAutoAssigned: isAutoSorted,
      assignee: effectiveAssignee,
      dueDate: effectiveDueDate,
      bucket: effectiveBucket,
      starred: effectiveStarred,
    });

    setRawText('');
    setManualCategoryId(defaultCategoryId);
    setDueDate(null);
    setStarred(false);
    setShowDateMenu(false);
    setShowCatMenu(false);
    inputRef.current?.focus();
  };

  const myName = settings.profiles.me.name || 'Me';
  const partnerName = settings.profiles.partner.name || 'Jasmine';

  const cycleAssignee = () => {
    const order: Assignee[] = ['both', 'me', 'partner', 'unassigned'];
    const idx = order.indexOf(effectiveAssignee);
    setAssignee(order[(idx + 1) % order.length]);
  };

  const assigneeLabel =
    effectiveAssignee === 'both'
      ? 'Both of us'
      : effectiveAssignee === 'me'
        ? myName
        : effectiveAssignee === 'partner'
          ? partnerName
          : 'Up for grabs';

  const catStyle = CATEGORY_COLOR_STYLES[effectiveCategory?.color ?? 'stone'];

  return (
    <form
      onSubmit={handleSubmit}
      className="paper-card relative rounded-2xl transition-all focus-within:border-[#C8643B]/45 focus-within:ring-4 focus-within:ring-[#C8643B]/10"
    >
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C8643B]/12 text-[#C8643B] dark:bg-[#C8643B]/22 dark:text-[#EE9A77]">
          <Plus className="h-4 w-4 stroke-[2.4]" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={rawText}
          onFocus={() => setExpanded(true)}
          onChange={(e) => {
            setRawText(e.target.value);
            if (!expanded) setExpanded(true);
          }}
          placeholder={`Drop an idea or task… e.g. "Fix garden gate @both weekend"`}
          className="w-full bg-transparent text-[15px] font-medium text-[#1E1C1A] placeholder:font-normal placeholder:text-[#989186] focus:outline-none dark:text-[#F2EFE9] dark:placeholder:text-[#787269]"
        />

        {rawText.trim() && (
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-[#C8643B] px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#B4552E] active:scale-[0.98]"
          >
            Add
          </button>
        )}
      </div>

      {/* Live options bar */}
      {(expanded || rawText.trim().length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EAE0] px-4 py-2.5 sm:px-5 dark:border-[#2C2824]">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Category auto-sort chip */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowCatMenu((v) => !v);
                  setShowDateMenu(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:opacity-90 ${catStyle.badge}`}
                title="Click to change category (auto-learns your preference)"
              >
                {isAutoSorted && rawText.trim().length > 2 && autoSuggestion.source !== 'fallback' && (
                  <Sparkles className="h-3 w-3 opacity-80" />
                )}
                <span>{effectiveCategory?.emoji}</span>
                <span>{effectiveCategory?.name}</span>
                {isAutoSorted && rawText.trim().length > 2 && autoSuggestion.source !== 'fallback' && (
                  <span className="text-[10px] opacity-70">auto</span>
                )}
              </button>

              {showCatMenu && (
                <div className="paper-card animate-fade-up absolute left-0 top-full z-30 mt-1.5 w-56 rounded-xl p-1.5 shadow-xl">
                  <p className="px-2.5 py-1 text-[11px] font-medium text-[#8B847A]">
                    Pick category (learns for next time)
                  </p>
                  <div className="max-h-60 overflow-y-auto">
                    {settings.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setManualCategoryId(cat.id);
                          setShowCatMenu(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition hover:bg-[#F5F1EA] dark:hover:bg-[#2C2925] ${
                          cat.id === effectiveCategoryId
                            ? 'bg-[#F5F1EA] text-[#1E1C1A] dark:bg-[#2C2925] dark:text-[#F2EFE9]'
                            : 'text-[#5C564E] dark:text-[#BDB6AC]'
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span className="flex-1 truncate">{cat.name}</span>
                      </button>
                    ))}
                  </div>
                  {manualCategoryId && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualCategoryId(null);
                        setShowCatMenu(false);
                      }}
                      className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border-t border-[#EFEAE0] pt-1.5 text-[11px] text-[#8B847A] hover:text-[#C8643B] dark:border-[#302C27]"
                    >
                      <Sparkles className="h-3 w-3" /> Back to auto-sort
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Assignee chip */}
            <button
              type="button"
              onClick={cycleAssignee}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD4] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#524C44] transition hover:border-[#D5CBBC] hover:bg-[#F3EFE7] dark:border-[#35312C] dark:bg-[#282521] dark:text-[#D1CBC1] dark:hover:bg-[#312D28]"
              title="Click to switch assignee"
            >
              <Users className="h-3 w-3 text-[#8E877D]" />
              <span>{assigneeLabel}</span>
            </button>

            {/* Due date chip */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowDateMenu((v) => !v);
                  setShowCatMenu(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  effectiveDueDate
                    ? 'border-[#C8643B]/30 bg-[#C8643B]/10 text-[#9F4724] dark:text-[#F1A382]'
                    : 'border-[#E6DFD4] bg-[#FAF8F4] text-[#524C44] hover:border-[#D5CBBC] dark:border-[#35312C] dark:bg-[#282521] dark:text-[#D1CBC1]'
                }`}
              >
                <Calendar className="h-3 w-3" />
                <span>{effectiveDueDate ? dueInfo.label : 'Deadline'}</span>
                {effectiveDueDate && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDueDate(null);
                    }}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                  >
                    <X className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>

              {showDateMenu && (
                <div className="paper-card animate-fade-up absolute left-0 top-full z-30 mt-1.5 w-52 rounded-xl p-2 shadow-xl">
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { label: 'Today', date: todayIso() },
                      { label: 'Tomorrow', date: addDaysIso(1) },
                      { label: 'Weekend', date: nextWeekendIso() },
                      { label: 'Next Week', date: addDaysIso(7) },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          setDueDate(opt.date);
                          setShowDateMenu(false);
                        }}
                        className="rounded-lg bg-[#FAF8F4] px-2.5 py-1.5 text-left text-xs font-medium text-[#3D3832] transition hover:bg-[#EFEAE0] dark:bg-[#2A2723] dark:text-[#DFD9D0] dark:hover:bg-[#35312C]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 border-t border-[#EFEAE0] pt-2 dark:border-[#302C27]">
                    <input
                      type="date"
                      value={effectiveDueDate || ''}
                      onChange={(e) => {
                        setDueDate(e.target.value || null);
                        setShowDateMenu(false);
                      }}
                      className="w-full rounded-lg border border-[#E5DDD1] bg-transparent px-2 py-1 text-xs text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#3B3630] dark:text-[#F2EFE9]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bucket selector */}
            <select
              value={effectiveBucket}
              onChange={(e) => setBucket(e.target.value as Bucket)}
              aria-label="Timeframe bucket"
              className="rounded-full border border-[#E6DFD4] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#524C44] transition hover:border-[#D5CBBC] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#282521] dark:text-[#D1CBC1]"
            >
              {BUCKET_OPTIONS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>

            {/* Star / focus toggle */}
            <button
              type="button"
              onClick={() => setStarred((s) => !s)}
              aria-label="Mark as focus item"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                effectiveStarred
                  ? 'border-[#D49B35]/35 bg-[#D49B35]/15 text-[#9C6C15] dark:text-[#F2C97D]'
                  : 'border-[#E6DFD4] bg-[#FAF8F4] text-[#7D766C] hover:text-[#3D3832] dark:border-[#35312C] dark:bg-[#282521] dark:text-[#9A9389]'
              }`}
            >
              <Star className={`h-3 w-3 ${effectiveStarred ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">Focus</span>
            </button>
          </div>

          <span className="hidden text-[11px] text-[#9A9389] lg:inline">
            Shortcuts: <code className="rounded bg-black/5 px-1 py-0.5 dark:bg-white/10">@{partnerName.toLowerCase()}</code>{' '}
            <code className="rounded bg-black/5 px-1 py-0.5 dark:bg-white/10">@both</code>{' '}
            <code className="rounded bg-black/5 px-1 py-0.5 dark:bg-white/10">tomorrow</code>
          </span>
        </div>
      )}
    </form>
  );
}
