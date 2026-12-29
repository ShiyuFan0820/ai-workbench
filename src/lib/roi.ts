// ROI 计算（spec §10）。
//   节省工时/月 = 每月业务量 × (基线每单耗时 − 新每单耗时) / 60
//   年化收益   = 节省工时/月 × 每小时成本 × 12 + 其他可量化年收益
//   年成本     = license / 年 + 运行费用 / 年
//   ROI        = (年化收益 − 年成本) / 年成本
//   回本周期   = 总投入 / 月收益，总投入 = 实施费用 + 第一年年成本
// "新每单耗时"优先用上线后实测，其次测试结果，最后用目标值，并标明口径。
// 缺数据时返回 undefined，页面显示"待补"，不显示 0。
import type { Metric, Roi } from './schema.ts';

export type RoiBasis = '上线实测' | '测试' | '目标';

export interface RoiResult {
  basis?: RoiBasis;
  savedHoursPerMonth?: number;
  annualBenefit?: number;
  annualCost?: number;
  roi?: number;
  totalInvestment?: number;
  paybackMonths?: number;
  /** 计算所需但还没有的字段（中文名） */
  missing: string[];
  /** 有数字但没写来源的字段（中文名） */
  unsourced: string[];
}

export const METRIC_LABELS: Record<string, string> = {
  'baseline.volume_per_month': '每月业务量',
  'baseline.minutes_per_unit': '每单人工耗时',
  'baseline.people': '涉及人数',
  'baseline.error_rate': '错误率',
  'baseline.cycle_days': '周期',
  'baseline.hourly_cost': '每小时人力成本',
  'target.minutes_per_unit': '目标每单耗时',
  'target.error_rate': '目标错误率',
  'target.cycle_days': '目标周期',
  'target.auto_rate': '目标自动化率',
  'cost.license_per_year': 'License / 年',
  'cost.implementation': '实施费用',
  'cost.running_per_year': '运行费用 / 年',
  'test.accuracy': '测试准确率',
  'test.minutes_per_unit': '测试每单耗时',
  'test.samples': '测试样本数',
  'post.minutes_per_unit': '上线后每单耗时',
  'post.volume_per_month': '上线后每月业务量',
  'post.error_rate': '上线后错误率',
  'post.cycle_days': '上线后周期',
  'post.active_users': '活跃用户',
  'post.calls_per_month': '每月调用次数',
  'post.adoption_rate': '采纳率',
  other_annual_benefit: '其他年收益',
};

export const METRIC_LABELS_EN: Record<string, string> = {
  'baseline.volume_per_month': 'Monthly volume',
  'baseline.minutes_per_unit': 'Minutes per item',
  'baseline.people': 'Headcount',
  'baseline.error_rate': 'Error rate',
  'baseline.cycle_days': 'Cycle time',
  'baseline.hourly_cost': 'Hourly cost',
  'target.minutes_per_unit': 'Target minutes per item',
  'target.error_rate': 'Target error rate',
  'target.cycle_days': 'Target cycle time',
  'target.auto_rate': 'Target automation rate',
  'cost.license_per_year': 'License / year',
  'cost.implementation': 'Implementation',
  'cost.running_per_year': 'Running cost / year',
  'test.accuracy': 'Test accuracy',
  'test.minutes_per_unit': 'Test minutes per item',
  'test.samples': 'Test samples',
  'post.minutes_per_unit': 'Minutes per item (live)',
  'post.volume_per_month': 'Monthly volume (live)',
  'post.error_rate': 'Error rate (live)',
  'post.cycle_days': 'Cycle time (live)',
  'post.active_users': 'Active users',
  'post.calls_per_month': 'Calls per month',
  'post.adoption_rate': 'Adoption rate',
  other_annual_benefit: 'Other annual benefit',
};

export const ROI_GROUPS = ['baseline', 'target', 'cost', 'test', 'post'] as const;

/** 按"分组.字段"列出所有已填的指标 */
export function listMetrics(roi: Roi): { key: string; group: string; label: string; metric: Metric }[] {
  const out: { key: string; group: string; label: string; metric: Metric }[] = [];
  for (const group of ROI_GROUPS) {
    for (const [field, m] of Object.entries(roi[group] ?? {})) {
      if (m) out.push({ key: `${group}.${field}`, group, label: METRIC_LABELS[`${group}.${field}`] ?? field, metric: m as Metric });
    }
  }
  if (roi.other_annual_benefit) {
    out.push({ key: 'other_annual_benefit', group: 'other', label: METRIC_LABELS.other_annual_benefit, metric: roi.other_annual_benefit });
  }
  return out;
}

/** baseline 缺哪些（spec §10：业务量、耗时、人数、错误率或周期、每小时成本） */
export function baselineGaps(roi: Roi): string[] {
  const b = roi.baseline;
  const gaps: string[] = [];
  if (!b.volume_per_month) gaps.push('每月业务量');
  if (!b.minutes_per_unit) gaps.push('每单人工耗时');
  if (!b.people) gaps.push('涉及人数');
  if (!b.error_rate && !b.cycle_days) gaps.push('错误率或周期');
  if (!b.hourly_cost) gaps.push('每小时人力成本');
  return gaps;
}

/** 上线后指标是否为空 */
export function postIsEmpty(roi: Roi): boolean {
  return Object.values(roi.post).every((m) => !m);
}

export function computeRoi(roi: Roi): RoiResult {
  const unsourced = listMetrics(roi)
    .filter((m) => !m.metric.source)
    .map((m) => m.label);
  const missing: string[] = [];
  const b = roi.baseline;

  const volume = roi.post.volume_per_month?.value ?? b.volume_per_month?.value;
  const before = b.minutes_per_unit?.value;
  const hourly = b.hourly_cost?.value;
  let after: number | undefined;
  let basis: RoiBasis | undefined;
  if (roi.post.minutes_per_unit) [after, basis] = [roi.post.minutes_per_unit.value, '上线实测'];
  else if (roi.test.minutes_per_unit) [after, basis] = [roi.test.minutes_per_unit.value, '测试'];
  else if (roi.target.minutes_per_unit) [after, basis] = [roi.target.minutes_per_unit.value, '目标'];

  if (volume === undefined) missing.push(METRIC_LABELS['baseline.volume_per_month']);
  if (before === undefined) missing.push(METRIC_LABELS['baseline.minutes_per_unit']);
  if (hourly === undefined) missing.push(METRIC_LABELS['baseline.hourly_cost']);
  if (after === undefined) missing.push('新每单耗时（目标 / 测试 / 上线）');
  const license = roi.cost.license_per_year?.value;
  const running = roi.cost.running_per_year?.value;
  if (license === undefined && running === undefined) missing.push('年成本（License 或运行费用）');

  const result: RoiResult = { basis, missing, unsourced };
  if (volume === undefined || before === undefined || hourly === undefined || after === undefined) return result;

  result.savedHoursPerMonth = (volume * (before - after)) / 60;
  result.annualBenefit = result.savedHoursPerMonth * hourly * 12 + (roi.other_annual_benefit?.value ?? 0);
  if (license === undefined && running === undefined) return result;

  const annual = (license ?? 0) + (running ?? 0);
  result.annualCost = annual;
  if (annual > 0) result.roi = (result.annualBenefit - annual) / annual;
  result.totalInvestment = (roi.cost.implementation?.value ?? 0) + annual;
  if (result.annualBenefit > 0) result.paybackMonths = result.totalInvestment / (result.annualBenefit / 12);
  return result;
}
