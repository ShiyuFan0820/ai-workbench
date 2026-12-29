// 页面展示用的小工具：格式化、颜色映射。只做显示，不含业务规则。
import type { Dataset, Project, Task } from './schema.ts';
import { INTERNAL, PERSONAL } from './enums.ts';
import type { FlagLevel, TaskView } from './rules.ts';
import type { ISODate } from './dates.ts';
import { L, dRel, type L as LT } from '../i18n/index.ts';

export const AREA_COLOR = {
  task: 'var(--c-task)',
  client: 'var(--c-client)',
  project: 'var(--c-project)',
  resource: 'var(--c-resource)',
  growth: 'var(--c-growth)',
  log: 'var(--c-log)',
} as const;

export const LEVEL_COLOR: Record<FlagLevel, string> = {
  red: 'var(--red)',
  orange: 'var(--orange)',
  yellow: 'var(--yellow)',
  purple: 'var(--purple)',
  green: 'var(--green)',
  gray: 'var(--text-3)',
};

/** 客户状态（由项目推导，§18.3）的颜色：前期偏橙，建设和演示偏蓝，上线以后偏绿 */
export const CLIENT_STATUS_COLOR: Record<string, string> = {
  线索: 'var(--text-3)',
  需求: 'var(--c-client)',
  方案: 'color-mix(in srgb, var(--c-client) 70%, var(--c-task))',
  构建: 'var(--c-task)',
  Demo: 'color-mix(in srgb, var(--c-task) 70%, var(--purple))',
  试用: 'var(--purple)',
  实施: 'color-mix(in srgb, var(--purple) 55%, var(--c-project))',
  上线: 'var(--c-project)',
  追踪: 'color-mix(in srgb, var(--c-project) 70%, var(--text-3))',
  休眠候选: 'var(--yellow)',
  休眠: 'color-mix(in srgb, var(--text-3) 45%, var(--card))',
  丢单: 'var(--red)',
};

/** 资源类别图标（§11）。卡片没有缩略图时用它 */
export const CATEGORY_BADGE: Record<string, { label: LT; color: string }> = {
  演示: { label: L('DEMO', 'DEMO'), color: 'var(--purple)' },
  话术与口径: { label: L('话术', 'TALK'), color: 'var(--c-client)' },
  实施与开发: { label: L('实施', 'BUILD'), color: 'var(--c-resource)' },
  方法与模板: { label: L('模板', 'TPL'), color: 'var(--orange)' },
  学习: { label: L('学习', 'LEARN'), color: 'var(--c-growth)' },
};

export function money(n: number): string {
  if (Math.abs(n) >= 10_000) return `S$${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `S$${Math.round(n).toLocaleString('en-US')}`;
}

export function pct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

export function num(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/** 任务右侧的日期文字和颜色 */
export function dueLabel(v: TaskView, today: ISODate): { text: LT; color: string } {
  if (v.effective === '完成') return { text: v.task.done_date ? dRel(v.task.done_date, today) : L('完成', 'Done'), color: 'var(--text-3)' };
  if (!v.task.due) return { text: L('—', '—'), color: 'var(--text-3)' };
  if (v.overdue) return { text: L(`逾期 ${v.daysOverdue} 天`, `${v.daysOverdue}d overdue`), color: 'var(--red)' };
  if (v.dueToday) return { text: L('今天', 'Today'), color: 'var(--orange)' };
  return { text: dRel(v.task.due, today), color: 'var(--text-2)' };
}

export function nameMaps(ds: Dataset) {
  const clients = Object.fromEntries(ds.clients.map((c) => [c.id, c.name]));
  const projects = Object.fromEntries(ds.projects.map((p) => [p.id, p.title]));
  const clientOf = (id: string) => (id === 'internal' ? '内部' : (clients[id] ?? id));
  /** 项目属于谁：客户项目写客户名；内部项目写用途（市场活动、产品 demo…），§19.1 */
  const ownerOf = (p: Pick<Project, 'kind' | 'client' | 'purpose'>) => (p.kind === 'internal' ? (p.purpose ?? '内部') : clientOf(p.client));
  /** 项目短名："青松 · 应付发票智能审核 Agent" */
  const projectLabel = (id: string) => {
    const p = ds.projects.find((x) => x.id === id);
    return p ? `${ownerOf(p)} · ${p.title}` : id;
  };
  /** 任务显示在哪：项目短名；内部 / 个人事务直接写"内部""个人" */
  const taskContext = (t: Pick<Task, 'project'>) => (t.project === PERSONAL ? 'Personal' : t.project === INTERNAL ? 'Internal' : projectLabel(t.project));
  return { clients, projects, clientOf, ownerOf, projectLabel, taskContext };
}

/** 把 project:xxx / log:xxx 这类证据引用转成链接 */
export function evidenceHref(ref: string): { href: string; label: string } {
  const m = ref.match(/^(project|log|achievement|case):(.+)$/);
  if (!m) return { href: ref, label: '链接' };
  const [, kind, id] = m;
  const href = kind === 'achievement' ? `/growth/#achievement-${id}` : kind === 'case' ? `/growth/case/${id}/` : `/${kind === 'project' ? 'projects' : 'log'}/${id}/`;
  return { href, label: kind === 'log' ? `记录 ${id.replace(/^(daily|weekly)\//, '')}` : kind === 'project' ? '项目' : kind === 'case' ? 'Case' : '成就' };
}
