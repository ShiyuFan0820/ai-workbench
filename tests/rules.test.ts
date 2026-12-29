import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clientOfTask,
  isOpen,
  clientRows,
  clientStatusOf,
  dateInTitle,
  derive,
  leadDaysOf,
  nextNode,
  nudges,
  ownerOfTask,
  projectLastActivity,
  projectRows,
  resourceUsage,
  staleLooking,
  taskLane,
  todayPicks,
  viewTask,
  weeklyDone,
} from '../src/lib/rules.ts';
import { computeRoi } from '../src/lib/roi.ts';
import { achievement, client, dataset, log, m, project, resource, task } from './helpers.ts';

const MON = '2026-10-26';
const kinds = (d: ReturnType<typeof derive>) => d.flags.map((f) => f.kind);

/* ---------- 任务：lead_days、自动进入进行中、逾期 ---------- */

test('lead_days 默认值按类型：普通 3、演示准备 5、客户回访 1；填了就用填的', () => {
  assert.equal(leadDaysOf({ type: '普通' }), 3);
  assert.equal(leadDaysOf({ type: '演示准备' }), 5);
  assert.equal(leadDaysOf({ type: '客户回访' }), 1);
  assert.equal(leadDaysOf({ type: '演示准备', lead_days: 0 }), 0);
});

test('池中任务在 due 前 lead_days 个工作日自动进入进行中（只是显示，不改文件）', () => {
  const t = task('a', { title: 'A', due: '2026-10-29' }); // 周四，普通 3 天 → 周一开始
  assert.equal(viewTask(t, '2026-10-23').effective, '池中');
  const v = viewTask(t, MON);
  assert.equal(v.start, MON);
  assert.equal(v.effective, '进行中');
  assert.equal(v.auto, true);
  assert.equal(t.status, '池中');
});

test('lead_days 跨周末：下周二到期的演示准备（5 个工作日），本周二进入进行中', () => {
  const t = task('a', { title: 'A', type: '演示准备', due: '2026-11-03' });
  assert.equal(viewTask(t, MON).start, '2026-10-27');
  assert.equal(viewTask(t, MON).effective, '池中');
  assert.equal(viewTask(t, '2026-10-27').effective, '进行中');
});

test('周末不算工作日：周一到期的普通任务，上周三进入', () => {
  const t = task('a', { title: 'A', due: '2026-11-02' });
  assert.equal(viewTask(t, '2026-10-28').effective, '进行中');
  assert.equal(viewTask(t, '2026-10-27').effective, '池中');
});

test('等待检查和完成的任务不会被自动提前', () => {
  assert.equal(viewTask(task('a', { title: 'A', status: '等待检查', due: MON }), MON).effective, '等待检查');
  assert.equal(viewTask(task('a', { title: 'A', status: '完成', due: '2026-10-01', done_date: '2026-10-01' }), MON).effective, '完成');
});

test('过了 due 就逾期，到期当天不算逾期，完成的不算', () => {
  const v = viewTask(task('a', { title: 'A', status: '进行中', due: '2026-10-23' }), MON);
  assert.equal(v.overdue, true);
  assert.equal(v.daysOverdue, 3);
  const today = viewTask(task('b', { title: 'B', status: '进行中', due: MON }), MON);
  assert.equal(today.overdue, false);
  assert.equal(today.dueToday, true);
  assert.equal(viewTask(task('c', { title: 'C', status: '完成', due: '2026-10-01', done_date: '2026-10-01' }), MON).overdue, false);
});

test('任务提醒：逾期、等别人、进行中超过 5 个、没有 due 的池中任务', () => {
  const ds = dataset({
    tasks: [
      task('late', { title: '逾期', status: '进行中', due: '2026-10-20' }),
      task('wait', { title: '等人', status: '等待检查', waiting_on: '客户' }),
      ...Array.from({ length: 5 }, (_, i) => task(`w${i}`, { title: `进行 ${i}`, status: '进行中' })),
      task('undated', { title: '没日期' }),
    ],
  });
  const d = derive(ds, MON);
  assert.equal(d.inProgress.length, 6);
  assert.equal(d.checking.length, 1);
  assert.ok(kinds(d).includes('task-overdue'));
  assert.ok(kinds(d).includes('task-waiting'));
  assert.ok(kinds(d).includes('wip-over'));
  const review = d.flags.find((f) => f.kind === 'weekly-review')!;
  assert.equal(review.level, 'gray');
  assert.equal(derive(ds, '2026-10-30').flags.find((f) => f.kind === 'weekly-review')!.level, 'orange'); // 周五升为橙色
});

