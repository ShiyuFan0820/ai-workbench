// 确定性规则（spec §15.2）：任务何时进入"进行中"、各种提醒、派生数据。
// 纯函数，"今天"由调用方传入（新加坡日期），不读文件、不依赖 Astro，
// 构建时、浏览器里和命令行都用同一份。
import {
  CLIENT_ACTIVE_DAYS, CLIENT_DORMANT_DAYS,
  DEFAULT_LEAD_DAYS,
  INTERNAL,
  NODE_LEAD_DAYS,
  NUDGE_DAYS,
  ONSITE_PACK,
  ONSITE_PACK_EN,
  PERSONAL,
  PROJECT_REVIEW_DAYS,
  PROJECT_SOON_WORKDAYS,
  PROJECT_STALE_DAYS,
  QA_TAG,
  STAGES,
  TODAY_LIMIT,
  WIP_LIMIT,
} from './enums.ts';
import type { Client, Dataset, Focus, Log, Node, Project, Task } from './schema.ts';
import { addDays, addWorkingDays, daysBetween, isWorkingDay, monthOf, startOfWeek, weekday, type ISODate } from './dates.ts';
import { baselineGaps, computeRoi, postIsEmpty, type RoiResult } from './roi.ts';

/* ---------- 任务（§7） ---------- */

export type EffectiveStatus = '池中' | '进行中' | '等待检查' | '完成' | '休眠';

/** 还没完成、也没休眠的任务（休眠的不算待办，2026-12-28） */
export const isOpen = (v: Pick<TaskView, 'effective'>) => v.effective !== '完成' && v.effective !== '休眠';

export interface TaskView {
  task: Task;
  lead: number;
  /** due 往前数 lead 个工作日；没有 due 时为空 */
  start?: ISODate;
  effective: EffectiveStatus;
  /** 按日期自动进入"进行中"（文件里仍是"池中"） */
  auto: boolean;
  overdue: boolean;
  dueToday: boolean;
  daysOverdue: number;
  waiting: boolean;
}

export function leadDaysOf(t: Pick<Task, 'type' | 'lead_days'>): number {
  return t.lead_days ?? DEFAULT_LEAD_DAYS[t.type];
}

export function viewTask(task: Task, today: ISODate): TaskView {
  const lead = leadDaysOf(task);
  const start = task.due ? addWorkingDays(task.due, -lead) : undefined;
  let effective: EffectiveStatus = task.status;
  let auto = false;
  if (task.status === '池中' && start && today >= start) {
    effective = '进行中';
    auto = true;
  }
  const open = effective !== '完成' && effective !== '休眠';
  const overdue = open && !!task.due && task.due < today;
  return {
    task,
    lead,
    start,
    effective,
    auto,
    overdue,
    dueToday: open && task.due === today,
    daysOverdue: overdue ? daysBetween(task.due!, today) : 0,
    waiting: open && !!task.waiting_on,
  };
}

/* ---------- §18 客户 / 项目 / 节点 / 任务 ---------- */

/** 任务属于哪个客户：一律由项目推导（§18.1）。内部、个人事务没有客户 */
export function clientOfTask(task: Pick<Task, 'project'>, projects: Project[]): string | undefined {
  if (task.project === INTERNAL || task.project === PERSONAL) return undefined;
  const client = projects.find((p) => p.id === task.project)?.client;
  return client && client !== INTERNAL ? client : undefined;
}

export type ClientStatus = (typeof STAGES)[number] | '线索' | '休眠候选' | '休眠' | '丢单';

/** 客户状态由项目推导（§18.3）：手写的"休眠 / 丢单"优先；有进行中项目取最靠后的阶段；只有暂停 / 完成的项目 = 休眠候选；没有项目 = 线索 */
export function clientStatusOf(c: Pick<Client, 'id' | 'status'>, projects: Project[]): ClientStatus {
  if (c.status) return c.status;
  const own = projects.filter((p) => p.client === c.id);
  const active = own.filter((p) => p.status === '进行中');
  if (active.length) return STAGES[Math.max(...active.map((p) => STAGES.indexOf(p.stage)))];
  return own.length ? '休眠候选' : '线索';
}

/** 活跃 = 不是休眠也不是丢单（回访提醒、客户列表默认只看这些） */
export const isActiveClient = (s: ClientStatus) => s !== '休眠' && s !== '丢单';

/** 节点临近时提前几个工作日提醒（§18.2） */
export const nodeLeadDays = (n: Pick<Node, 'type'>) => (n.type === 'demo' ? NODE_LEAD_DAYS.demo : NODE_LEAD_DAYS.other);

