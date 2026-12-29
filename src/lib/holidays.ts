// 新加坡公共假日（MOM 公布的名单）。不依赖 zod / Astro，浏览器端和 node --test 都直接用。
// 来源：https://www.mom.gov.sg/employment-practices/public-holidays
// 假日落在周日时，下一个周一放补假（in lieu），补假也列在这里；落在周六没有补假。
// 每年 MOM 公布下一年名单后（通常在 6 月）在这里补上，并把年份加进 HOLIDAY_YEARS。

import type { ISODate } from './dates.ts';

/** 日期 → 名称（中文 / 英文）。周末的原日期也列出来，只为显示名称；是否工作日由周末规则决定 */
export const SG_PUBLIC_HOLIDAYS: Record<ISODate, { zh: string; en: string }> = {
  // 2026
  '2026-01-01': { zh: '元旦', en: "New Year's Day" },
  '2026-02-17': { zh: '春节', en: 'Chinese New Year' },
  '2026-02-18': { zh: '春节第二天', en: 'Chinese New Year (Day 2)' },
  '2026-03-21': { zh: '开斋节', en: 'Hari Raya Puasa' }, // 周六，无补假
  '2026-04-03': { zh: '耶稣受难日', en: 'Good Friday' },
  '2026-05-01': { zh: '劳动节', en: 'Labour Day' },
  '2026-05-27': { zh: '哈芝节', en: 'Hari Raya Haji' },
  '2026-05-31': { zh: '卫塞节', en: 'Vesak Day' }, // 周日
  '2026-06-01': { zh: '卫塞节补假', en: 'Vesak Day (in lieu)' },
  '2026-08-09': { zh: '国庆日', en: 'National Day' }, // 周日
  '2026-08-10': { zh: '国庆日补假', en: 'National Day (in lieu)' },
  '2026-11-08': { zh: '屠妖节', en: 'Deepavali' }, // 周日
  '2026-11-09': { zh: '屠妖节补假', en: 'Deepavali (in lieu)' },
  '2026-12-25': { zh: '圣诞节', en: 'Christmas Day' },
  // 2027
  '2027-01-01': { zh: '元旦', en: "New Year's Day" },
  '2027-02-06': { zh: '春节', en: 'Chinese New Year' }, // 周六
  '2027-02-07': { zh: '春节第二天', en: 'Chinese New Year (Day 2)' }, // 周日
  '2027-02-08': { zh: '春节补假', en: 'Chinese New Year (in lieu)' },
  '2027-03-10': { zh: '开斋节', en: 'Hari Raya Puasa' },
  '2027-03-26': { zh: '耶稣受难日', en: 'Good Friday' },
  '2027-05-01': { zh: '劳动节', en: 'Labour Day' }, // 周六，无补假
  '2027-05-17': { zh: '哈芝节', en: 'Hari Raya Haji' },
  '2027-05-20': { zh: '卫塞节', en: 'Vesak Day' },
  '2027-08-09': { zh: '国庆日', en: 'National Day' },
  '2027-10-28': { zh: '屠妖节', en: 'Deepavali' },
  '2027-12-25': { zh: '圣诞节', en: 'Christmas Day' }, // 周六，无补假
};

/** 已录入名单的年份；不在这里的年份只按周一到周五算工作日 */
export const HOLIDAY_YEARS = [2026, 2027] as const;

export function publicHoliday(d: ISODate): { zh: string; en: string } | undefined {
  return SG_PUBLIC_HOLIDAYS[d];
}

export function holidayYearCovered(d: ISODate): boolean {
  return (HOLIDAY_YEARS as readonly number[]).includes(Number(d.slice(0, 4)));
}