test('"等待检查"不计入进行中上限', () => {
  const ds = dataset({ tasks: Array.from({ length: 6 }, (_, i) => task(`c${i}`, { title: `等 ${i}`, status: '等待检查' })) });
  assert.ok(!kinds(derive(ds, MON)).includes('wip-over'));
});

/* ---------- 客户：回访 ---------- */

const base = { industry: '制造' };

test('客户回访：本周日之前到期提醒，逾期标红，下周的不提醒；休眠 / 丢单的客户不提醒', () => {
  const ds = dataset({
    clients: [
      client('soon', { ...base, name: '本周', next_followup: '2026-11-01' }),
      client('late', { ...base, name: '逾期', next_followup: '2026-10-22' }),
      client('later', { ...base, name: '下周', next_followup: '2026-11-02' }),
      client('lost', { ...base, name: '丢单', status: '丢单', next_followup: '2026-10-27' }),
    ],
  });
  const f = derive(ds, MON).flags.filter((x) => x.kind === 'client-followup');
  assert.deepEqual(f.map((x) => [x.title, x.level]), [['逾期', 'red'], ['本周', 'orange']]);
});

test('最近联系取记录里提到客户的最新日期；文件里写的更新时用文件里的', () => {
  const ds = dataset({
    clients: [client('a', { ...base, name: 'A' }), client('b', { ...base, name: 'B', last_contact: '2026-10-20' })],
    logs: [
      log('daily/x', { type: '日', date: '2026-09-27', clients: ['a', 'b'] }),
      log('daily/y', { type: '日', date: '2026-09-26', clients: ['a'] }),
    ],
  });
  const d = derive(ds, MON);
  assert.equal(d.clientLastContact.a, '2026-09-27');
  assert.equal(d.clientLastContact.b, '2026-10-20');
});

/* ---------- §18 客户 / 项目 / 节点 / 任务联动 ---------- */

const node = (id: string, date: string, x: Record<string, unknown> = {}) => ({ id, title: id, date, ...x });

test('§18.1 只填 project 的任务能找到客户（客户页列出它）；内部 / 个人事务没有客户', () => {
  const projects = [project('p1', { title: 'P1', client: 'acme', stage: 'Demo' }), project('in', { title: 'IN', client: 'internal', stage: '构建' })];
  assert.equal(clientOfTask({ project: 'p1' }, projects), 'acme');
  assert.equal(clientOfTask({ project: 'in' }, projects), undefined);
  assert.equal(clientOfTask({ project: 'internal' }, projects), undefined);
  assert.equal(clientOfTask({ project: 'personal' }, projects), undefined);
  // 客户页的"相关任务"= 挂在这个客户各项目下的未完成任务
  const ds = dataset({
    clients: [client('acme', { ...base, name: 'Acme' })],
    projects,
    tasks: [task('t1', { title: '准备', project: 'p1' }), task('t2', { title: '别的', project: 'in' })],
  });
  const d = derive(ds, MON);
  const ofAcme = d.tasks.filter((v) => clientOfTask(v.task, ds.projects) === 'acme').map((v) => v.task.id);
  assert.deepEqual(ofAcme, ['t1']);
});

test('§18.3 客户的"下一个节点"取所有进行中项目里最近的未来节点', () => {
  const ds = dataset({
    clients: [client('acme', { ...base, name: 'Acme' })],
    projects: [
      project('a', { title: 'A', client: 'acme', stage: 'Demo', milestones: [node('demo', '2026-11-05', { type: 'demo' }), node('old', '2026-10-20', { status: '完成' })] }),
      project('b', { title: 'B', client: 'acme', stage: '方案', milestones: [node('quote', '2026-10-30', { type: '报价' }), node('past', '2026-10-23')] }),
      project('c', { title: 'C', client: 'acme', stage: '需求', status: '暂停', milestones: [node('soon', '2026-10-27')] }),
    ],
  });
  const next = derive(ds, MON).clientNext.acme!;
  assert.equal(next.project.id, 'b');
  assert.equal(next.node.id, 'quote');
  assert.equal(nextNode(ds.projects[0], MON)!.id, 'demo');
});

