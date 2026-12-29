// 中英文界面文字。页面把两种语言都输出（.t-zh / .t-en），由 <html data-lang> 决定显示哪一种，
// 切换不用重新加载。内容本身（标题、正文）按写入时的语言显示，不翻译。
import type { ISODate } from '../lib/dates.ts';
import { daysBetween, startOfWeek, weekday } from '../lib/dates.ts';
import type { Flag } from '../lib/rules.ts';

export type Lang = 'zh' | 'en';
export interface L {
  zh: string;
  en: string;
}
export const L = (zh: string, en: string): L => ({ zh, en });
export const same = (s: string): L => ({ zh: s, en: s });

/** 存储的中文枚举值 → 英文显示 */
const ENUM_EN: Record<string, string> = {
  // 任务
  池中: 'Pool',
  进行中: 'Ongoing',
  等待检查: 'Checking',
  完成: 'Done',
  普通: 'General',
  演示准备: 'Demo prep',
  客户回访: 'Follow-up',
  // 客户
  线索: 'Lead',
  跟进中: 'Following up',
  已签约: 'Signed',
  使用中: 'Live',
  休眠: 'Dormant',
  休眠候选: 'Dormant candidate',
  个人: 'Personal',
  丢单: 'Lost',
  小型: 'Small',
  中型: 'Mid-size',
  大型: 'Large',
  // 十大领域
  财务: 'Finance',
  人力: 'HR',
  供应链: 'Supply chain',
  采购: 'Procurement',
  制造: 'Manufacturing',
  营销: 'Sales & marketing',
  研发: 'R&D',
  项目: 'Projects',
  资产: 'Assets',
  协同: 'Collaboration',
  // 项目
  需求: 'Discovery',
  方案: 'Solution',
  构建: 'Build',
  试用: 'Pilot',
  实施: 'Implementation',
  上线: 'Go-live',
  追踪: 'Adoption',
  暂停: 'Paused',
  客户提供: 'Provided',
  实测: 'Measured',
  估算: 'Estimate',
  上线实测: 'post-launch data',
  测试: 'test results',
  目标: 'targets',
  // 资源
  演示: 'Demos',
  话术与口径: 'Q&A & product facts',
  实施与开发: 'Build & integrate',
  方法与模板: 'Methods & templates',
  学习: 'Learning',
  // 成长
  '6 个月': '6 months',
  '12 个月': '12 months',
  '24 个月': '24 months',
  未开始: 'Not started',
  已完成: 'Done',
  延后: 'Delayed',
  放弃: 'Dropped',
  活动: 'Event',
  分享: 'Talk',
  交付: 'Delivery',
  草稿: 'Draft',
  可对外: 'Ready to share',
  '月度 REVIEW': 'Monthly review',
  '季度 GAP ANALYSIS': 'Quarterly gap analysis',
  // 记录
  日: 'Daily',
  周: 'Weekly',
  内部: 'Internal',
  市场活动: 'Marketing event',
  '产品 demo': 'Product demo',
  内部工具: 'Internal tool',
  培训: 'Training',
  其他: 'Other',
};

/** 枚举值的双语显示；不认识的原样返回 */
export function ev(value: string | undefined): L {
  const v = value ?? '';
  return { zh: v, en: ENUM_EN[v] ?? v };
}

/* ---------- 日期 ---------- */

const WD_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dWeekday(d: ISODate): L {
  return L(WD_ZH[weekday(d)], WD_EN[weekday(d)]);
}

/** 10月23日 / Oct 23 */
export function dDate(d: ISODate): L {
  const m = Number(d.slice(5, 7));
  const day = Number(d.slice(8, 10));
  return L(`${m}月${day}日`, `${MON_EN[m - 1]} ${day}`);
}

/** 10月23日 周五 / Fri, Oct 23 */
export function dDateWeek(d: ISODate): L {
  const a = dDate(d);
  const w = dWeekday(d);
  return L(`${a.zh} ${w.zh}`, `${w.en}, ${a.en}`);
}

