// 所有内容类型的 zod schema 与枚举（依据 spec.md v1.1）。
// 这是唯一来源：src/content.config.ts（Astro 构建）和 flags 命令行（M1）都从这里导入。
// 改这里的任何字段或取值，都要同步改 CONVENTIONS.md。
import { z } from 'zod';

/* ---------- 枚举（在 enums.ts） ---------- */

export * from './enums.ts';
import {
  TASK_STATUS,
  TASK_TYPES,
  DEFAULT_LEAD_DAYS,
  WIP_LIMIT,
  CLIENT_MANUAL_STATUS,
  CLIENT_SIZES,
  DOMAINS,
  STAGES,
  PROJECT_STATUS,
  PROJECT_KINDS,
  PROJECT_PURPOSES,
  INTERNAL,
  PERSONAL,
  NODE_TYPES,
  NODE_STATUS,
  SOURCES,
  RESOURCE_CATEGORIES,
  QA_TAG,
  CLIENT_OK_TAG,
  SKILLS,
  MILESTONE_HORIZONS,
  MILESTONE_STATUS,
  FOCUS_STATUS,
  ACHIEVEMENT_TYPES,
  CASE_STATUS,
  REVIEW_KINDS,
  LOG_TYPES,
} from './enums.ts';

/* ---------- 基础类型 ---------- */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 日期统一成 'YYYY-MM-DD' 字符串（YAML 里写不写引号都可以） */
export const isoDate = z
  .union([z.string().regex(ISO_DATE, '日期格式应为 YYYY-MM-DD'), z.date()])
  .transform((v) => (typeof v === 'string' ? v : v.toISOString().slice(0, 10)));

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '应为小写英文、数字和连字符');
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, '月份格式应为 YYYY-MM');
const period = z.string().regex(/^\d{4}-((0[1-9]|1[0-2])|Q[1-4])$/, '周期格式应为 YYYY-MM 或 YYYY-Q1..Q4');
const skill = z.enum(SKILLS);

/** 一个带来源的数字（§10）。source 留空时页面显示"缺来源"，也不能算 ROI 齐全 */
export const metric = z.object({
  value: z.number(),
  unit: z.string().optional(),
  source: z.enum(SOURCES).optional(),
  note: z.string().optional(),
});

/**
 * 文件或资料的地址，四种写法：
 *   https://…          网页或 Google Drive
 *   files/…            仓库里的文件（public/files/ 下），网站上直接打开
 *   docs/<id>          仓库里的文档页（content/docs/ 下）
 *   ~/…                本机路径（文件或文件夹），用本地打开器打开，只在电脑上可用
 */
export const href = z.string().regex(/^(https?:\/\/\S+|files\/.+|docs\/[a-z0-9/-]+|~\/.+)$/, '地址应为 https://、files/、docs/ 或 ~/ 开头');
export const fileRef = z.object({ label: z.string(), href });
const localPath = z.string().regex(/^~\/.+/, '应为 ~/ 开头的本机路径');

/* ---------- §7 任务 ---------- */

/** 任务挂在哪：项目 id，或 internal（内部事务）、personal（个人 / 行政事务）。客户一律由项目推导（§18.1） */
const taskProject = z.union([z.literal(INTERNAL), z.literal(PERSONAL), slug], { error: '应为项目 id，或 internal / personal' });

export const taskSchema = z
  .object({
    title: z.string().min(1),
    status: z.enum(TASK_STATUS).default('池中'),
    type: z.enum(TASK_TYPES).default('普通'),
    project: taskProject,
    /** 任务是为哪个节点做的准备（节点 id，必须属于这个项目） */
    milestone: slug.optional(),
    /** 不写：客户由项目推导 */
    client: z.undefined({ error: '任务不写 client：客户由 project 推导（spec §18.1）' }).optional(),
    due: isoDate.optional(),
    lead_days: z.number().int().min(0).max(30).optional(),
    waiting_on: z.string().optional(),
    created: isoDate,
    done_date: isoDate.optional(),
    /** 休眠原因：status 为"休眠"时必填，一句话写清为什么先放着、什么时候再拿出来 */
    dormant_reason: z.string().min(1).optional(),
    /** 用到的资源 id（资源的"最近使用 / 用过几次"由这些引用推导，§11） */
    resources: z.array(slug).default([]),
  })
  .superRefine((t, ctx) => {
    if (t.status === '完成' && !t.done_date) {
      ctx.addIssue({ code: 'custom', path: ['done_date'], message: 'status 为"完成"时必须填 done_date' });
    }
    if (t.status !== '完成' && t.done_date) {
      ctx.addIssue({ code: 'custom', path: ['done_date'], message: '只有 status 为"完成"时才填 done_date' });
    }
    if (t.status === '休眠' && !t.dormant_reason) {
      ctx.addIssue({ code: 'custom', path: ['dormant_reason'], message: 'status 为"休眠"时必须写 dormant_reason（休眠原因）' });
    }
    if (t.status !== '休眠' && t.dormant_reason) {
      ctx.addIssue({ code: 'custom', path: ['dormant_reason'], message: '只有 status 为"休眠"时才写 dormant_reason' });
    }
  });

