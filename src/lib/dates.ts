export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function nextWeekendIso(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 6 ? 7 : (6 - day + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getDueStatus(dueDate: string | null): {
  label: string;
  urgency: 'overdue' | 'today' | 'tomorrow' | 'soon' | 'later' | 'none';
} {
  if (!dueDate) return { label: '', urgency: 'none' };

  const today = parseIsoDate(todayIso());
  const target = parseIsoDate(dueDate);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: diffDays === -1 ? 'Yesterday' : `${Math.abs(diffDays)}d overdue`,
      urgency: 'overdue',
    };
  }
  if (diffDays === 0) return { label: 'Today', urgency: 'today' };
  if (diffDays === 1) return { label: 'Tomorrow', urgency: 'tomorrow' };
  if (diffDays <= 6) {
    return {
      label: target.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
      urgency: 'soon',
    };
  }

  const sameYear = target.getFullYear() === today.getFullYear();
  return {
    label: target.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    }),
    urgency: 'later',
  };
}

export function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(isoString).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

export function getNextWeekdayIso(targetWeekday: number): string {
  const d = new Date();
  const current = d.getDay();
  let diff = (targetWeekday - current + 7) % 7;
  if (diff === 0) diff = 7;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}
