// npm run flags -- --date YYYY-MM-DD [--out data/flags.json]
// 不构建网站，直接读 content/，用 src/lib/rules.ts 的同一套规则算出当天的提醒：
// 写 data/flags.json，并把一份简短的 Markdown 摘要打到 stdout（定时任务提问时用）。
// 内容不符合 schema 或引用不存在时把错误打到 stderr，退出码 1，不写文件。
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { loadContent } from '../src/lib/content-fs.ts';
import { clientOfTask, derive, isOpen, TODO_KINDS, type Flag, type TaskView } from '../src/lib/rules.ts';
import { addWorkingDays, todayIn, weekday } from '../src/lib/dates.ts';
import { holidayYearCovered, publicHoliday } from '../src/lib/holidays.ts';
import { focusLinkReminders, focusProgress, type ChangedAt } from '../src/lib/linkage.ts';

const { values } = parseArgs({
  options: {
    date: { type: 'string' },
    out: { type: 'string', default: 'data/flags.json' },
  },
});

const today = values.date ?? process.env.WORKBENCH_TODAY ?? todayIn();
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error(`--date 应为 YYYY-MM-DD，收到：${today}`);
  process.exit(2);
}

const { ds, errors, files } = loadContent();
if (errors.length) {
  console.error(`内容校验失败（${errors.length} 处）：\n${errors.map((e) => `- ${e}`).join('\n')}`);
  process.exit(1);
}

const d = derive(ds, today);
// "明天"= 下一个工作日；周五跑时包含周末和下周一
const nextWorkday = addWorkingDays(today, 1);
const isFriday = weekday(today) === 5;
// 公共假日（含补假）：定时任务据此跳过当天的下班提问
const holiday = publicHoliday(today);
const isHoliday = !!holiday && weekday(today) >= 1 && weekday(today) <= 5;

const task = (v: TaskView) => ({
  id: v.task.id,
  title: v.task.title,
  status: v.task.status,
  effective: v.effective,
  due: v.task.due,
  type: v.task.type,
  project: v.task.project,
  milestone: v.task.milestone,
  client: clientOfTask(v.task, ds.projects),
  waiting_on: v.task.waiting_on,
  ...(v.overdue ? { days_overdue: v.daysOverdue } : {}),
});
const open = d.tasks.filter(isOpen);
const byKind = (...kinds: Flag['kind'][]) => d.flags.filter((f) => kinds.includes(f.kind));

/* 联动提醒要知道每个文件什么时候改过，用 git 查。没有 git 或只拉了最近一条提交（GitHub Actions 默认）时跳过。 */
function gitChangedAt(): ChangedAt | null {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    if (git('rev-parse', '--is-shallow-repository') !== 'false') return null;
    // 没提交的改动（含新文件）：每行 "XY 路径"
    const dirty = new Set(git('status', '--porcelain', '--untracked-files=all', '--', 'content').split('\n').filter(Boolean).map((l) => l.slice(3).trim()));
    const cache = new Map<string, number | undefined>();
    return (path) => {
      if (dirty.has(path)) return 'dirty';
      if (!cache.has(path)) cache.set(path, Number(git('log', '-1', '--format=%ct', '--', path)) || undefined);
      return cache.get(path);
    };
  } catch {
    return null;
  }
}
const changedAt = gitChangedAt();
const linkReminders = changedAt ? focusLinkReminders(ds.focus, today.slice(0, 7), changedAt) : [];
/** 提交时间（秒）→ 新加坡日期 M/D */
const sgDay = (ts: number) => {
  const iso = new Date((ts + 8 * 3600) * 1000).toISOString();
  return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
};

const followupsNext = ds.clients
  .filter((c) => c.next_followup && c.next_followup > today && c.next_followup <= nextWorkday)
  .map((c) => ({ id: c.id, name: c.name, next_followup: c.next_followup, next_step: c.next_step }));