/* ---------- §8 客户 ---------- */

export const clientSchema = z.object({
  name: z.string().min(1),
  industry: z.string(),
  size: z.enum(CLIENT_SIZES).optional(),
  region: z.string().optional(),
  /** 只有"休眠""丢单"需要手写；不写就由项目推导（§18.3） */
  status: z.enum(CLIENT_MANUAL_STATUS).optional(),
  source: z.string().optional(),
  sales_owner: z.string().optional(),
  current_systems: z.array(z.string()).default([]),
  domains: z.array(z.enum(DOMAINS)).default([]),
  next_step: z.string().optional(),
  next_followup: isoDate.optional(),
  /** 一般不手写：自动取最近一条提到该客户的记录日期；只在记录之外有联系时补 */
  last_contact: isoDate.optional(),
  tags: z.array(z.string()).default([]),
  /** 本机资料文件夹，如 ~/Documents/Projects/acme-website */
  folder: localPath.optional(),
});

/* ---------- §9 项目 / §10 ROI ---------- */

export const roiSchema = z.object({
  baseline: z
    .object({
      volume_per_month: metric.optional(),
      minutes_per_unit: metric.optional(),
      people: metric.optional(),
      error_rate: metric.optional(),
      cycle_days: metric.optional(),
      hourly_cost: metric.optional(),
    })
    .default({}),
  target: z
    .object({
      minutes_per_unit: metric.optional(),
      error_rate: metric.optional(),
      cycle_days: metric.optional(),
      auto_rate: metric.optional(),
    })
    .default({}),
  cost: z
    .object({
      license_per_year: metric.optional(),
      implementation: metric.optional(),
      running_per_year: metric.optional(),
    })
    .default({}),
  test: z
    .object({
      accuracy: metric.optional(),
      minutes_per_unit: metric.optional(),
      samples: metric.optional(),
    })
    .default({}),
  post: z
    .object({
      minutes_per_unit: metric.optional(),
      volume_per_month: metric.optional(),
      error_rate: metric.optional(),
      cycle_days: metric.optional(),
      active_users: metric.optional(),
      calls_per_month: metric.optional(),
      adoption_rate: metric.optional(),
    })
    .default({}),
  other_annual_benefit: metric.optional(),
  quotes: z.array(z.object({ text: z.string(), who: z.string(), date: isoDate.optional() })).default([]),
});

/** 项目节点（§18.2）：对客户可见、有日期的关键事件。准备它的动作是任务，任务用 milestone 挂到节点下 */
export const nodeSchema = z.object({
  id: slug,
  title: z.string().min(1),
  date: isoDate,
  type: z.enum(NODE_TYPES).default('其他'),
  status: z.enum(NODE_STATUS).default('计划'),
  /** 外勤：这天要出门去客户或活动现场。当天提醒带充电线和扩展坞（enums.ts 的 ONSITE_PACK） */
  onsite: z.boolean().default(false),
  /** 完成后一句话结果 */
  result: z.string().optional(),
});