/** 项目的下一个节点：今天及以后、状态为"计划"的最早一个 */
export function nextNode(p: Pick<Project, 'milestones'>, today: ISODate): Node | undefined {
  return p.milestones.filter((m) => m.status === '计划' && m.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
}

/**
 * 项目 last_activity（§19.2，§18.5 的停滞提醒也用它）：提到它的记录、它下面任务的创建和完成、
 * 已经发生的节点变化（完成 / 取消 / 改期，取节点日期）、阶段变化、项目文件最后一次 git 提交。
 * 都没有就用开始日期；连开始日期也没有就算不出来（不提醒停滞）。
 */
export function projectLastActivity(p: Project, tasks: Task[], logs: Log[], today: ISODate): ISODate | undefined {
  const mine = tasks.filter((t) => t.project === p.id);
  const dates = [
    ...logs.filter((l) => l.projects.includes(p.id)).map((l) => l.date),
    ...mine.map((t) => t.created),
    ...mine.filter((t) => t.done_date).map((t) => t.done_date!),
    ...p.milestones.filter((m) => m.status !== '计划').map((m) => m.date),
    ...p.stage_history.map((h) => h.date),
    ...(p.updated ? [p.updated] : []),
    ...(p.start ? [p.start] : []),
  ].filter((d) => d <= today);
  return dates.sort().at(-1);
}

/* ---------- §19.2 项目列表分组 ---------- */

export type ProjectGroup = 'soon' | 'active' | 'stale' | 'inactive';
export const PROJECT_GROUPS: ProjectGroup[] = ['soon', 'active', 'stale', 'inactive'];

export interface ProjectRow {
  project: Project;
  group: ProjectGroup;
  lastActivity?: ISODate;
  /** 距 last_activity 的天数 */
  idleDays?: number;
  /** 近期组：最近的未完成节点或未完成任务的 due（已过期的也算，排最前） */
  soon?: { date: ISODate; label: string };
}

/**
 * 进行中项目分三组：🔥 未来 10 个工作日内有未完成节点或 due 任务（按日期从近到远）→
 * 💤 last_activity 超过 14 天（按停滞天数从长到短）→ 其余进行中（按 last_activity 从新到旧）。
 * 暂停 / 完成的放最后一组（按 last_activity 从新到旧），页面默认隐藏。返回值已按组和组内顺序排好。
 */
export function projectRows(projects: Project[], tasks: Task[], logs: Log[], today: ISODate): ProjectRow[] {
  const horizon = addWorkingDays(today, PROJECT_SOON_WORKDAYS);
  const rows = projects.map((p): ProjectRow => {
    const lastActivity = projectLastActivity(p, tasks, logs, today);
    const idleDays = lastActivity ? daysBetween(lastActivity, today) : undefined;
    if (p.status !== '进行中') return { project: p, group: 'inactive', lastActivity, idleDays };
    const upcoming = [
      ...p.milestones.filter((m) => m.status === '计划' && m.date <= horizon).map((m) => ({ date: m.date, label: m.title })),
      ...tasks.filter((t) => t.project === p.id && t.status !== '完成' && t.status !== '休眠' && t.due && t.due <= horizon).map((t) => ({ date: t.due!, label: t.title })),
    ].sort((a, b) => a.date.localeCompare(b.date));
    if (upcoming.length) return { project: p, group: 'soon', lastActivity, idleDays, soon: upcoming[0] };
    const live = STAGES.indexOf(p.stage) >= STAGES.indexOf('上线');
    if (!live && idleDays !== undefined && idleDays >= PROJECT_STALE_DAYS) return { project: p, group: 'stale', lastActivity, idleDays };
    return { project: p, group: 'active', lastActivity, idleDays };
  });
  const desc = (a?: string, b?: string) => (b ?? '').localeCompare(a ?? '');
  const within: Record<ProjectGroup, (a: ProjectRow, b: ProjectRow) => number> = {
    soon: (a, b) => a.soon!.date.localeCompare(b.soon!.date),
    active: (a, b) => desc(a.lastActivity, b.lastActivity),
    stale: (a, b) => (b.idleDays ?? 0) - (a.idleDays ?? 0),
    inactive: (a, b) => desc(a.lastActivity, b.lastActivity),
  };
  return rows.sort((a, b) => PROJECT_GROUPS.indexOf(a.group) - PROJECT_GROUPS.indexOf(b.group) || within[a.group](a, b) || a.project.title.localeCompare(b.project.title, 'zh'));
}

/* ---------- 资源使用（§11）：只由引用推导，不手动维护、不记点击 ---------- */

export interface ResourceUse {
  lastUsed?: ISODate;
  /** 引用它的记录、项目、任务各算一次 */
  count: number;
}

/**
 * 记录的 resources 取记录日期；任务的 resources 取完成日期（没完成取创建日期）；
 * 项目的 resources 取开始日期（没有就取文件最后提交日期）。今天以后的日期不算。
 */
export function resourceUsage(ds: Pick<Dataset, 'resources' | 'logs' | 'tasks' | 'projects'>, today: ISODate): Record<string, ResourceUse> {
  const use: Record<string, ResourceUse> = Object.fromEntries(ds.resources.map((r) => [r.id, { count: 0 }]));
  const add = (ids: string[], date: ISODate | undefined) => {
    for (const id of new Set(ids)) {
      const u = use[id];
      if (!u) continue;
      u.count++;
      if (date && date <= today && (!u.lastUsed || date > u.lastUsed)) u.lastUsed = date;
    }
  };
  for (const l of ds.logs) add(l.resources, l.date);
  for (const t of ds.tasks) add(t.resources, t.done_date ?? t.created);
  for (const p of ds.projects) add(p.resources, p.start ?? p.updated);
  return use;
}

/** §7 排序：逾期 → 即将到期（按 due） → 其他 */
export function byUrgency(a: TaskView, b: TaskView): number {
  const da = a.task.due ?? '9999-12-31';
  const db = b.task.due ?? '9999-12-31';
  return da < db ? -1 : da > db ? 1 : a.task.title.localeCompare(b.task.title, 'zh');
}

/* ---------- 提醒 ---------- */

export type FlagLevel = 'red' | 'orange' | 'yellow' | 'purple' | 'green' | 'gray';

export const FLAG_KINDS = {
  'task-overdue': '任务逾期',
  'task-waiting': '等别人',
  'wip-over': '进行中超过 5 个',
  'weekly-review': '没有 due 的池中任务（周五清理）',
  'client-followup': '客户本周该回访（含逾期）',
  'client-no-project': '客户下没有进行中的项目：周五问新建项目、改为休眠还是丢单',
  'milestone-due': '项目节点临近（demo 提前 5 个工作日，其他 3 个）',
  'milestone-result': '节点日期已过仍是"计划"：追问结果',
  'onsite-today': '今天有外勤节点（onsite: true）：出门前带充电线和扩展坞',
  'project-stale-14': '进行中项目 14 天没有更新：💤 状态检查',
  'project-stale-30': '进行中项目 30 天没有更新：周五问暂停 / 完成 / 继续',
  'baseline-missing': '缺 baseline',
  'roi-missing': 'ROI 待补',
  'evidence-missing': '证据待补',
  'qa-answer-missing': 'Q&A 答案待补',
  'case-study': 'Case study 候选',
} as const;
export type FlagKind = keyof typeof FLAG_KINDS;

/** 计入"待补项数量"的提醒 */
export const TODO_KINDS: FlagKind[] = ['baseline-missing', 'roi-missing', 'evidence-missing', 'qa-answer-missing'];

export interface Flag {
  kind: FlagKind;
  level: FlagLevel;
  ref?: { type: 'tasks' | 'clients' | 'projects' | 'achievements' | 'resources'; id: string };
  title: string;
  detail?: string;
  /** 相关日期（到期日、节点日期、最近联系等） */
  date?: ISODate;
  /** 界面翻译用的参数（见 src/i18n） */
  params?: Record<string, string | number>;
}

const BASELINE_EN: Record<string, string> = {
  每月业务量: 'monthly volume',
  每单人工耗时: 'minutes per item',
  涉及人数: 'headcount',
  错误率或周期: 'error rate or cycle time',
  每小时人力成本: 'hourly cost',
};


/* ---------- 记录 → 时间线 ---------- */

export interface TimelineItem {
  date: ISODate;
  logId: string;
  logType: Log['type'];
  /** 与对象相关的条目（来自"做了什么"和"结果或反馈"） */
  lines: string[];
}

/** 把记录正文按二级标题拆开，取列表项 */
export function logSections(body = ''): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  let current = '';
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    const h = line.match(/^##\s+(.+)$/);
    if (h) {
      current = h[1].trim();
      out[current] ??= [];
      continue;
    }
    const item = line.match(/^(?:[-*]|\d+\.)\s+(.+)$/);
    if (item) (out[current] ??= []).push(item[1].trim());
    else if (line && line !== '—') (out[current] ??= []).push(line);
  }
  return out;
}

