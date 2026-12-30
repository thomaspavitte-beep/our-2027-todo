import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Plus, Sparkles, X } from 'lucide-react';
import type { Assignee, Bucket, HouseholdSettings } from '../types';
import { CATEGORY_COLOR_STYLES, PERSON_COLOR_STYLES } from '../data/categories';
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
  const [expanded, setExpanded] = useState(false);
  const [showDateMenu, setShowDateMenu] = useState(false);
  const [showCatMenu, setShowCatMenu] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setManualCategoryId(defaultCategoryId);
  }, [defaultCategoryId]);

  useEffect(() => {
    setAssignee(defaultAssignee);
  }, [defaultAssignee]);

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
  const effectiveBucket: Bucket =
    parsed.detectedBucket ?? (effectiveDueDate ? 'this-week' : defaultBucket);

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
      starred: parsed.detectedStarred,
    });

    setRawText('');
    setManualCategoryId(defaultCategoryId);
    setDueDate(null);
    setShowDateMenu(false);
    setShowCatMenu(false);
    inputRef.current?.focus();
  };

  const myName = settings.profiles.me.name || 'Thomas';
  const partnerName = settings.profiles.partner.name || 'Jasmine';

  const catStyle = CATEGORY_COLOR_STYLES[effectiveCategory?.color ?? 'stone'];

  const assigneeOptions: { id: Assignee; label: string }[] = [
    { id: 'both', label: 'Shared' },
    { id: 'me', label: myName },
    { id: 'partner', label: partnerName },
  ];

  return (
    <form
      onSubmit={handleSubmit}
      className="paper-card relative rounded-2xl transition-all focus-within:border-[#D9532F]/45 focus-within:ring-4 focus-within:ring-[#D9532F]/10"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D9532F] text-white shadow-xs">
          <Plus className="h-4 w-4 stroke-[2.6]" />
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
          placeholder="Add a task or idea…"
          className="w-full bg-transparent text-[15px] font-medium text-[#1E1C1A] placeholder:font-normal placeholder:text-[#989186] focus:outline-none dark:text-[#F2EFE9] dark:placeholder:text-[#787269]"
        />

        {rawText.trim() && (
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-[#1E1C1A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3A3530] active:scale-[0.98] dark:bg-[#F2EFE9] dark:text-[#161513]"
          >
            Add
          </button>
        )}
      </div>

      {/* Bare-bones options bar: only Category, Who, Deadline */}
      {(expanded || rawText.trim().length > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#F0EAE0] px-4 py-2.5 dark:border-[#2C2824]">
          {/* Colored Person Pills */}
          <div className="flex items-center gap-1">
            {assigneeOptions.map((opt) => {
              const active = effectiveAssignee === opt.id;
              const style = PERSON_COLOR_STYLES[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAssignee(opt.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    active ? style.activeFilter : style.idleFilter
                  }`}
                >
                  {opt.id === 'both' ? (
                    <span className="flex -space-x-0.5">
                      <span
                        className={`h-2 w-2 rounded-full ring-1 ${
                          active ? 'bg-white ring-[#D97706]' : 'bg-[#2563EB] ring-[#FFFBEB] dark:ring-[#451A03]'
                        }`}
                      />
                      <span
                        className={`h-2 w-2 rounded-full ring-1 ${
                          active ? 'bg-white/80 ring-[#D97706]' : 'bg-[#C8286B] ring-[#FFFBEB] dark:ring-[#451A03]'
                        }`}
                      />
                    </span>
                  ) : (
                    <span
                      className={`h-2 w-2 rounded-full ${active ? 'bg-white' : style.dot}`}
                    />
                  )}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-[#E8E1D6] sm:inline-block dark:bg-[#322E29]" />

          {/* Auto-sorted Category pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowCatMenu((v) => !v);
                setShowDateMenu(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-90 ${catStyle.badge}`}
            >
              {isAutoSorted && rawText.trim().length > 2 && autoSuggestion.source !== 'fallback' && (
                <Sparkles className="h-3 w-3" />
              )}
              <span>{effectiveCategory?.emoji}</span>
              <span>{effectiveCategory?.name}</span>
            </button>

            {showCatMenu && (
              <div className="paper-card animate-fade-up absolute left-0 top-full z-30 mt-1.5 w-52 rounded-xl p-1.5 shadow-xl">
                <div className="max-h-56 overflow-y-auto">
                  {settings.categories.map((cat) => {
                    const cStyle = CATEGORY_COLOR_STYLES[cat.color];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setManualCategoryId(cat.id);
                          setShowCatMenu(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition hover:bg-[#F5F1EA] dark:hover:bg-[#2C2925] ${
                          cat.id === effectiveCategoryId
                            ? 'bg-[#F5F1EA] text-[#1E1C1A] dark:bg-[#2C2925] dark:text-[#F2EFE9]'
                            : 'text-[#5C564E] dark:text-[#BDB6AC]'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${cStyle.dot}`} />
                        <span>{cat.emoji}</span>
                        <span className="flex-1 truncate">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
                {manualCategoryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualCategoryId(null);
                      setShowCatMenu(false);
                    }}
                    className="mt-1 flex w-full items-center justify-center gap-1 border-t border-[#EFEAE0] pt-1.5 text-[11px] font-medium text-[#8B847A] hover:text-[#D9532F] dark:border-[#302C27]"
                  >
                    <Sparkles className="h-3 w-3" /> Auto-sort
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Deadline pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowDateMenu((v) => !v);
                setShowCatMenu(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                effectiveDueDate
                  ? 'border-[#D9532F]/35 bg-[#D9532F]/12 text-[#A9391A] dark:text-[#FFA68A]'
                  : 'border-[#E6DFD4] bg-[#FAF8F4] text-[#6B645C] hover:border-[#D3C9B9] dark:border-[#35312C] dark:bg-[#282521] dark:text-[#C5BEB4]'
              }`}
            >
              <Calendar className="h-3 w-3" />
              <span>{effectiveDueDate ? dueInfo.label : 'Date'}</span>
              {effectiveDueDate && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDueDate(null);
                  }}
                  className="rounded-full p-0.5 hover:bg-black/10"
                >
                  <X className="h-2.5 w-2.5" />
                </span>
              )}
            </button>

            {showDateMenu && (
              <div className="paper-card animate-fade-up absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl p-2 shadow-xl sm:left-0 sm:right-auto">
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
                    className="w-full rounded-lg border border-[#E5DDD1] bg-transparent px-2 py-1 text-xs text-[#1E1C1A] focus:border-[#D9532F] focus:outline-none dark:border-[#3B3630] dark:text-[#F2EFE9]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