export const projectSchema = z.object({
  title: z.string().min(1),
  /** §19.1 client = 客户项目；internal = 内部项目（市场活动、产品 demo、内部工具、培训） */
  kind: z.enum(PROJECT_KINDS, { error: 'kind 应为 client（客户项目）或 internal（内部项目）' }),
  client: z.union([z.literal('internal'), slug]),
  /** 内部项目做什么用；客户项目不写 */
  purpose: z.enum(PROJECT_PURPOSES).optional(),
  industry: z.string().optional(),
  domains: z.array(z.enum(DOMAINS)).default([]),
  stage: z.enum(STAGES),
  status: z.enum(PROJECT_STATUS).default('进行中'),
  start: isoDate.optional(),
  due: isoDate.optional(),
  tags: z.array(z.string()).default([]),
  /** 资料文件夹（§19.4）：本机路径或网址，可空；有值就在项目页显示 */
  folder: z.union([localPath, z.string().regex(/^https?:\/\/\S+$/)], { error: '应为 ~/ 开头的本机路径或网址' }).optional(),
  /** 用到的资源 id（资源的"最近使用 / 用过几次"由这些引用推导，§11） */
  resources: z.array(slug).default([]),
  /** 参考文件：方案、演示、视频等 */
  files: z.array(fileRef).default([]),
  /** 是否 AI 项目。非 AI 项目（如普通系统实施）不收集 ROI、不出 ROI 相关提醒 */
  ai: z.boolean().default(true),
  milestones: z.array(nodeSchema).default([]),
  /** 阶段变化记录（可以往回走），每次改 stage 追加一条（§18.4） */
  stage_history: z.array(z.object({ date: isoDate, from: z.enum(STAGES), to: z.enum(STAGES), reason: z.string() })).default([]),
  roi: roiSchema.prefault({}),
}).superRefine((p, ctx) => {
  if (p.kind === 'client' && p.client === INTERNAL) ctx.addIssue({ code: 'custom', path: ['client'], message: '客户项目（kind: client）要填客户 id；内部项目写 kind: internal' });
  if (p.kind === 'internal' && p.client !== INTERNAL) ctx.addIssue({ code: 'custom', path: ['client'], message: '内部项目（kind: internal）的 client 写 internal' });
  if (p.kind === 'internal' && !p.purpose) ctx.addIssue({ code: 'custom', path: ['purpose'], message: `内部项目要写 purpose：${PROJECT_PURPOSES.join(' / ')}` });
  if (p.kind === 'client' && p.purpose) ctx.addIssue({ code: 'custom', path: ['purpose'], message: '只有内部项目写 purpose' });
  const ids = p.milestones.map((m) => m.id);
  ids.forEach((id, i) => {
    if (ids.indexOf(id) !== i) ctx.addIssue({ code: 'custom', path: ['milestones', i, 'id'], message: `节点 id 重复：${id}` });
  });
});

/* ---------- §11 资源 ---------- */

export const resourceSchema = z
  .object({
    title: z.string().min(1),
    /** 按用途的类别，每条只属于一类 */
    category: z.enum(RESOURCE_CATEGORIES),
    /** 至少一个标签：产品、业务、主题、可给客户、语言（见 CONVENTIONS.md） */
    tags: z.array(z.string().min(1)).min(1, '至少写一个标签'),
    /** 业务领域，和类别 / 项目同一套枚举；不属于业务领域的留空 */
    domains: z.array(z.enum(DOMAINS)).default([]),
    link: z.string().optional(),
    /** 本机文件或文件夹 */
    local: localPath.optional(),
    thumbnail: z.string().optional(),
    pinned: z.boolean().default(false),
    summary: z.string().max(150, 'summary 最多约 3 行（150 字）'),
    source_project: slug.optional(),
    /** 只用于 Q&A：适用场景 */
    scenario: z.string().optional(),
  })
  .superRefine((r, ctx) => {
    // 演示类只放能给客户看的；对内的放"学习"
    if (r.category === '演示' && !r.tags.includes(CLIENT_OK_TAG)) {
      ctx.addIssue({ code: 'custom', path: ['tags'], message: `"演示"只放可以给客户看的（带"${CLIENT_OK_TAG}"标签）；对内的放"学习"` });
    }
    if (r.scenario && !r.tags.includes(QA_TAG)) {
      ctx.addIssue({ code: 'custom', path: ['scenario'], message: `只有带"${QA_TAG}"标签的资源才填 scenario` });
    }
  });

/* ---------- §12 成长 ---------- */

export const milestoneSchema = z.object({
  title: z.string().min(1),
  horizon: z.enum(MILESTONE_HORIZONS),
  due: isoDate,
  status: z.enum(MILESTONE_STATUS).default('未开始'),
  skills: z.array(skill).default([]),
});