/** 从一篇记录里挑出提到这些关键词的条目；一条都没提到就用"做了什么"的全部条目 */
export function linesAbout(log: Log, keywords: string[], onlySubject = true): string[] {
  const s = logSections(log.body);
  const pool = [...(s['做了什么'] ?? []), ...(s['结果或反馈'] ?? []), ...(s['本周小结'] ?? [])];
  const hits = pool.filter((l) => keywords.some((k) => k && l.includes(k)));
  if (hits.length) return hits;
  // 一条也没对上：这天只记了它一个时才整段算它的，否则不把别的事混进来
  if (!onlySubject) return [];
  const did = s['做了什么'] ?? s['本周小结'] ?? [];
  return did.length ? did : log.body?.trim() === '—' ? ['—'] : [];
}

/** 标题和去掉括号说明后的短标题，记录里常只写短的 */
export const titleKeys = (title: string): string[] => {
  const short = title.replace(/[（(][^）)]*[）)]/g, '').trim();
  return short && short !== title ? [title, short] : [title];
};

/* ---------- 派生 ---------- */

export interface Derived {
  today: ISODate;
  weekStart: ISODate;
  weekEnd: ISODate;
  tasks: TaskView[];
  inProgress: TaskView[];
  /** 等别人回应、等测试或检查结果 */
  checking: TaskView[];
  poolDated: TaskView[];
  poolUndated: TaskView[];
  done: TaskView[];
  /** 休眠的任务（不算待办） */
  dormant: TaskView[];
  clientLastContact: Record<string, ISODate | undefined>;
  /** 资源最近使用和使用次数（由记录、项目、任务的引用推导） */
  resourceUse: Record<string, ResourceUse>;
  roi: Record<string, RoiResult>;
  projectTimeline: Record<string, TimelineItem[]>;
  clientInteractions: Record<string, TimelineItem[]>;
  caseStudies: string[];
  flags: Flag[];
  todoCount: number;
  week: { loggedDays: number; workdays: number; doneCount: number; poolUndated: number; todoCount: number };
  pipeline: { status: ClientStatus; count: number }[];
  /** 推导出来的客户状态（§18.3） */
  clientStatus: Record<string, ClientStatus>;
  /** 客户的下一个节点：所有进行中项目里最近的未来节点 */
  clientNext: Record<string, { project: Project; node: Node } | undefined>;
  projectLastActivity: Record<string, ISODate | undefined>;
  /** §19.2 项目列表：分好组、排好序 */
  projectRows: ProjectRow[];
  activeProjects: Project[];
  monthFocus: (Focus & { loggedDays: number })[];
}