test('§18.3 客户状态由项目推导：最靠后的阶段 → 只有暂停 / 完成 = 休眠候选 → 没有项目 = 线索；手写丢单优先', () => {
  const p = (id: string, client: string, stage: string, status = '进行中') => project(id, { title: id, client, stage, status });
  const projects = [p('a1', 'a', '方案'), p('a2', 'a', 'Demo'), p('a3', 'a', '上线', '完成'), p('b1', 'b', '追踪', '暂停'), p('d1', 'd', 'Demo')];
  assert.equal(clientStatusOf({ id: 'a' }, projects), 'Demo');
  assert.equal(clientStatusOf({ id: 'b' }, projects), '休眠候选');
  assert.equal(clientStatusOf({ id: 'c' }, projects), '线索');
  assert.equal(clientStatusOf({ id: 'd', status: '丢单' }, projects), '丢单');
});

test('§18.4 阶段往回走（Demo → 方案）时客户状态跟着回到方案', () => {
  const moved = project('a', {
    title: 'A',
    client: 'acme',
    stage: '方案',
    stage_history: [
      { date: '2026-10-01', from: '方案', to: 'Demo', reason: '做演示' },
      { date: '2026-10-20', from: 'Demo', to: '方案', reason: '客户要求调整方案' },
    ],
  });
  assert.equal(clientStatusOf({ id: 'acme' }, [moved]), '方案');
  assert.equal(projectLastActivity(moved, [], [], MON), '2026-10-20');
});

test('§18.2 节点临近按类型提前提醒：demo 提前 5 个工作日，其他 3 个（跳过周末）', () => {
  const ds = dataset({
    projects: [
      project('p', {
        title: 'P',
        client: 'internal',
        stage: 'Demo',
        start: '2026-10-20',
        milestones: [
          node('demo', '2026-11-02', { type: 'demo' }), // 下周一：往前 5 个工作日 = 本周一
          node('quote', '2026-10-30', { type: '报价' }), // 本周五：往前 3 个工作日 = 本周二
          node('signed', '2026-10-29', { status: '完成' }),
        ],
      }),
    ],
  });
  const due = (day: string) => derive(ds, day).flags.filter((f) => f.kind === 'milestone-due').map((f) => f.title);
  assert.deepEqual(due(MON), ['P · demo']);
  assert.deepEqual(due('2026-10-27'), ['P · quote', 'P · demo']);
  assert.deepEqual(due('2026-10-24'), []); // 周六：demo 还没到提醒的时候
});

test('外勤节点（onsite: true）只在当天提醒带充电线和扩展坞；不是外勤、已完成的不提醒', () => {
  const ds = dataset({
    projects: [
      project('p', {
        title: 'P',
        client: 'internal',
        stage: 'Demo',
        start: '2026-10-20',
        milestones: [
          node('visit', '2026-10-28', { onsite: true }),
          node('call', '2026-10-28'),
          node('done', '2026-10-28', { onsite: true, status: '完成' }),
        ],
      }),
    ],
  });
  const onsite = (day: string) => derive(ds, day).flags.filter((f) => f.kind === 'onsite-today').map((f) => `${f.title}｜${f.detail}`);
  assert.deepEqual(onsite('2026-10-28'), ['P · visit｜🎒 今天外勤：带充电线、扩展坞']);
  assert.deepEqual(onsite('2026-10-27'), []);
  assert.deepEqual(onsite('2026-10-29'), []);
});

test('§18.4 节点过了日期仍是"计划" → 追问结果；完成 / 改期的不追问', () => {
  const ds = dataset({
    projects: [
      project('p', {
        title: 'P',
        client: 'internal',
        stage: 'Demo',
        start: '2026-10-20',
        milestones: [node('a', '2026-10-23'), node('b', '2026-10-22', { status: '完成', result: '客户满意' }), node('c', '2026-10-21', { status: '改期' })],
      }),
    ],
  });
  const f = derive(ds, MON).flags.filter((x) => x.kind === 'milestone-result');
  assert.deepEqual(f.map((x) => [x.title, x.params?.n]), [['P · a', 3]]);
});