export const focusSchema = z.object({
  month: month,
  no: z.number().int().min(1).max(3),
  title: z.string().min(1),
  target: z.number().optional(),
  current: z.number().optional(),
  unit: z.string().optional(),
  status: z.enum(FOCUS_STATUS).default('进行中'),
  /** 这条重点的进度来自哪些项目 / 资源：它们改了，flags 命令会提醒回来核对进度 */
  projects: z.array(slug).default([]),
  resources: z.array(slug).default([]),
  /** 最后一次核对进度的日期；关联内容改了但进度不用动时，只改这一行 */
  checked: isoDate.optional(),
});

/** 证据引用：project:<id> / log:<id> / achievement:<id> / case:<id> / 网址 */
const evidenceRef = z.string().regex(/^((project|log|achievement|case):[a-z0-9/-]+|https?:\/\/\S+)$/, '证据应写 project:<id>、log:<id>、achievement:<id>、case:<id> 或网址');

export const skillSchema = z.object({
  month: month,
  scores: z.record(skill, z.object({ score: z.number().int().min(1).max(5), evidence: z.array(evidenceRef).default([]) })),
  note: z.string().optional(),
});

export const achievementSchema = z.object({
  title: z.string().min(1),
  date: isoDate,
  type: z.enum(ACHIEVEMENT_TYPES),
  project: slug.optional(),
  metric: z.string().optional(),
  summary: z.string().optional(),
  /** 链接、照片、客户原话、反馈；url 可空（如口头反馈） */
  evidence: z.array(z.object({ label: z.string(), url: href.optional() })).default([]),
  skills: z.array(skill).default([]),
});

export const caseSchema = z.object({
  title: z.string().min(1),
  project: slug,
  status: z.enum(CASE_STATUS).default('草稿'),
  date: isoDate,
});

export const reviewSchema = z.object({
  kind: z.enum(REVIEW_KINDS),
  period: period,
  date: isoDate,
});

/* ---------- 文档（上传到仓库的 Markdown 参考资料） ---------- */

export const docSchema = z.object({
  title: z.string().min(1),
  project: slug.optional(),
  client: slug.optional(),
  /** 原文件在本机的位置（导入时记下，方便回到原文件） */
  source: localPath.optional(),
  date: isoDate.optional(),
});

/* ---------- §13 记录 ---------- */

export const logSchema = z.object({
  type: z.enum(LOG_TYPES),
  /** 日记录：当天；周记录：那一周的周五 */
  date: isoDate,
  clients: z.array(slug).default([]),
  projects: z.array(slug).default([]),
  resources: z.array(slug).default([]),
  skills: z.array(skill).default([]),
  /** 本月重点编号 1–3 */
  focus: z.array(z.number().int().min(1).max(3)).default([]),
});

/* ---------- 类型 ---------- */

type WithId<T> = T & { id: string; body?: string };
export type Task = WithId<z.infer<typeof taskSchema>>;
export type Client = WithId<z.infer<typeof clientSchema>>;
/** updated：项目文件最后一次 git 提交的日期（新加坡），读内容时补上，不写在 frontmatter（§19.2） */
export type Project = WithId<z.infer<typeof projectSchema>> & { updated?: string };
export type Node = z.infer<typeof nodeSchema>;
export type Roi = z.infer<typeof roiSchema>;
export type Metric = z.infer<typeof metric>;
export type Resource = WithId<z.infer<typeof resourceSchema>>;
export type Milestone = WithId<z.infer<typeof milestoneSchema>>;
export type Focus = WithId<z.infer<typeof focusSchema>>;
export type Skill = WithId<z.infer<typeof skillSchema>>;
export type Achievement = WithId<z.infer<typeof achievementSchema>>;
export type Case = WithId<z.infer<typeof caseSchema>>;
export type Review = WithId<z.infer<typeof reviewSchema>>;
export type Log = WithId<z.infer<typeof logSchema>>;
export type Doc = WithId<z.infer<typeof docSchema>>;
export type FileRef = z.infer<typeof fileRef>;

export interface Dataset {
  tasks: Task[];
  clients: Client[];
  projects: Project[];
  resources: Resource[];
  milestones: Milestone[];
  focus: Focus[];
  skills: Skill[];
  achievements: Achievement[];
  cases: Case[];
  reviews: Review[];
  logs: Log[];
  docs: Doc[];
}
