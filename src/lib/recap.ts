import type { HouseholdSettings, Task } from '../types';
import { getDueStatus, parseIsoDate, todayIso } from './dates';

export interface WeeklyRecapData {
  weekRangeLabel: string;
  completedThisWeek: Task[];
  completedByMeCount: number;
  completedByPartnerCount: number;
  overdueTasks: Task[];
  dueNextSevenDays: Task[];
  addedThisWeek: Task[];
  totalActiveCount: number;
  totalDoneAllTime: number;
  openByPerson: {
    me: number;
    partner: number;
    both: number;
    unassigned: number;
  };
}

export function buildWeeklyRecap(tasks: Task[]): WeeklyRecapData {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const today = parseIsoDate(todayIso());
  const sevenDaysAhead = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const weekRangeLabel = `${fmt(sevenDaysAgo)} – ${fmt(now)}`;

  const completedThisWeek = tasks
    .filter((t) => t.completed && t.completedAt && new Date(t.completedAt) >= sevenDaysAgo)
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const completedByMeCount = completedThisWeek.filter((t) => t.completedBy === 'me').length;
  const completedByPartnerCount = completedThisWeek.filter(
    (t) => t.completedBy === 'partner'
  ).length;

  const activeTasks = tasks.filter((t) => !t.completed);

  const overdueTasks = activeTasks
    .filter((t) => t.dueDate && parseIsoDate(t.dueDate) < today)
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  const dueNextSevenDays = activeTasks
    .filter((t) => {
      if (!t.dueDate) return false;
      const d = parseIsoDate(t.dueDate);
      return d >= today && d <= sevenDaysAhead;
    })
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  const addedThisWeek = activeTasks
    .filter((t) => new Date(t.createdAt) >= sevenDaysAgo)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const openByPerson = {
    me: activeTasks.filter((t) => t.assignee === 'me').length,
    partner: activeTasks.filter((t) => t.assignee === 'partner').length,
    both: activeTasks.filter((t) => t.assignee === 'both').length,
    unassigned: activeTasks.filter((t) => t.assignee === 'unassigned').length,
  };

  return {
    weekRangeLabel,
    completedThisWeek,
    completedByMeCount,
    completedByPartnerCount,
    overdueTasks,
    dueNextSevenDays,
    addedThisWeek,
    totalActiveCount: activeTasks.length,
    totalDoneAllTime: tasks.filter((t) => t.completed).length,
    openByPerson,
  };
}

export function formatRecapPlainText(
  recap: WeeklyRecapData,
  settings: HouseholdSettings
): string {
  const meName = settings.profiles.me.name || 'Thomas';
  const partnerName = settings.profiles.partner.name || 'Jasmine';
  const assigneeLabel = (a: Task['assignee']) =>
    a === 'both' ? 'Shared' : a === 'me' ? meName : a === 'partner' ? partnerName : 'Open';

  const lines: string[] = [];
  lines.push(`${settings.appTitle} — Weekly Recap (${recap.weekRangeLabel})`);
  lines.push('');

  lines.push(`✅ Done this week (${recap.completedThisWeek.length})`);
  if (recap.completedThisWeek.length === 0) {
    lines.push('  • None ticked off yet this week');
  } else {
    for (const t of recap.completedThisWeek) {
      const by = t.completedBy === 'partner' ? partnerName : meName;
      lines.push(`  • ${t.title} (${by})`);
    }
  }
  lines.push('');

  const upcoming = [...recap.overdueTasks, ...recap.dueNextSevenDays];
  lines.push(`📅 Needs attention / Due next 7 days (${upcoming.length})`);
  if (upcoming.length === 0) {
    lines.push('  • No upcoming deadlines this week');
  } else {
    for (const t of upcoming) {
      const due = getDueStatus(t.dueDate).label;
      lines.push(`  • ${t.title} — ${due} [${assigneeLabel(t.assignee)}]`);
    }
  }
  lines.push('');

  lines.push(
    `📊 Pulse: ${recap.totalActiveCount} open (${meName}: ${recap.openByPerson.me}, ${partnerName}: ${recap.openByPerson.partner}, Shared: ${recap.openByPerson.both}) · ${recap.totalDoneAllTime} done in 2027`
  );

  return lines.join('\n');
}