test('已上线的项目不再问「还在推进吗」，项目列表也不归到停滞（2026-12-28）', () => {
  const p = (id: string, stage: string) => project(id, { title: id, client: 'internal', stage, start: '2026-09-01', milestones: [node('n', '2026-12-01')] });
  const ds = dataset({ projects: [p('live', '上线'), p('track', '追踪'), p('demo', 'Demo')] });
  const d = derive(ds, MON);
  assert.deepEqual(d.flags.filter((f) => f.kind.startsWith('project-stale')).map((f) => f.title), ['demo']);
  assert.deepEqual(d.projectRows.filter((r) => r.group === 'stale').map((r) => r.project.id), ['demo']);
});

test('§18.5 项目停滞：14 天每日状态检查，30 天进周五 Review（按自然日算，周末也算）', () => {
  const p = (id: string, start: string) => project(id, { title: id, client: 'internal', stage: '构建', start, milestones: [node('n', '2026-12-01')] });
  const ds = dataset({
    projects: [p('fresh', '2026-10-13'), p('d14', '2026-10-12'), p('d30', '2026-09-26'), project('paused', { title: 'paused', client: 'internal', stage: '构建', status: '暂停', start: '2026-01-01' })],
    tasks: [task('done', { title: 'x', project: 'fresh', status: '完成', done_date: '2026-10-12' })],
  });
  const d = derive(ds, MON);
  const stale = d.flags.filter((f) => f.kind.startsWith('project-stale')).map((f) => [f.title, f.kind, f.params?.n]);
  assert.deepEqual(stale, [['d30', 'project-stale-30', 30], ['d14', 'project-stale-14', 14]]);
  // 2026-10-12 是周日：从周日算起 14 天到周日 10-26 也算满 14 天
  assert.equal(derive(ds, '2026-10-25').flags.filter((f) => f.ref?.id === 'd14' && f.kind === 'project-stale-14').length, 0);
});

test('§18.5 什么算"更新"：提到项目的记录、项目下完成的任务、已发生的节点变化', () => {
  const p = project('p', { title: 'P', client: 'internal', stage: '构建', start: '2026-09-01', milestones: [node('m', '2026-10-15', { status: '完成' })] });
  assert.equal(projectLastActivity(p, [], [], MON), '2026-10-15');
  const logs = [log('daily/a', { type: '日', date: '2026-10-21', projects: ['p'] })];
  assert.equal(projectLastActivity(p, [], logs, MON), '2026-10-21');
  const tasks = [task('t', { title: 't', project: 'p', status: '完成', done_date: '2026-10-24' })];
  assert.equal(projectLastActivity(p, tasks, logs, MON), '2026-10-24');
});

test('§18.5 进行中项目没有未来节点不再提醒（节点不是必须的）；客户没有进行中项目 → 周五问一次', () => {
  const ds = dataset({
    clients: [client('acme', { ...base, name: 'Acme' }), client('idle', { ...base, name: 'Idle' }), client('gone', { ...base, name: 'Gone', status: '丢单' })],
    projects: [
      project('a', { title: 'A', client: 'acme', stage: 'Demo', start: '2026-10-20', milestones: [node('old', '2026-10-01', { status: '完成' })] }),
      project('b', { title: 'B', client: 'idle', stage: 'Demo', status: '暂停' }),
    ],
  });
  const d = derive(ds, MON);
  assert.ok(!d.flags.some((f) => (f.kind as string) === 'project-no-next'));
  const noProject = d.flags.filter((f) => f.kind === 'client-no-project');
  assert.deepEqual(noProject.map((f) => [f.title, f.level]), [['Idle', 'gray']]);
  assert.equal(derive(ds, '2026-10-30').flags.find((f) => f.kind === 'client-no-project')!.level, 'orange'); // 周五升为橙色
  assert.ok(!d.flags.some((f) => f.kind.startsWith('client-stale')));
});

/* ---------- 项目：baseline、ROI、case study ---------- */

test('缺 baseline 从"试用"阶段开始提醒；非 AI 项目和已完成的不提醒', () => {
  const p = (id: string, x: Record<string, unknown>) => project(id, { title: id, client: 'internal', ...x });
  const ds = dataset({
    projects: [p('demo', { stage: 'Demo' }), p('pilot', { stage: '试用' }), p('noai', { stage: '试用', ai: false }), p('done', { stage: '追踪', status: '完成' })],
  });
  const ids = derive(ds, MON).flags.filter((f) => f.kind === 'baseline-missing').map((f) => f.ref!.id);
  assert.deepEqual(ids, ['pilot']);
});