const report = {
  date: today,
  next_workday: nextWorkday,
  /** 今天是周一到周五的新加坡公共假日（含补假）：跳过下班提问 */
  is_holiday: isHoliday,
  holiday_name: holiday?.zh ?? null,
  holiday_name_en: holiday?.en ?? null,
  /** 公共假日名单是否覆盖今天所在年份；false 时只按周一到周五算工作日 */
  holiday_list_covered: holidayYearCovered(today),
  week: { start: d.weekStart, end: d.weekEnd },
  generated_at: new Date().toISOString(),
  content_files: files,
  counts: {
    in_progress: d.inProgress.length,
    auto_started: d.inProgress.filter((v) => v.auto).length,
    checking: d.checking.length,
    overdue: open.filter((v) => v.overdue).length,
    waiting: open.filter((v) => v.waiting).length,
    pool_undated: d.poolUndated.length,
    todo: d.todoCount,
    flags: d.flags.length,
  },
  /** 工作日下班提问用（spec §15.3） */
  daily: {
    due_today: open.filter((v) => v.task.due === today).map(task),
    due_next_workday: open.filter((v) => v.task.due && v.task.due > today && v.task.due <= nextWorkday).map(task),
    followups_next_workday: followupsNext,
    /** 节点临近（demo 提前 5 个工作日，其他 3 个） */
    milestones_due: byKind('milestone-due'),
    /** 今天有外勤节点（onsite: true）：出门前带的东西 */
    onsite_today: byKind('onsite-today'),
    /** 节点日期已过仍是"计划"：追问结果（§18.4） */
    milestone_results: byKind('milestone-result'),
    /** 进行中项目 14 天没有更新：💤 状态检查（§18.5） */
    project_check: byKind('project-stale-14'),
    auto_started: d.inProgress.filter((v) => v.auto).map(task),
    waiting: open.filter((v) => v.waiting).map(task),
    overdue: open.filter((v) => v.overdue).map(task),
  },
  /** 周五建议清单用（spec §15.3） */
  weekly: {
    undated_pool: d.poolUndated.map(task),
    /** 进行中项目 30 天没有更新：改为暂停 / 完成，还是继续？ */
    project_review: byKind('project-stale-30'),
    /** 客户下没有进行中项目：新建项目、改为休眠，还是丢单？ */
    clients_without_project: byKind('client-no-project'),
    todo: d.flags.filter((f) => TODO_KINDS.includes(f.kind)),
  },
  /** 本月重点：进度、本月推进天数、进度来自哪些项目 / 资源 */
  focus: d.monthFocus.map((f) => ({ id: f.id, no: f.no, title: f.title, status: f.status, target: f.target, current: f.current, unit: f.unit, logged_days: f.loggedDays, projects: f.projects, resources: f.resources, checked: f.checked })),
  /** 联动提醒：重点关联的项目 / 资源在重点文件之后改过，要回来核对进度。null = 这次没法用 git 查 */
  link_reminders: changedAt ? linkReminders : null,
  flags: d.flags,
};

mkdirSync(dirname(values.out!), { recursive: true });
writeFileSync(values.out!, `${JSON.stringify(report, null, 2)}\n`);

/* ---------- Markdown 摘要 ---------- */
const lines: string[] = [];
const ctx = (t: ReturnType<typeof task>) => {
  const bits = [t.due && `due ${t.due}`, t.waiting_on && `等${t.waiting_on}`, t.days_overdue && `逾期 ${t.days_overdue} 天`].filter(Boolean);
  return bits.length ? `（${bits.join('，')}）` : '';
};
const section = (title: string, items: string[]) => {
  if (!items.length) return;
  lines.push(`**${title}**`, ...items.map((s) => `- ${s}`), '');
};