const maxDate = (a?: ISODate, b?: ISODate) => (!a ? b : !b ? a : a > b ? a : b);

export function derive(ds: Dataset, today: ISODate): Derived {
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);

  /* 任务 */
  const tasks = ds.tasks.map((t) => viewTask(t, today));
  const inProgress = tasks.filter((v) => v.effective === '进行中').sort(byUrgency);
  const checking = tasks.filter((v) => v.effective === '等待检查').sort(byUrgency);
  const poolDated = tasks.filter((v) => v.effective === '池中' && v.task.due).sort(byUrgency);
  const poolUndated = tasks.filter((v) => v.effective === '池中' && !v.task.due);
  const done = tasks
    .filter((v) => v.effective === '完成')
    .sort((a, b) => (b.task.done_date ?? '').localeCompare(a.task.done_date ?? ''));
  const dormant = tasks.filter((v) => v.effective === '休眠');

  /* 记录 → 最近联系、最近使用、时间线、互动记录 */
  const clientName = Object.fromEntries(ds.clients.map((c) => [c.id, c.name]));
  const clientLastContact: Record<string, ISODate | undefined> = {};
  const projectTimeline: Record<string, TimelineItem[]> = {};
  const clientInteractions: Record<string, TimelineItem[]> = {};
  for (const c of ds.clients) {
    clientLastContact[c.id] = c.last_contact;
    clientInteractions[c.id] = [];
  }
  for (const p of ds.projects) projectTimeline[p.id] = [];

  const logsNewestFirst = [...ds.logs].sort((a, b) => b.date.localeCompare(a.date));
  for (const log of logsNewestFirst) {
    for (const id of log.projects) {
      const p = ds.projects.find((x) => x.id === id);
      if (!p) continue;
      projectTimeline[id].push({ date: log.date, logId: log.id, logType: log.type, lines: linesAbout(log, [...titleKeys(p.title), clientName[p.client]], log.projects.length === 1) });
    }
    for (const id of log.clients) {
      if (!(id in clientLastContact)) continue;
      const titles = ds.projects.filter((p) => p.client === id).flatMap((p) => titleKeys(p.title));
      clientInteractions[id].push({ date: log.date, logId: log.id, logType: log.type, lines: linesAbout(log, [clientName[id], ...titles], log.clients.length === 1) });
      clientLastContact[id] = maxDate(clientLastContact[id], log.date);
    }
  }

  /* 提醒 */
  const flags: Flag[] = [];

  for (const v of tasks) {
    const ref = { type: 'tasks' as const, id: v.task.id };
    if (v.overdue) flags.push({ kind: 'task-overdue', level: 'red', ref, title: v.task.title, detail: `逾期 ${v.daysOverdue} 天`, date: v.task.due, params: { n: v.daysOverdue } });
    if (v.waiting) flags.push({ kind: 'task-waiting', level: 'purple', ref, title: v.task.title, detail: `等${v.task.waiting_on}`, params: { who: v.task.waiting_on! } });
  }
  if (inProgress.length > WIP_LIMIT) {
    flags.push({ kind: 'wip-over', level: 'orange', title: `进行中 ${inProgress.length} 项`, detail: `超过 ${WIP_LIMIT} 个`, params: { n: inProgress.length, limit: WIP_LIMIT } });
  }
  if (poolUndated.length > 0) {
    flags.push({
      kind: 'weekly-review',
      level: weekday(today) === 5 ? 'orange' : 'gray',
      title: `${poolUndated.length} 条没有 due 的池中任务`,
      detail: '周五 Weekly Review：做 / 定日期 / 删',
      params: { n: poolUndated.length },
    });
  }

  const activeProjects = ds.projects.filter((p) => p.status === '进行中');
  const clientStatus = Object.fromEntries(ds.clients.map((c) => [c.id, clientStatusOf(c, ds.projects)])) as Record<string, ClientStatus>;
  const clientNext: Derived['clientNext'] = {};
  for (const c of ds.clients) {
    const ref = { type: 'clients' as const, id: c.id };
    clientNext[c.id] = activeProjects
      .filter((p) => p.client === c.id)
      .map((p) => ({ project: p, node: nextNode(p, today)! }))
      .filter((x) => x.node)
      .sort((a, b) => a.node.date.localeCompare(b.node.date))[0];
    if (!isActiveClient(clientStatus[c.id])) continue;
    if (c.next_followup && c.next_followup <= weekEnd) {
      const late = c.next_followup < today;
      flags.push({
        kind: 'client-followup',
        level: late ? 'red' : 'orange',
        ref,
        title: c.name,
        detail: late ? `回访逾期 ${daysBetween(c.next_followup, today)} 天` : '本周回访',
        date: c.next_followup,
        params: late ? { n: daysBetween(c.next_followup, today) } : {},
      });
    }
    // §18.5：客户本身不再按天数提醒；只有客户下没有进行中项目时，周五问一次
    if (!activeProjects.some((p) => p.client === c.id)) {
      flags.push({ kind: 'client-no-project', level: weekday(today) === 5 ? 'orange' : 'gray', ref, title: c.name, detail: '没有进行中的项目：新建项目、改为休眠，还是丢单？' });
    }
  }

  const roi: Record<string, RoiResult> = {};
  const caseStudies: string[] = [];
  const lastUpdate: Record<string, ISODate | undefined> = {};
  for (const p of ds.projects) {
    const ref = { type: 'projects' as const, id: p.id };
    const r = computeRoi(p.roi);
    roi[p.id] = r;
    const si = STAGES.indexOf(p.stage);
    const gaps = baselineGaps(p.roi);
    const live = si >= STAGES.indexOf('上线');

    lastUpdate[p.id] = projectLastActivity(p, ds.tasks, ds.logs, today);
    if (p.status === '进行中') {
      // §18.2：节点临近按类型提前提醒；过了日期还是"计划"就追问结果
      for (const m of p.milestones) {
        if (m.status !== '计划') continue;
        const title = `${p.title} · ${m.title}`;
        if (m.date < today) {
          const n = daysBetween(m.date, today);
          flags.push({ kind: 'milestone-result', level: 'red', ref, title, detail: `节点已过 ${n} 天，结果待补`, date: m.date, params: { n } });
        } else if (today >= addWorkingDays(m.date, -nodeLeadDays(m))) {
          flags.push({ kind: 'milestone-due', level: 'orange', ref, title, detail: m.date === today ? '今天的节点' : '节点临近', date: m.date, params: { today } });
        }
        // 外勤当天：提醒带东西
        if (m.onsite && m.date === today) {
          flags.push({ kind: 'onsite-today', level: 'orange', ref, title, detail: `🎒 今天外勤：带${ONSITE_PACK.join('、')}`, date: m.date, params: { pack: ONSITE_PACK.join('、'), packEn: ONSITE_PACK_EN.join(', ') } });
        }
      }
      // §18.5：按项目判断停滞
      const last = lastUpdate[p.id];
      // 已上线（上线 / 追踪）的项目没有新动静是正常的，不再问「还在推进吗」
      const gap = last && !live ? daysBetween(last, today) : 0;
      if (gap >= PROJECT_REVIEW_DAYS) {
        flags.push({ kind: 'project-stale-30', level: 'orange', ref, title: p.title, detail: `${gap} 天没有更新：改为暂停 / 完成，还是继续？`, date: last, params: { n: gap } });
      } else if (gap >= PROJECT_STALE_DAYS) {
        flags.push({ kind: 'project-stale-14', level: 'gray', ref, title: p.title, detail: `💤 ${gap} 天没有更新：还在推进吗？`, date: last, params: { n: gap } });
      }
      // 节点不是必须的：暂定或暂无安排也是一种状态，不再提醒「缺下一个节点」（2026-11-25 他定）
    }
    if (p.status === '完成' || !p.ai) continue;
    // 售前推广和演示阶段客户还没给数据；进入"试用"才要求 baseline 齐全
    if (si >= STAGES.indexOf('试用') && gaps.length) flags.push({ kind: 'baseline-missing', level: 'yellow', ref, title: p.title, detail: `缺 baseline：${gaps.join('、')}`, params: { gaps: gaps.join('、'), gapsEn: gaps.map((g) => BASELINE_EN[g] ?? g).join(', ') } });
    if (live && postIsEmpty(p.roi)) flags.push({ kind: 'roi-missing', level: 'yellow', ref, title: p.title, detail: 'ROI 待补：上线后指标为空' });
    if (live && r.basis === '上线实测' && r.roi !== undefined && gaps.length === 0 && r.unsourced.length === 0) {
      caseStudies.push(p.id);
      flags.push({ kind: 'case-study', level: 'green', ref, title: p.title, detail: `ROI ${Math.round(r.roi * 100)}%，数据齐全，可做 case study`, params: { roi: Math.round(r.roi * 100) } });
    }
  }

  for (const a of ds.achievements) {
    if (a.evidence.length === 0) flags.push({ kind: 'evidence-missing', level: 'yellow', ref: { type: 'achievements', id: a.id }, title: a.title, detail: '证据待补' });
  }
  for (const r of ds.resources) {
    if (r.tags.includes(QA_TAG) && (!r.body?.trim() || r.body.includes('待补'))) {
      flags.push({ kind: 'qa-answer-missing', level: 'yellow', ref: { type: 'resources', id: r.id }, title: r.title, detail: '⚠️ 答案待补' });
    }
  }

  const levelOrder: Record<FlagLevel, number> = { red: 0, orange: 1, purple: 2, yellow: 3, green: 4, gray: 5 };
  flags.sort((a, b) => levelOrder[a.level] - levelOrder[b.level] || (a.date ?? '9').localeCompare(b.date ?? '9'));
  const todoCount = flags.filter((f) => TODO_KINDS.includes(f.kind)).length;

  /* 本周小结（§6 第 6 块） */
  const friday = addDays(weekStart, 4);
  const lastWorkday = today < friday ? today : friday;
  const loggedDays = new Set(ds.logs.filter((l) => l.type === '日' && l.date >= weekStart && l.date <= lastWorkday).map((l) => l.date)).size;
  // 本周应记录的天数：周一到周五去掉公共假日
  const workdays = [0, 1, 2, 3, 4].map((i) => addDays(weekStart, i)).filter(isWorkingDay).length;
  const doneCount = done.filter((v) => v.task.done_date! >= weekStart && v.task.done_date! <= weekEnd).length;

  const pipeline = (['线索', ...STAGES, '休眠候选', '休眠', '丢单'] as ClientStatus[]).map((status) => ({
    status,
    count: ds.clients.filter((c) => clientStatus[c.id] === status).length,
  }));

  /* 本月重点：推进天数 = 本月记录里关联该编号的天数 */
  const month = monthOf(today);
  const monthLogs = ds.logs.filter((l) => l.type === '日' && monthOf(l.date) === month);
  const monthFocus = ds.focus
    .filter((f) => f.month === month)
    .sort((a, b) => a.no - b.no)
    .map((f) => ({ ...f, loggedDays: monthLogs.filter((l) => l.focus.includes(f.no)).length }));

  return {
    today,
    weekStart,
    weekEnd,
    tasks,
    inProgress,
    checking,
    poolDated,
    poolUndated,
    done,
    dormant,
    clientLastContact,
    resourceUse: resourceUsage(ds, today),
    roi,
    projectTimeline,
    clientInteractions,
    caseStudies,
    flags,
    todoCount,
    week: { loggedDays, workdays, doneCount, poolUndated: poolUndated.length, todoCount },
    pipeline,
    clientStatus,
    clientNext,
    projectLastActivity: lastUpdate,
    projectRows: projectRows(ds.projects, ds.tasks, ds.logs, today),
    activeProjects,
    monthFocus,
  };
}