test('上线后指标为空 → ROI 待补；数据齐全且有来源 → case study 候选', () => {
  const full = {
    baseline: { volume_per_month: m(1000), minutes_per_unit: m(10), people: m(3), error_rate: m(0.05), hourly_cost: m(30) },
    cost: { license_per_year: m(12000, '估算'), implementation: m(8000, '估算') },
    post: { minutes_per_unit: m(2, '实测') },
  };
  const ds = dataset({
    projects: [
      project('live-empty', { title: '空', client: 'internal', stage: '上线' }),
      project('live-full', { title: '全', client: 'internal', stage: '追踪', roi: full }),
    ],
  });
  const d = derive(ds, MON);
  assert.deepEqual(d.flags.filter((f) => f.kind === 'roi-missing').map((f) => f.ref!.id), ['live-empty']);
  assert.deepEqual(d.caseStudies, ['live-full']);
});

/* ---------- 缺数据显示"待补" ---------- */

test('ROI 缺数据时不算出 0，而是列出缺什么', () => {
  const r = computeRoi(project('p', { title: 'P', client: 'internal', stage: '需求' }).roi);
  assert.equal(r.roi, undefined);
  assert.equal(r.annualBenefit, undefined);
  assert.ok(r.missing.includes('每月业务量'));
  assert.ok(r.missing.includes('每小时人力成本'));
});

test('ROI 计算：年化收益、ROI、回本周期', () => {
  const r = computeRoi(
    project('p', {
      title: 'P',
      client: 'internal',
      stage: '追踪',
      roi: {
        baseline: { volume_per_month: m(600), minutes_per_unit: m(10), hourly_cost: m(30) },
        cost: { license_per_year: m(12000), implementation: m(6000) },
        post: { minutes_per_unit: m(4, '实测') },
      },
    }).roi,
  );
  assert.equal(r.basis, '上线实测');
  assert.equal(r.savedHoursPerMonth, 60); // 600 × (10 − 4) / 60
  assert.equal(r.annualBenefit, 21600); // 60 × 30 × 12
  assert.equal(r.roi, 0.8); // (21600 − 12000) / 12000
  assert.equal(r.paybackMonths, 10); // (6000 + 12000) / (21600 / 12)
  assert.deepEqual(r.missing, []);
});

test('成就没有证据 → 证据待补；话术 Q&A 答案为空或写了待补 → Q&A 待补', () => {
  const qa = { category: '话术与口径', tags: ['Q&A'], summary: 's' };
  const ds = dataset({
    achievements: [achievement('a', { title: 'A', date: '2026-10-01', type: '分享' })],
    resources: [resource('empty', { ...qa, title: '空' }, ''), resource('tbd', { ...qa, title: '待' }, '⚠️ 待补'), resource('ok', { ...qa, title: '好' }, '答案')],
  });
  const d = derive(ds, MON);
  assert.ok(kinds(d).includes('evidence-missing'));
  assert.deepEqual(d.flags.filter((f) => f.kind === 'qa-answer-missing').map((f) => f.ref!.id), ['empty', 'tbd']);
  assert.equal(d.todoCount, 3);
});

test('项目时间线只放提到这个项目的行；短标题也算；一天记了几件事时不整段混进来', () => {
  const body = '## 做了什么\n\n- 明华排期已提交\n- 补记项目：高级版 OCR 三单识别（与合作伙伴 Staple AI 合作）暂时搁置\n';
  const ds = dataset({
    projects: [
      project('ocr', { title: '高级版 OCR 三单识别（与 Staple AI 合作）', client: 'internal', stage: '需求' }),
      project('quiet', { title: '没被提到的项目', client: 'internal', stage: '需求' }),
    ],
    logs: [log('daily/a', { type: '日', date: '2026-10-26', projects: ['ocr', 'quiet'] }, body)],
  });
  const d = derive(ds, '2026-10-27');
  assert.deepEqual(d.projectTimeline.ocr[0].lines, ['补记项目：高级版 OCR 三单识别（与合作伙伴 Staple AI 合作）暂时搁置']);
  assert.deepEqual(d.projectTimeline.quiet[0].lines, []);
});

/* ---------- §19 项目分组、last_activity；资源使用 ---------- */

