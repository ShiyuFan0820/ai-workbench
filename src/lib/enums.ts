// 所有枚举和常量（依据 spec.md v1.1）。不依赖 zod，浏览器端的规则计算也用它。
// 改这里的任何取值，都要同步改 CONVENTIONS.md。

// §7 任务
/** 池中 Pool → 进行中 Ongoing → 等待检查 Checking（等别人回应、等测试或检查结果）→ 完成 Done；
 *  休眠 Dormant：还要不要做、什么时候做都没定，先放着，必须写 dormant_reason。休眠的不算没完成，首页和周五都不列 */
export const TASK_STATUS = ['池中', '进行中', '等待检查', '完成', '休眠'] as const;
export const TASK_TYPES = ['普通', '演示准备', '客户回访'] as const;
/** 默认提前进入"进行中"的工作日数（§7） */
export const DEFAULT_LEAD_DAYS: Record<(typeof TASK_TYPES)[number], number> = {
  普通: 3,
  演示准备: 5,
  客户回访: 1,
};
/** 进行中超过这个数，首页提示（§6）；"等待检查"不算在内 */
export const WIP_LIMIT = 5;
/** 首页「今天」一天最多摆几件（2026-12-14 定：5 件） */
export const TODAY_LIMIT = 5;
/** 等别人的事挂了多少天算「该催了」 */
export const NUDGE_DAYS = 14;
/** 客户最近多少天有联系、或往后多少天内有日期，算「这两周在动」 */
export const CLIENT_ACTIVE_DAYS = 14;
/** 客户超过这么多天没消息，页面上归到「休眠」 */
export const CLIENT_DORMANT_DAYS = 30;

// §8 客户
/** 客户状态只有这两个手写；其余由项目推导（spec §18.3） */
export const CLIENT_MANUAL_STATUS = ['休眠', '丢单'] as const;
/** 推导出来的客户状态：没有项目 = 线索；只有暂停 / 完成的项目 = 休眠候选；有进行中项目 = 最靠后的阶段（见 STAGES） */
export const CLIENT_DERIVED_STATUS = ['线索', '休眠候选'] as const;
export const CLIENT_SIZES = ['小型', '中型', '大型'] as const;

/** 业务领域（按你自己的口径改，需要时在这里和 CONVENTIONS.md 一起改） */
export const DOMAINS = ['财务', '人力', '供应链', '采购', '制造', '营销', '研发', '项目', '资产', '协同'] as const;

// §9 项目
/** 项目阶段：需求 → 方案 → 构建 → Demo → 试用 → 实施 → 上线 → 追踪。
 *  试用 / 实施 只按他说的改：试用阶段的工作都算试用；实施阶段的工作都算测试，他明说正式交付上线才改「上线」。 */
export const STAGES = ['需求', '方案', '构建', 'Demo', '试用', '实施', '上线', '追踪'] as const;
export const PROJECT_STATUS = ['进行中', '暂停', '完成'] as const;
/** §19.1 项目类型：客户项目 / 内部项目 */
export const PROJECT_KINDS = ['client', 'internal'] as const;
/** §19.1 内部项目做什么用 */
export const PROJECT_PURPOSES = ['市场活动', '产品 demo', '内部工具', '培训', '其他'] as const;
/** §19.2 项目列表"近期有节点"看未来几个工作日 */
export const PROJECT_SOON_WORKDAYS = 10;

// §18 联动
/** 任务的 project 除了项目 id，还可以是这两个特殊值：内部事务（没有具体项目）、个人 / 行政事务 */
export const INTERNAL = 'internal';
export const PERSONAL = 'personal';
/** 项目节点：对客户可见、有日期的关键事件（§18.2） */
export const NODE_TYPES = ['需求会', 'demo', '报价', '签约', '上线', '复盘', '其他'] as const;
export const NODE_STATUS = ['计划', '完成', '取消', '改期'] as const;
/** 节点临近时提前几个工作日提醒：demo 5，其他 3 */
export const NODE_LEAD_DAYS = { demo: 5, other: 3 } as const;
/** 外勤（节点 onsite: true）当天提醒带的东西。 说要加减，只改这一行 */
export const ONSITE_PACK = ['充电线', '扩展坞'] as const;
export const ONSITE_PACK_EN = ['charging cable', 'docking station'] as const;
/** 进行中项目多少天没有更新：14 天每日提醒"状态检查"，30 天列入周五 Weekly Review（§18.5） */
export const PROJECT_STALE_DAYS = 14;
export const PROJECT_REVIEW_DAYS = 30;
// §10
export const SOURCES = ['客户提供', '实测', '估算'] as const;

// §11 资源：按用途分 7 类，每条资源只属于一类；横向筛选全靠标签
export const RESOURCE_CATEGORIES = ['演示', '话术与口径', '实施与开发', '方法与模板', '学习'] as const;
/** 带这个标签的资源是一条客户问答：标题是问题，正文是答案（答案为空或写了"待补"会提醒） */
export const QA_TAG = 'Q&A';
/** 没有这个标签的资源只给自己 / 内部用 */
export const CLIENT_OK_TAG = '可给客户';
/** 资源标签分组（筛选用）：产品单选、常用开关、其余归"主题"；"中文"不单独筛 */
export const PRODUCT_TAGS: string[] = []; // 你自己常用的产品 / 主题标签，会出现在资源页的快捷筛选里
export const QUICK_TAGS = [CLIENT_OK_TAG, QA_TAG, '英文'];
export const UNFILTERED_TAGS = ['中文'];

// §12 成长
export const SKILLS = [
  'Problem framing',
  'Agent/skill design',
  'Data governance',
  'Integration & APIs',
  'Solution architecture',
  'Client communication',
  'Delivery ownership',
  'Writing & teaching',
] as const;
export const MILESTONE_HORIZONS = ['6 个月', '12 个月', '24 个月'] as const;
export const MILESTONE_STATUS = ['未开始', '进行中', '已完成', '延后'] as const;
export const FOCUS_STATUS = ['进行中', '已完成', '放弃'] as const;
export const ACHIEVEMENT_TYPES = ['活动', '分享', '交付'] as const;
export const CASE_STATUS = ['草稿', '可对外'] as const;
export const REVIEW_KINDS = ['月度 REVIEW', '季度 GAP ANALYSIS'] as const;

// §13 记录
export const LOG_TYPES = ['日', '周'] as const;
