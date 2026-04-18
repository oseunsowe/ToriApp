/**
 * Time formatting utilities — West Africa Time (WAT, UTC+1)
 *
 * All displayed times use WAT regardless of device locale.
 */

const WAT_OPTIONS: Intl.DateTimeFormatOptions = {
  timeZone: 'Africa/Lagos', // WAT (UTC+1, no DST)
};

/** Format a message timestamp: "9:41 AM" */
export function formatMessageTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-NG', {
    ...WAT_OPTIONS,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/** Format a conversation list timestamp: "9:41 AM" today, "Mon" this week, "12/04" older */
export function formatConversationTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();

  const todayStart = startOfDayWAT(now);
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 6);

  if (d >= todayStart) {
    return new Intl.DateTimeFormat('en-NG', {
      ...WAT_OPTIONS,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  }

  if (d >= weekStart) {
    return new Intl.DateTimeFormat('en-NG', {
      ...WAT_OPTIONS,
      weekday: 'short',
    }).format(d);
  }

  return new Intl.DateTimeFormat('en-NG', {
    ...WAT_OPTIONS,
    day: '2-digit',
    month: '2-digit',
  }).format(d);
}

/** Date separator label: "Today, 9 April" / "Yesterday" / "9 April 2025" */
export function formatDateSeparator(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();

  const todayStart = startOfDayWAT(now);
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  if (d >= todayStart) {
    const dayStr = new Intl.DateTimeFormat('en-NG', {
      ...WAT_OPTIONS,
      day: 'numeric',
      month: 'long',
    }).format(d);
    return `Today, ${dayStr}`;
  }

  if (d >= yesterdayStart) return 'Yesterday';

  return new Intl.DateTimeFormat('en-NG', {
    ...WAT_OPTIONS,
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(d);
}

/** Two messages are in the same "cluster" if sent within 2 minutes by the same sender */
export function isSameCluster(
  a: { senderId: string; createdAt: Date },
  b: { senderId: string; createdAt: Date }
): boolean {
  if (a.senderId !== b.senderId) return false;
  return Math.abs(a.createdAt.getTime() - b.createdAt.getTime()) < 2 * 60_000;
}

/** Two dates fall on the same calendar day in WAT */
export function isSameDayWAT(a: Date, b: Date): boolean {
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat('en-NG', {
      ...WAT_OPTIONS,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  return fmt(a) === fmt(b);
}

function startOfDayWAT(date: Date): Date {
  // WAT = UTC+1; get the date string in Lagos time and parse midnight
  const parts = new Intl.DateTimeFormat('en-CA', {
    ...WAT_OPTIONS,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  const day = parts.find((p) => p.type === 'day')!.value;

  // Midnight WAT = UTC 23:00 previous day
  return new Date(`${year}-${month}-${day}T00:00:00+01:00`);
}
