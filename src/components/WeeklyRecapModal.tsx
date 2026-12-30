import { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import type { HouseholdSettings, Task } from '../types';
import { PERSON_COLOR_STYLES } from '../data/categories';
import { getDueStatus } from '../lib/dates';
import { buildWeeklyRecap, formatRecapPlainText } from '../lib/recap';
import { sendNtfyNotification } from '../lib/ntfy';

interface WeeklyRecapModalProps {
  open: boolean;
  tasks: Task[];
  settings: HouseholdSettings;
  onClose: () => void;
  onSelectTask: (taskId: string) => void;
}

export function WeeklyRecapModal({
  open,
  tasks,
  settings,
  onClose,
  onSelectTask,
}: WeeklyRecapModalProps) {
  const [copied, setCopied] = useState(false);
  const [pingState, setPingState] = useState<string | null>(null);

  const recap = useMemo(() => buildWeeklyRecap(tasks), [tasks]);
  const plainText = useMemo(() => formatRecapPlainText(recap, settings), [recap, settings]);

  if (!open) return null;

  const meName = settings.profiles.me.name || 'Thomas';
  const partnerName = settings.profiles.partner.name || 'Jasmine';

  const handleCopyOrShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${settings.appTitle} Weekly Recap`,
          text: plainText,
        });
        return;
      } catch {
        // user cancelled share sheet, fall through to copy
      }
    }
    await navigator.clipboard?.writeText(plainText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleSendPhoneRecap = async () => {
    setPingState('Sending…');
    const upNextCount = recap.overdueTasks.length + recap.dueNextSevenDays.length;
    const res = await sendNtfyNotification(settings.ntfy, {
      title: `${settings.appTitle} Weekly Recap`,
      message: `${recap.completedThisWeek.length} done this week · ${upNextCount} coming up next 7 days · ${recap.totalActiveCount} open`,
      tags: ['calendar', 'sparkles'],
    });
    setPingState(res.ok ? 'Sent to phones!' : res.error || 'Could not send');
    window.setTimeout(() => setPingState(null), 3200);
  };

  const upcomingCombined = [...recap.overdueTasks, ...recap.dueNextSevenDays];

  const renderPersonBadge = (assignee: Task['assignee']) => {
    const style = PERSON_COLOR_STYLES[assignee];
    const label =
      assignee === 'both'
        ? 'Shared'
        : assignee === 'me'
          ? meName
          : assignee === 'partner'
            ? partnerName
            : 'Open';
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.pill}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
        {label}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1E1C1A]/35 backdrop-blur-[2px] dark:bg-black/60"
      />

      <div className="paper-card animate-fade-up relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#EAE4DA] bg-[#FAF8F4] px-5 py-4 dark:border-[#2E2A26] dark:bg-[#191715]">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#D9532F] uppercase">
              Weekly Recap · {recap.weekRangeLabel}
            </p>
            <h2 className="font-editorial mt-0.5 text-3xl leading-none text-[#1E1C1A] dark:text-[#F2EFE9]">
              How our week looks
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weekly recap"
            className="rounded-xl p-1.5 text-[#7D766C] hover:bg-[#EFEAE0] dark:hover:bg-[#2C2824]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Top 3 Pulse Tiles */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#C4E5D2] bg-[#EDF8F1] p-3 text-center dark:border-[#1E4A32] dark:bg-[#172B20]">
              <p className="text-2xl font-bold text-[#1B683C] dark:text-[#82E3AA]">
                {recap.completedThisWeek.length}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#2A7249] dark:text-[#98EBB9]">
                Done (7d)
              </p>
            </div>
            <div className="rounded-2xl border border-[#F2CFC4] bg-[#FDF0EB] p-3 text-center dark:border-[#5C2D20] dark:bg-[#2F1D18]">
              <p className="text-2xl font-bold text-[#A9391A] dark:text-[#FFA68A]">
                {upcomingCombined.length}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#B44626] dark:text-[#FFB39B]">
                Due Next 7d
              </p>
            </div>
            <div className="rounded-2xl border border-[#C8DAEE] bg-[#EEF4FC] p-3 text-center dark:border-[#213A5E] dark:bg-[#172336]">
              <p className="text-2xl font-bold text-[#234880] dark:text-[#9CC2FC]">
                {recap.totalActiveCount}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#2E5796] dark:text-[#B3D1FD]">
                Total Open
              </p>
            </div>
          </div>

          {/* Open breakdown by Person */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${PERSON_COLOR_STYLES.me.pill}`}>
              <span className={`h-2 w-2 rounded-full ${PERSON_COLOR_STYLES.me.dot}`} />
              {meName}: {recap.openByPerson.me}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${PERSON_COLOR_STYLES.partner.pill}`}>
              <span className={`h-2 w-2 rounded-full ${PERSON_COLOR_STYLES.partner.dot}`} />
              {partnerName}: {recap.openByPerson.partner}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${PERSON_COLOR_STYLES.both.pill}`}>
              <span className={`h-2 w-2 rounded-full ${PERSON_COLOR_STYLES.both.dot}`} />
              Shared: {recap.openByPerson.both}
            </span>
          </div>

          {/* Done This Week */}
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#1B683C] uppercase dark:text-[#82E3AA]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Done this week ({recap.completedThisWeek.length})
            </h3>
            {recap.completedThisWeek.length === 0 ? (
              <p className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] px-4 py-3 text-xs text-[#8E877D] dark:border-[#2E2A26] dark:bg-[#1A1816]">
                Nothing checked off in the last 7 days yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F0EAE0] overflow-hidden rounded-2xl border border-[#EAE4DA] bg-white dark:divide-[#2B2824] dark:border-[#2E2A26] dark:bg-[#201E1B]">
                {recap.completedThisWeek.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTask(t.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#FAF8F4] dark:hover:bg-[#272420]"
                  >
                    <span className="truncate text-sm text-[#5C564E] line-through dark:text-[#ABA49A]">
                      {t.title}
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-[#8E877D]">
                      {t.completedBy === 'partner' ? partnerName : meName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Coming Up / Needs Attention */}
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#A9391A] uppercase dark:text-[#FFA68A]">
              <CalendarClock className="h-3.5 w-3.5" />
              Coming up next 7 days ({upcomingCombined.length})
            </h3>
            {upcomingCombined.length === 0 ? (
              <p className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] px-4 py-3 text-xs text-[#8E877D] dark:border-[#2E2A26] dark:bg-[#1A1816]">
                Clear skies — no deadlines due in the next week.
              </p>
            ) : (
              <div className="divide-y divide-[#F0EAE0] overflow-hidden rounded-2xl border border-[#EAE4DA] bg-white dark:divide-[#2B2824] dark:border-[#2E2A26] dark:bg-[#201E1B]">
                {upcomingCombined.map((t) => {
                  const due = getDueStatus(t.dueDate);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onSelectTask(t.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left hover:bg-[#FAF8F4] dark:hover:bg-[#272420]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1E1C1A] dark:text-[#F2EFE9]">
                          {t.title}
                        </p>
                        <p
                          className={`text-[11px] font-medium ${
                            due.urgency === 'overdue'
                              ? 'text-[#C62828] dark:text-[#F87171]'
                              : 'text-[#8E877D]'
                          }`}
                        >
                          {due.label}
                        </p>
                      </div>
                      {renderPersonBadge(t.assignee)}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Newly Added Ideas */}
          {recap.addedThisWeek.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#692C8F] uppercase dark:text-[#DDB0FC]">
                <Sparkles className="h-3.5 w-3.5" />
                Freshly added this week ({recap.addedThisWeek.length})
              </h3>
              <div className="divide-y divide-[#F0EAE0] overflow-hidden rounded-2xl border border-[#EAE4DA] bg-white dark:divide-[#2B2824] dark:border-[#2E2A26] dark:bg-[#201E1B]">
                {recap.addedThisWeek.slice(0, 5).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTask(t.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#FAF8F4] dark:hover:bg-[#272420]"
                  >
                    <span className="truncate text-sm text-[#2B2825] dark:text-[#E5DFD6]">
                      {t.title}
                    </span>
                    {renderPersonBadge(t.assignee)}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Sunday email info note */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] px-3.5 py-3 text-xs text-[#6E685F] dark:border-[#2E2A26] dark:bg-[#191715] dark:text-[#ABA49A]">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#3563A8] dark:text-[#93BCFA]" />
            <span>
              Auto-emails every <strong>Sunday at 7:00 PM</strong> (Melbourne) to{' '}
              <strong>{meName}</strong> & <strong>{partnerName}</strong> via GitHub Actions once
              your email secret is added.
            </span>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE4DA] bg-[#FAF8F4] px-5 py-3.5 dark:border-[#2E2A26] dark:bg-[#191715]">
          <button
            type="button"
            onClick={() => void handleCopyOrShare()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1C1A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#3A3530] dark:bg-[#F2EFE9] dark:text-[#161513]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied!
              </>
            ) : typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
              <>
                <Share2 className="h-3.5 w-3.5" /> Share Recap
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Recap
              </>
            )}
          </button>

          {settings.ntfy.enabled && settings.ntfy.topic && (
            <button
              type="button"
              onClick={() => void handleSendPhoneRecap()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9532F]/35 bg-[#D9532F]/10 px-3 py-2 text-xs font-semibold text-[#A9391A] hover:bg-[#D9532F]/18 dark:text-[#FFA68A]"
            >
              <Send className="h-3.5 w-3.5" />
              {pingState || 'Ping Phones'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