const groupsOf = (rows: ReturnType<typeof projectRows>) => rows.map((r) => `${r.group}:${r.project.id}`);

test('§19.2 last_activity：记录、任务创建和完成、节点变化、阶段变化、文件最后提交，取最近的；今天以后的不算', () => {
  const p = { ...project('p', { title: 'P', client: 'internal', stage: '构建', start: '2026-09-01' }), updated: '2026-10-02' };
  assert.equal(projectLastActivity(p, [], [], MON), '2026-10-02');
  const tasks = [task('t', { title: 't', project: 'p', created: '2026-10-05' })];
  assert.equal(projectLastActivity(p, tasks, [], MON), '2026-10-05');
  assert.equal(projectLastActivity({ ...p, updated: '2026-10-30' }, tasks, [], MON), '2026-10-05');
});

test('§19.2 三组：近期（10 个工作日内的节点或 due 任务，近的在前）→ 进行中（新的在前）→ 待检查（停得久的在前）；暂停 / 完成最后', () => {
  const ps = [
    project('far-node', { title: 'far', client: 'internal', stage: 'Demo', start: '2026-10-20', milestones: [node('n', '2026-11-11')] }), // 第 11 个工作日（11/9 屠妖节补假不算）
    project('near-node', { title: 'near', client: 'internal', stage: 'Demo', start: '2026-10-20', milestones: [node('n', '2026-11-04')] }),
    project('task-due', { title: 'due', client: 'internal', stage: '构建', start: '2026-10-20' }),
    project('quiet-old', { title: 'old', client: 'internal', stage: '构建', start: '2026-09-01' }),
    project('quiet-older', { title: 'older', client: 'internal', stage: '构建', start: '2026-08-01' }),
    project('fresh', { title: 'fresh', client: 'internal', stage: '需求', start: '2026-10-22' }),
    project('no-dates', { title: 'none', client: 'internal', stage: '需求' }),
    project('paused', { title: 'paused', client: 'internal', stage: '需求', status: '暂停', start: '2026-10-25', milestones: [node('n', '2026-10-28')] }),
  ];
  const tasks = [task('t', { title: '交方案', project: 'task-due', due: '2026-10-30' }), task('done', { title: 'x', project: 'far-node', status: '完成', due: '2026-10-28', done_date: '2026-10-21' })];
  const rows = projectRows(ps, tasks, [], MON);
  assert.deepEqual(groupsOf(rows), [
    'soon:task-due', // 10/30 任务
    'soon:near-node', // 11/4 节点
    'active:fresh', // 10/22
    'active:far-node', // 10/21 任务完成
    'active:no-dates', // 算不出 last_activity，不算停滞
    'stale:quiet-older',
    'stale:quiet-old',
    'inactive:paused',
  ]);
  assert.equal(rows[0].soon?.label, '交方案');
  assert.equal(rows.find((r) => r.project.id === 'quiet-older')?.idleDays, 86);
});

test('§19.2 周末看"10 个工作日"从下周一算起；过期没做的节点也算近期，排最前', () => {
  const SAT = '2026-10-31';
  const ps = [
    // 从下周一 11/2 起数 10 个工作日，跳过 11/9 屠妖节补假 → 到 11/16
    project('in', { title: 'in', client: 'internal', stage: 'Demo', start: '2026-10-20', milestones: [node('n', '2026-11-16')] }),
    project('out', { title: 'out', client: 'internal', stage: 'Demo', start: '2026-10-20', milestones: [node('n', '2026-11-17')] }),
    project('late', { title: 'late', client: 'internal', stage: 'Demo', start: '2026-10-20', milestones: [node('n', '2026-10-29')] }),
  ];
  assert.deepEqual(groupsOf(projectRows(ps, [], [], SAT)), ['soon:late', 'soon:in', 'active:out']);
});