/* ---------- 2026-12-14 改版：首页「今天」、任务三栏、客户三段 ---------- */

/** 任务归哪一栏：我要动 / 等别人 / 以后再说 / 完成 */
export type TaskLane = 'mine' | 'waiting' | 'later' | 'done' | 'dormant';

export function taskLane(v: TaskView): TaskLane {
  if (v.effective === '完成') return 'done';
  if (v.effective === '休眠') return 'dormant';
  if (v.waiting || v.effective === '等待检查') return 'waiting';
  if (v.effective === '进行中' || v.task.due) return 'mine';
  return 'later';
}

/** 任务归谁：客户 id；内部事务 internal；个人事务 personal（logo 和分组用） */
export function ownerOfTask(task: Pick<Task, 'project'>, projects: Project[]): string {
  if (task.project === PERSONAL) return PERSONAL;
  return clientOfTask(task, projects) ?? INTERNAL;
}

/**
 * 首页「今天做这几件」：只从"我要动、已经在做"的任务里挑，最多 limit 件。
 * 先排有日期的（逾期 → 今天 → 越近越前）；不够再用没有日期的补，客户的事排在内部和个人前面。
 */
export function todayPicks(tasks: TaskView[], projects: Project[], limit = TODAY_LIMIT): TaskView[] {
  const rank = (v: TaskView) => (v.task.due ? 0 : clientOfTask(v.task, projects) ? 1 : v.task.project === PERSONAL ? 3 : 2);
  return tasks
    .filter((v) => taskLane(v) === 'mine' && v.effective === '进行中')
    .sort((a, b) => rank(a) - rank(b) || byUrgency(a, b))
    .slice(0, limit);
}