lines.push(`## 提醒 ${today}${isFriday ? '（周五）' : ''}`, '');
if (holiday) lines.push(isHoliday ? `今天是公共假日（${holiday.zh}，${holiday.en}），不用做下班提问。` : `今天是${holiday.zh}（${holiday.en}，周末）。`, '');
if (!report.holiday_list_covered) lines.push(`⚠️ src/lib/holidays.ts 没有 ${today.slice(0, 4)} 年的公共假日名单，工作日只按周一到周五算。`, '');
lines.push(
  `进行中 ${report.counts.in_progress}（自动提前 ${report.counts.auto_started}）· 等待检查 ${report.counts.checking} · 逾期 ${report.counts.overdue} · 无 due 池中 ${report.counts.pool_undated} · 待补 ${report.counts.todo}`,
  '',
);
section('逾期', report.daily.overdue.map((t) => `${t.title}${ctx(t)}`));
section('今天到期', report.daily.due_today.map((t) => `${t.title}${ctx(t)}`));
section(`下个工作日（${nextWorkday}）到期`, [
  ...report.daily.due_next_workday.map((t) => `${t.title}${ctx(t)}`),
  ...followupsNext.map((c) => `回访 ${c.name}（${c.next_followup}）${c.next_step ? `：${c.next_step}` : ''}`),
]);
section('自动进入进行中', report.daily.auto_started.map((t) => `${t.title}${ctx(t)}`));
section('等别人', report.daily.waiting.map((t) => `${t.title}${ctx(t)}`));
section(
  '本周回访',
  byKind('client-followup').map((f) => `${f.title}：${f.detail ?? ''}${f.date ? `（${f.date}）` : ''}`),
);
section('节点结果待追问', report.daily.milestone_results.map((f) => `${f.title}（${f.date}）：结果是什么？完成 / 改期？`));
section('🎒 今天外勤（出门前提醒）', report.daily.onsite_today.map((f) => `${f.title}：带${f.params?.pack ?? ''}`));
section('节点临近', report.daily.milestones_due.map((f) => `${f.title}（${f.date}）`));
section('💤 项目状态检查（14 天没有更新）', report.daily.project_check.map((f) => `${f.title}：还在推进吗？`));
const KIND_ZH = { projects: '项目', resources: '资源' } as const;
section(
  `本月重点（${Number(today.slice(5, 7))} 月）`,
  d.monthFocus.map((f) => {
    const links = [f.resources.length && `资源 ${f.resources.join('、')}`, f.projects.length && `项目 ${f.projects.join('、')}`].filter(Boolean).join('；');
    return `${f.no}. ${f.status} ${focusProgress(f)} · 本月推进 ${f.loggedDays} 天${links ? ` · 进度来自：${links}` : ''}：${f.title}`;
  }),
);
section(
  '🔗 联动提醒（commit 前处理：核对重点的 current / status，当天日记录的 focus 加上编号；进度不用动就把重点文件的 checked 改成今天）',
  linkReminders.map((r) => {
    const what = r.changed.map((c) => `${KIND_ZH[c.kind]} ${c.id}（${c.at === 'dirty' ? '这次改了' : `${sgDay(c.at)} 改过`}）`).join('、');
    return `本月重点 ${r.no}（现在 ${r.progress}）：${what}，重点文件 growth/focus/${r.focus}.md 还没跟着更新`;
  }),
);
if (d.inProgress.length > 5) lines.push(`进行中 ${d.inProgress.length} 项，超过 5 个。`, '');
if (isFriday) {
  section('周五：没有 due 的池中任务（做 / 定日期 / 删）', report.weekly.undated_pool.map((t) => t.title));
  section('周五：30 天没有更新的项目（暂停 / 完成 / 继续？）', report.weekly.project_review.map((f) => `${f.title}：${f.detail}`));
  section('周五：没有进行中项目的客户（新建项目 / 休眠 / 丢单？）', report.weekly.clients_without_project.map((f) => f.title));
  section('周五：待补', report.weekly.todo.map((f) => `${f.title}：${f.detail}`));
}
lines.push(`已写入 ${values.out}（${d.flags.length} 条提醒，${files} 个内容文件）`);
console.log(lines.join('\n'));