test('资源"最近使用 / 用过几次"只由记录、任务、项目的引用推导', () => {
  const ds = dataset({
    resources: [resource('deck', { title: 'Deck', category: '演示', tags: ['可给客户'], summary: 'x' }), resource('idle', { title: 'Idle', category: '学习', tags: ['AI 学习'], summary: 'x' })],
    logs: [log('daily/a', { type: '日', date: '2026-10-20', resources: ['deck'] }), log('daily/b', { type: '日', date: '2026-11-02', resources: ['deck'] })],
    tasks: [task('t', { title: 't', resources: ['deck'], status: '完成', done_date: '2026-10-23' })],
    projects: [project('p', { title: 'P', client: 'internal', stage: '构建', start: '2026-10-01', resources: ['deck'] })],
  });
  const use = resourceUsage(ds, MON);
  assert.deepEqual(use.deck, { count: 4, lastUsed: '2026-10-23' }); // 11/2 的记录在今天以后，算次数不算日期
  assert.deepEqual(use.idle, { count: 0 });
});


/* ---------- 2026-12-14 改版：首页「今天」、任务三栏、客户三段 ---------- */

test('任务三栏：等别人的归「等别人」，在做或有日期的归「我要动」，没日期的池中任务归「以后再说」', () => {
  const lane = (x: Record<string, unknown>) => taskLane(viewTask(task('a', { title: 'A', ...x }), MON));
  assert.equal(lane({ status: '进行中' }), 'mine');
  assert.equal(lane({ due: '2026-12-01' }), 'mine'); // 还没到开始时间，但有日期
  assert.equal(lane({}), 'later');
  assert.equal(lane({ status: '进行中', waiting_on: '客户' }), 'waiting');
  assert.equal(lane({ status: '等待检查' }), 'waiting');
  assert.equal(lane({ status: '完成', done_date: '2026-10-20' }), 'done');
});

test('休眠的任务：单独一栏，不算没完成，不逾期、不进今天（2026-12-28）', () => {
  const v = viewTask(task('a', { title: 'A', status: '休眠', dormant_reason: '先放着', due: '2026-10-01', waiting_on: '客户' }), MON);
  assert.equal(taskLane(v), 'dormant');
  assert.equal(isOpen(v), false);
  assert.equal(v.overdue, false);
  assert.equal(v.waiting, false);
  assert.equal(todayPicks([v], []).length, 0);
});

test('今天做这几件：最多 5 件，逾期和有日期的在前，不够用在做没日期的补（客户的排在内部、个人前面），等别人的不算', () => {
  const projects = [project('p1', { title: 'P1', client: 'c1', stage: '需求' })];
  const tasks = [
    task('personal', { title: '个人', status: '进行中', project: 'personal' }),
    task('internal', { title: '内部', status: '进行中' }),
    task('client', { title: '客户', status: '进行中', project: 'p1' }),
    task('wait', { title: '等', status: '进行中', waiting_on: '客户', due: '2026-10-20' }),
    task('late', { title: '逾期', due: '2026-10-22' }),
    task('soon', { title: '周三到期', due: '2026-10-28' }),
    task('far', { title: '还早', due: '2026-12-20' }),
    task('pool', { title: '池里' }),
  ].map((t) => viewTask(t, MON));
  assert.deepEqual(todayPicks(tasks, projects).map((v) => v.task.id), ['late', 'soon', 'client', 'internal', 'personal']);
  assert.deepEqual(todayPicks(tasks, projects, 2).map((v) => v.task.id), ['late', 'soon']);
  assert.equal(ownerOfTask(tasks[2].task, projects), 'c1');
  assert.equal(ownerOfTask(tasks[1].task, projects), 'internal');
  assert.equal(ownerOfTask(tasks[0].task, projects), 'personal');
});

test('该催了：等别人的事过了日期，或挂了 14 天以上；过了日期的排前面', () => {
  const tasks = [
    task('new', { title: '刚开始等', status: '进行中', waiting_on: 'A', created: '2026-10-20' }),
    task('old', { title: '等了很久', status: '进行中', waiting_on: 'B', created: '2026-10-01' }),
    task('late', { title: '过了日期', status: '进行中', waiting_on: 'C', created: '2026-10-22', due: '2026-10-23' }),
    task('mine', { title: '自己的', status: '进行中', created: '2026-09-01' }),
  ].map((t) => viewTask(t, MON));
  assert.deepEqual(nudges(tasks, MON).map((x) => x.v.task.id), ['late', 'old']);
  assert.equal(nudges(tasks, MON)[1].days, 25);
});