/** 该催了：等别人的事里，到期日已经过了的，或者挂了 NUDGE_DAYS 天以上的 */
export interface Nudge {
  v: TaskView;
  /** 任务建了多少天 */
  days: number;
}

export function nudges(tasks: TaskView[], today: ISODate): Nudge[] {
  return tasks
    .filter((v) => taskLane(v) === 'waiting')
    .map((v) => ({ v, days: daysBetween(v.task.created, today) }))
    .filter((x) => x.v.overdue || x.days >= NUDGE_DAYS)
    .sort((a, b) => Number(b.v.overdue) - Number(a.v.overdue) || (a.v.overdue ? byUrgency(a.v, b.v) : b.days - a.days));
}

/** 标题里写的日期（"11/19""11 月 19 日"），按离今天最近的那一年算 */
export function dateInTitle(title: string, today: ISODate): ISODate | undefined {
  const m = title.match(/(?<![\d.\/])(\d{1,2})\/(\d{1,2})(?![\d\/])/) ?? title.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
  if (!m) return undefined;
  const [mo, day] = [Number(m[1]), Number(m[2])];
  if (mo < 1 || mo > 12 || day < 1 || day > 31) return undefined;
  const at = (year: number) => `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  // 按离今天最近的那一年算：12 月看到"1/5"是明年初的事，不当成过期
  const year = Number(today.slice(0, 4));
  return [at(year - 1), at(year), at(year + 1)].sort((x, y) => Math.abs(daysBetween(today, x)) - Math.abs(daysBetween(today, y)))[0];
}

/** 看着已经过期：没写 due、标题里的日期已经过了，但任务还没完成（等别人的不算，那些归「该催了」）。只是指出来，不改任务 */
export function staleLooking(tasks: TaskView[], today: ISODate): { v: TaskView; date: ISODate; days: number }[] {
  return tasks
    .filter((v) => (taskLane(v) === 'mine' || taskLane(v) === 'later') && !v.task.due)
    .map((v) => ({ v, date: dateInTitle(v.task.title, today) }))
    .filter((x): x is { v: TaskView; date: ISODate } => !!x.date && x.date < today)
    .map((x) => ({ ...x, days: daysBetween(x.date, today) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** 最近 weeks 周每周完成的任务数（不含本周），从早到晚 */
export function weeklyDone(tasks: TaskView[], today: ISODate, weeks = 8): { weekStart: ISODate; count: number }[] {
  const thisWeek = startOfWeek(today);
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(thisWeek, -7 * (weeks - i));
    const weekEnd = addDays(weekStart, 6);
    return { weekStart, count: tasks.filter((v) => v.task.done_date && v.task.done_date >= weekStart && v.task.done_date <= weekEnd).length };
  });
}

/** 客户分三段：在跟 / 等对方 / 休眠 */
export type ClientGroup = 'active' | 'waiting' | 'dormant';
export const CLIENT_GROUPS: ClientGroup[] = ['active', 'waiting', 'dormant'];
/** 为什么算休眠：自己标的 / 超过 CLIENT_DORMANT_DAYS 天没消息 / 两周以上没联系也没有在等的事 */
export type DormantReason = 'marked' | 'silent' | 'idle';

export interface ClientRow {
  client: Client;
  group: ClientGroup;
  dormant?: DormantReason;
  status: ClientStatus;
  /** 最近联系 */
  last?: ISODate;
  idleDays?: number;
  /** 往后 CLIENT_ACTIVE_DAYS 天内最近的一个日期（任务 due、节点、回访） */
  soon?: ISODate;
  /** 进行中的项目数、没完成的任务数、其中等别人的 */
  projects: number;
  open: number;
  waiting: number;
  /** 等的是谁（第一件等别人的事）、那件事叫什么 */
  waitingOn?: string;
  waitingFor?: string;
}

/**
 * 丢单的不列，其余都列。
 * 在跟 = 最近 CLIENT_ACTIVE_DAYS 天有联系，或往后 CLIENT_ACTIVE_DAYS 天内有到期的任务、计划的节点、回访；
 * 等对方 = 不在跟，有等别人的任务，而且没消息还不到 CLIENT_DORMANT_DAYS 天；
 * 休眠 = 自己标了休眠，或超过 CLIENT_DORMANT_DAYS 天没消息（不管是不是在等对方），或不在跟也没有在等的事。
 * 这只决定页面上放在哪一段，不改客户文件里的 status。
 */
export function clientRows(ds: Pick<Dataset, 'clients' | 'projects'>, d: Pick<Derived, 'today' | 'tasks' | 'clientLastContact' | 'clientStatus'>): ClientRow[] {
  const { today } = d;
  const horizon = addDays(today, CLIENT_ACTIVE_DAYS);
  const order: Record<ClientGroup, number> = { active: 0, waiting: 1, dormant: 2 };
  return ds.clients
    .filter((c) => d.clientStatus[c.id] !== '丢单')
    .map((c): ClientRow => {
      const own = ds.projects.filter((p) => p.client === c.id);
      const tasks = d.tasks.filter((v) => isOpen(v) && own.some((p) => p.id === v.task.project));
      const waitingTasks = tasks.filter((v) => taskLane(v) === 'waiting');
      const last = d.clientLastContact[c.id];
      const idleDays = last ? daysBetween(last, today) : undefined;
      const dates = [
        ...tasks.filter((v) => taskLane(v) === 'mine').map((v) => v.task.due),
        ...own.filter((p) => p.status === '进行中').flatMap((p) => p.milestones.filter((m) => m.status === '计划').map((m) => m.date)),
        c.next_followup,
      ].filter((x): x is ISODate => !!x && x >= today && x <= horizon);
      const soon = dates.sort()[0];
      const marked = d.clientStatus[c.id] === '休眠';
      const inMotion = (idleDays !== undefined && idleDays <= CLIENT_ACTIVE_DAYS) || !!soon;
      const silent = idleDays !== undefined && idleDays > CLIENT_DORMANT_DAYS;
      const dormant: DormantReason | undefined = marked ? 'marked' : inMotion ? undefined : silent ? 'silent' : waitingTasks.length ? undefined : 'idle';
      const group: ClientGroup = dormant ? 'dormant' : inMotion ? 'active' : 'waiting';
      return {
        client: c,
        group,
        dormant,
        status: d.clientStatus[c.id],
        last,
        idleDays,
        soon: marked ? undefined : soon,
        projects: own.filter((p) => p.status === '进行中').length,
        open: tasks.length,
        waiting: waitingTasks.length,
        waitingOn: waitingTasks[0]?.task.waiting_on,
        waitingFor: waitingTasks[0]?.task.title,
      };
    })
    .sort(
      (a, b) =>
        order[a.group] - order[b.group] ||
        // 休眠：自己标的排最后，其余停得久的在前
        (a.group === 'dormant' ? Number(a.dormant === 'marked') - Number(b.dormant === 'marked') || (b.idleDays ?? 0) - (a.idleDays ?? 0) : (b.last ?? '').localeCompare(a.last ?? '')) ||
        a.client.name.localeCompare(b.client.name, 'zh'),
    );
}
