// School-day helpers. Dates are the server's local day (the school's time zone).
import { config } from './config.js';

const pad = (n) => String(n).padStart(2, '0');

/** YYYY-MM-DD in local time. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** HH:MM in local time. */
export const localHM = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function isWeekend(ymd) {
  const day = new Date(`${ymd}T12:00:00`).getDay();
  return day === 0 || day === 6;
}

/** Checked in after the school start time? */
export const isLate = (iso) => localHM(new Date(iso)) > config.schoolStart;

/** 'on-time' | 'late' | 'absent' for one attendance row (null = no row).
    A teacher's roll-call mark wins over the scan time. */
export function statusOf(r) {
  if (!r) return null;
  if (r.status === 'absent') return 'absent';
  if (r.status === 'late') return 'late';
  if (r.status === 'present') return 'on-time';
  return isLate(r.check_in) ? 'late' : 'on-time';
}

/** The last `n` school days (Mon–Fri) up to and including today, oldest first. */
export function lastSchoolDays(n, from = new Date()) {
  const days = [];
  const d = new Date(from);
  while (days.length < n) {
    const ymd = localDate(d);
    if (!isWeekend(ymd)) days.unshift(ymd);
    d.setDate(d.getDate() - 1);
  }
  return days;
}