test('标题里的日期：认 11/19 和 11 月 19 日；版本号、分数不算；明年初的日期不当成过期', () => {
  assert.equal(dateInTitle('准备 11/19 全员大会发言', '2026-12-14'), '2026-11-19');
  assert.equal(dateInTitle('11 月 20 日前给 Radha 展示', '2026-12-14'), '2026-11-20');
  assert.equal(dateInTitle('技能包 15.6.3 和 JO / PI 方案', '2026-12-14'), undefined);
  assert.equal(dateInTitle('24/7 值班安排', '2026-12-14'), undefined);
  assert.equal(dateInTitle('准备 1/5 的汇报', '2026-12-14'), '2027-01-05'); // 离今天最近的那一年：是明年初的事，不算过期
  assert.equal(dateInTitle('12/20 前交', '2026-12-14'), '2026-12-20');
});

test('看着已经过期：没写 due、标题里的日期已过；有 due 的、等别人的、完成的不算', () => {
  const tasks = [
    task('a', { title: '准备 10/19 的发言' }),
    task('b', { title: '准备 10/19 的发言（有 due）', due: '2026-10-30' }),
    task('c', { title: '等 10/19 的回复', waiting_on: '客户' }),
    task('d', { title: '10/30 前交' }),
    task('e', { title: '10/1 做完的', status: '完成', done_date: '2026-10-02' }),
  ].map((t) => viewTask(t, MON));
  const stale = staleLooking(tasks, MON);
  assert.deepEqual(stale.map((x) => x.v.task.id), ['a']);
  assert.equal(stale[0].days, 7);
});

test('每周完成数：最近 8 周，不含本周，从早到晚', () => {
  const tasks = [
    task('a', { title: 'A', status: '完成', done_date: '2026-10-19' }), // 上周一
    task('b', { title: 'B', status: '完成', done_date: '2026-10-25' }), // 上周日
    task('c', { title: 'C', status: '完成', done_date: '2026-10-26' }), // 本周，不算
    task('d', { title: 'D', status: '完成', done_date: '2026-10-12' }), // 再前一周
  ].map((t) => viewTask(t, MON));
  const weeks = weeklyDone(tasks, MON);
  assert.equal(weeks.length, 8);
  assert.deepEqual(weeks.slice(-2), [{ weekStart: '2026-10-12', count: 1 }, { weekStart: '2026-10-19', count: 2 }]);
});

test('客户三段：在跟 / 等对方 / 休眠；超过 30 天没消息、没在等的事、自己标的都进休眠；丢单不列', () => {
  const ds = dataset({
    clients: [
      client('recent', { name: 'Recent', industry: 'x', last_contact: '2026-10-20' }),
      client('dated', { name: 'Dated', industry: 'x', last_contact: '2026-08-01' }),
      client('waiting', { name: 'Waiting', industry: 'x', last_contact: '2026-10-05' }), // 21 天
      client('silent', { name: 'Silent', industry: 'x', last_contact: '2026-09-01' }), // 55 天，在等也算休眠
      client('idle', { name: 'Idle', industry: 'x', last_contact: '2026-10-05' }), // 21 天，没有在等的事
      client('asleep', { name: 'Asleep', industry: 'x', status: '休眠', last_contact: '2026-10-25' }),
      client('lost', { name: 'Lost', industry: 'x', status: '丢单' }),
    ],
    projects: ['recent', 'dated', 'waiting', 'silent', 'idle'].map((c) => project(`p-${c}`, { title: c, client: c, stage: '需求' })),
    tasks: [
      task('t1', { title: '有日期', project: 'p-dated', due: '2026-11-02' }),
      task('t2', { title: '等回复', project: 'p-waiting', status: '进行中', waiting_on: '他们的财务' }),
      task('t3', { title: '以后再说', project: 'p-idle' }),
      task('t4', { title: '等签约', project: 'p-silent', status: '进行中', waiting_on: '对方老板' }),
    ],
  });
  const rows = clientRows(ds, derive(ds, MON));
  assert.deepEqual(rows.map((r) => [r.client.id, r.group, r.dormant]), [
    ['recent', 'active', undefined],
    ['dated', 'active', undefined],
    ['waiting', 'waiting', undefined],
    ['silent', 'dormant', 'silent'],
    ['idle', 'dormant', 'idle'],
    ['asleep', 'dormant', 'marked'],
  ]);
  assert.equal(rows[1].soon, '2026-11-02');
  assert.equal(rows[2].waitingOn, '他们的财务');
  assert.equal(rows[4].open, 1);
});