export const dShort = (d: ISODate): string => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 今天 / 明天 / 昨天 / 周三 / 下周一 / 11/13 */
export function dRel(d: ISODate, today: ISODate): L {
  const diff = daysBetween(today, d);
  if (diff === 0) return L('今天', 'Today');
  if (diff === 1) return L('明天', 'Tomorrow');
  if (diff === -1) return L('昨天', 'Yesterday');
  if (diff >= 2 && diff <= 7) {
    const thisWeek = startOfWeek(d) === startOfWeek(today);
    const w = dWeekday(d);
    return thisWeek ? w : L(`下${w.zh}`, `Next ${w.en}`);
  }
  return same(dShort(d));
}

export function dAgo(d: ISODate, today: ISODate): L {
  const n = daysBetween(d, today);
  if (n === 0) return L('今天', 'today');
  if (n < 7) return L(`${n} 天前`, `${n}d ago`);
  if (n < 60) return L(`${Math.floor(n / 7)} 周前`, `${Math.floor(n / 7)}w ago`);
  return L(`${Math.floor(n / 30)} 个月前`, `${Math.floor(n / 30)}mo ago`);
}

/* ---------- 提醒文字 ---------- */

const P = (f: Flag, k: string) => f.params?.[k] ?? '';

/** 提醒的标题（多数就是对象名，内容不翻译） */
export function flagTitle(f: Flag): L {
  if (f.kind === 'wip-over') return L(`进行中 ${P(f, 'n')} 项`, `${P(f, 'n')} tasks in progress`);
  if (f.kind === 'weekly-review') return L(`${P(f, 'n')} 条没有 due 的池中任务`, `${P(f, 'n')} pool tasks without a due date`);
  return same(f.title);
}

/** 提醒的说明 */
export function flagDetail(f: Flag): L {
  const n = P(f, 'n');
  switch (f.kind) {
    case 'task-overdue':
      return L(`逾期 ${n} 天`, `${n}d overdue`);
    case 'task-waiting':
      return L(`等${P(f, 'who')}`, `Waiting on ${P(f, 'who')}`);
    case 'wip-over':
      return L(`超过 ${P(f, 'limit')} 个`, `More than ${P(f, 'limit')}`);
    case 'weekly-review':
      return L('周五 Weekly Review：做 / 定日期 / 删', 'Friday weekly review: do / schedule / drop');
    case 'client-followup':
      return n ? L(`回访逾期 ${n} 天`, `Follow-up ${n}d overdue`) : L('本周回访', 'Follow-up this week');
    case 'client-no-project':
      return L('没有进行中的项目：新建项目、改为休眠，还是丢单？', 'No active project: new project, dormant, or lost?');
    case 'milestone-due':
      return f.date && f.date === f.params?.today ? L('今天的节点', 'Milestone today') : L('节点临近', 'Milestone coming up');
    case 'onsite-today':
      return L(`🎒 今天外勤：带${P(f, 'pack')}`, `🎒 On site today: bring ${P(f, 'packEn')}`);
    case 'milestone-result':
      return L(`节点已过 ${n} 天，结果待补`, `Milestone ${n}d ago — result TBD`);
    case 'project-stale-14':
      return L(`💤 ${n} 天没有更新：还在推进吗？`, `💤 No update for ${n} days — still moving?`);
    case 'project-stale-30':
      return L(`${n} 天没有更新：改为暂停 / 完成，还是继续？`, `No update for ${n} days — pause, close or continue?`);
    case 'baseline-missing':
      return L(`缺 baseline：${P(f, 'gaps')}`, `Baseline missing: ${P(f, 'gapsEn')}`);
    case 'roi-missing':
      return L('ROI 待补：上线后指标为空', 'ROI TBD: no post-launch metrics');
    case 'evidence-missing':
      return L('证据待补', 'Evidence TBD');
    case 'qa-answer-missing':
      return L('⚠️ 答案待补', '⚠️ Answer TBD');
    case 'case-study':
      return L(`ROI ${P(f, 'roi')}%，数据齐全，可做 case study`, `ROI ${P(f, 'roi')}%, data complete — case study candidate`);
  }
}

/** 页面 <title> 用的文字 */
export const asL = (v: L | string): L => (typeof v === 'string' ? same(v) : v);
