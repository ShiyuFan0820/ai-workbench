// 日期工具。所有日期都是 'YYYY-MM-DD' 字符串，按新加坡时间理解；
// 内部用 UTC 零点做加减，避免时区和夏令时问题。

import { SG_PUBLIC_HOLIDAYS } from './holidays.ts';

export type ISODate = string;
export const TIME_ZONE = 'Asia/Singapore';

export function todayIn(now: Date = new Date(), timeZone = TIME_ZONE): ISODate {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function toUTC(d: ISODate): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function fromUTC(dt: Date): ISODate {
  return dt.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  const dt = toUTC(d);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
}

/** 0 = 周日 … 6 = 周六 */
export function weekday(d: ISODate): number {
  return toUTC(d).getUTCDay();
}

/** 工作日 = 周一到周五，且不是新加坡公共假日（含补假，见 holidays.ts） */
export function isWorkingDay(d: ISODate): boolean {
  const w = weekday(d);
  return w >= 1 && w <= 5 && !(d in SG_PUBLIC_HOLIDAYS);
}

/** 向前（n>0）或向后（n<0）数 n 个工作日（跳过周末和公共假日） */
export function addWorkingDays(d: ISODate, n: number): ISODate {
  const step = n < 0 ? -1 : 1;
  let cur = d;
  let left = Math.abs(n);
  while (left > 0) {
    cur = addDays(cur, step);
    if (isWorkingDay(cur)) left--;
  }
  return cur;
}

/** b − a 的自然日数 */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** 所在周的周一 */
export function startOfWeek(d: ISODate): ISODate {
  const w = weekday(d);
  return addDays(d, w === 0 ? -6 : 1 - w);
}

export function monthOf(d: ISODate): string {
  return d.slice(0, 7);
}

export function quarterOf(d: ISODate): string {
  return `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;
}
