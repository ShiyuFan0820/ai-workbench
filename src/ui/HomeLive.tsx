// 首页驾驶舱（spec §6）。构建时按构建日期渲染一次；浏览器打开时用当天日期重新跑 rules.ts，
// 所以任务自动进入进行中、逾期、本周到期、日历这些都按打开那天算，不会停在构建那天。
import { useMemo, useState } from 'preact/hooks';
import { CardHead } from './CardHead.tsx';
import { Collapse } from './Collapse.tsx';
import { FlagRow } from './FlagRow.tsx';
import { Logo } from './Logo.tsx';
import { Ring } from './Ring.tsx';
import { T } from './T.tsx';
import { TaskItem, dueShort } from './TaskItem.tsx';
import { useToday } from './useToday.ts';
import { INTERNAL, NUDGE_DAYS, PERSONAL } from '../lib/enums.ts';
import { clientRows, derive, isActiveClient, isOpen, nudges, ownerOfTask, staleLooking, taskLane, todayPicks, weeklyDone, type Flag } from '../lib/rules.ts';
import type { Dataset, Task } from '../lib/schema.ts';
import { AREA_COLOR, nameMaps } from '../lib/view.ts';
import { addDays, type ISODate } from '../lib/dates.ts';
import { L, dAgo, dDate, dDateWeek, dShort, dWeekday, same } from '../i18n/index.ts';

interface DayItem {
  kind: 'task' | 'followup' | 'milestone';
  title: string;
  sub?: string;
  href: string;
  date: ISODate;
}
const KIND = {
  task: { color: 'var(--c-task)', label: L('任务', 'Task') },
  followup: { color: 'var(--c-client)', label: L('回访', 'Follow-up') },
  milestone: { color: 'var(--c-project)', label: L('节点', 'Milestone') },
};
// 提醒块：按重要程度排——已逾期 / 节点结果待补（越久越前）→ 快到期（越近越前）→ 项目 30 天没更新 → 14 天没更新
const DUE_KINDS: Flag['kind'][] = ['onsite-today', 'task-overdue', 'milestone-result', 'client-followup', 'milestone-due', 'project-stale-30', 'project-stale-14'];
const LATER_RANK: Partial<Record<Flag['kind'], number>> = { 'onsite-today': -1, 'project-stale-30': 2, 'project-stale-14': 3 };

export default function HomeLive({ ds, builtFor }: { ds: Dataset; builtFor: ISODate }) {
  const today = useToday(builtFor);
  const d = useMemo(() => derive(ds, today), [ds, today]);
  const names = useMemo(() => nameMaps(ds), [ds]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? today;

  const taskContext = (t: Task) => names.taskContext(t);

  const dueRank = (f: Flag) => LATER_RANK[f.kind] ?? (f.date && f.date < today ? 0 : 1);
  const due = d.flags
    .filter((f) => DUE_KINDS.includes(f.kind))
    .sort((a, b) => dueRank(a) - dueRank(b) || (a.date ?? '9').localeCompare(b.date ?? '9'));

  /* 本周日历条：真实的本周（周一到周日），每天到期的任务、回访、节点；点一天看明细 */
  const active = ds.clients.filter((c) => isActiveClient(d.clientStatus[c.id]));
  const allItems: DayItem[] = [
    ...d.tasks
      .filter((v) => isOpen(v) && v.task.due)
      .map((v) => ({ kind: 'task' as const, title: v.task.title, sub: taskContext(v.task), href: `/tasks/${v.task.id}/`, date: v.task.due! })),
    ...active
      .filter((c) => c.next_followup)
      .map((c) => ({ kind: 'followup' as const, title: c.name, sub: c.next_step, href: `/clients/${c.id}/`, date: c.next_followup! })),
    ...d.activeProjects.flatMap((p) =>
      p.milestones
        .filter((m) => m.status === '计划')
        .map((m) => ({ kind: 'milestone' as const, title: m.title, sub: `${names.ownerOf(p)} · ${p.title}`, href: `/projects/${p.id}/`, date: m.date })),
    ),
  ];
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(d.weekStart, i);
    return { day, items: allItems.filter((x) => x.date === day), past: day < today, isToday: day === today };
  });
  const earlierItems = allItems.filter((x) => x.date < d.weekStart).sort((a, b) => a.date.localeCompare(b.date));
  const panels = [{ day: 'earlier', items: earlierItems }, ...days];
  const shown = panels.find((x) => x.day === selected) ?? panels.find((x) => x.day === today) ?? days[0];

  const weekRange = `${dShort(d.weekStart)} – ${dShort(d.weekEnd)}`;

  /* 2026-12-14 改版：首页只回答三件事——今天做什么、该催谁、有什么要你回一句。其余收在最下面 */
  const ownerName = (id: string) => names.clients[id];
  const owner = (t: Task) => ownerOfTask(t, ds.projects);
  const where = (t: Task) => (t.project === PERSONAL ? L('个人', 'Personal') : t.project === INTERNAL ? L('内部', 'Internal') : same(names.projects[t.project] ?? t.project));
  const picks = todayPicks(d.tasks, ds.projects);
  const openCount = d.tasks.filter(isOpen).length;
  const toNudge = nudges(d.tasks, today);
  const waitingCount = d.tasks.filter((v) => taskLane(v) === 'waiting').length;
  const stale = staleLooking(d.tasks, today);
  const weeks = weeklyDone(d.done, today);
  const lastWeek = weeks[weeks.length - 1]?.count ?? 0;
  const weekBefore = weeks[weeks.length - 2]?.count ?? 0;
  const peak = Math.max(1, ...weeks.map((w) => w.count));
  const moving = clientRows(ds, d).filter((r) => r.group === 'active');

  return (
    <>
      <div class="head">
        <div>
          <h1>
            <T zh={`${dWeekday(today).zh}，${Number(today.slice(5, 7))} 月 ${Number(today.slice(8, 10))} 日`} en={`${dWeekday(today).en}, ${dDate(today).en}`} />
          </h1>
          <div class="sub">
            <T
              zh={`今天要你动的 ${picks.length} 件 · 该催的 ${toNudge.length} 件${stale.length ? ` · ${stale.length} 件看着过期了` : ''}`}
              en={`${picks.length} to do today · ${toNudge.length} to chase${stale.length ? ` · ${stale.length} look stale` : ''}`}
            />
          </div>
        </div>
      </div>

      <div class="split">
        <div class="stack">
          <section class="card">
            <div class="card-h">
              <span>
                <T zh={picks.length ? `今天做这 ${picks.length} 件` : '今天'} en={picks.length ? `Today's ${picks.length}` : 'Today'} />
              </span>
              <a class="right hover:text-accent" href="/tasks/">
                <T zh={`全部 ${openCount} 件 ›`} en={`All ${openCount} ›`} />
              </a>
            </div>
            {picks.length === 0 && (
              <div class="hint">
                <T zh="今天没有排到的事。想做哪件，在群里说一句。" en="Nothing lined up for today." />
              </div>
            )}
            {picks.map((v, i) => (
              <TaskItem key={v.task.id} v={v} today={today} n={i + 1} owner={owner(v.task)} ownerName={ownerName(owner(v.task))} sub={where(v.task).zh} right={dueShort(v, today) ?? { text: L('在做', 'Ongoing') }} />
            ))}
          </section>

          <div class="grid grid-cols-1 gap-[14px] md:grid-cols-2">
            <section class="card">
              <div class="card-h">
                <span>
                  <T zh="该催了" en="Time to chase" />
                </span>
                <span class="right">
                  <T zh={`等了 ${NUDGE_DAYS} 天以上，或过了日期`} en={`Waiting ${NUDGE_DAYS}+ days or past due`} />
                </span>
              </div>
              {toNudge.length === 0 && (
                <div class="hint">
                  <T zh="没有要催的" en="Nothing to chase" />
                </div>
              )}
              <Collapse limit={3}>
                {toNudge.map(({ v, days }) => (
                  <TaskItem
                    key={v.task.id}
                    v={v}
                    today={today}
                    owner={owner(v.task)}
                    ownerName={ownerName(owner(v.task))}
                    below
                    right={v.overdue ? { text: L(`过了 ${dShort(v.task.due!)}`, `Past ${dShort(v.task.due!)}`), cls: 'red' } : { text: L(`挂了 ${days} 天`, `${days}d open`), cls: 'red' }}
                  />
                ))}
              </Collapse>
              <a class="item mt-2" href="/tasks/#waiting">
                <div class="b">
                  <div class="s">
                    <T zh={`等别人的一共 ${waitingCount} 件`} en={`${waitingCount} waiting on others`} />
                  </div>
                </div>
                <span class="r">›</span>
              </a>
            </section>

            {stale.length > 0 ? (
              <div class="ask">
                <h3>
                  <T zh={`这 ${stale.length} 件看着已经过期，还要吗？`} en={`These ${stale.length} look stale — still needed?`} />
                </h3>
                <Collapse limit={3}>
                  {stale.map(({ v, date, days }) => (
                    <TaskItem key={v.task.id} v={v} today={today} sub={`标题里的 ${dShort(date)} 已经过了 ${days} 天`} />
                  ))}
                </Collapse>
                <div class="mt-2.5 flex flex-wrap gap-2">
                  <span class="pill">
                    <T zh="在群里回：不要了" en="Reply: drop it" />
                  </span>
                  <span class="pill">
                    <T zh="还要" en="Keep" />
                  </span>
                  <span class="pill">
                    <T zh="改到哪天" en="New date" />
                  </span>
                </div>
              </div>
            ) : (
              <section class="card soft">
                <div class="card-h">
                  <span>
                    <T zh="没有要你回的问题" en="No questions for you" />
                  </span>
                </div>
                <div class="hint !mt-0">
                  <T zh="池里没有看着过期的事。" en="Nothing in the pool looks stale." />
                </div>
              </section>
            )}
          </div>
        </div>

        <div class="stack">
          <section class="card">
            <div class="k">
              <T zh="上周完成" en="Done last week" />
            </div>
            <div class="big mt-1">
              {lastWeek}
              <span class="u">
                <T zh={`件 · 再前一周 ${weekBefore} 件`} en={`· ${weekBefore} the week before`} />
              </span>
            </div>
            <div class="spark" aria-hidden="true">
              {weeks.map((w, i) => (
                <i class={i === weeks.length - 1 ? 'on' : undefined} style={`height:${Math.round((w.count / peak) * 100)}%`} title={`${dShort(w.weekStart)} · ${w.count}`} />
              ))}
            </div>
            <div class="hint">
              <T zh="最近 8 周每周完成的任务数" en="Tasks done per week, last 8 weeks" />
            </div>
          </section>

          <section class="card">
            <div class="card-h">
              <span>
                <T zh="这两周在动的类别" en="Areas in motion" />
              </span>
              <a class="right hover:text-accent" href="/clients/">
                <T zh={`${ds.clients.length} 个 ›`} en={`${ds.clients.length} ›`} />
              </a>
            </div>
            {moving.length === 0 && (
              <div class="hint">
                <T zh="这两周没有客户在动" en="No activity in the last two weeks" />
              </div>
            )}
            <Collapse limit={4}>
              {moving.map((r) => (
                <a class="item" href={`/clients/${r.client.id}/`} key={r.client.id}>
                  <Logo owner={r.client.id} name={r.client.name} size="sm" />
                  <div class="b">
                    <div class="t">{r.client.name}</div>
                    {r.client.next_step && <div class="s">{r.client.next_step}</div>}
                  </div>
                  <span class="r">{r.last ? <T v={dAgo(r.last, today)} /> : '—'}</span>
                </a>
              ))}
            </Collapse>
          </section>

          <section class="card">
            <div class="card-h">
              <span>
                <T zh={`${Number(today.slice(5, 7))} 月重点`} en="Monthly focus" />
              </span>
              <a class="right hover:text-accent" href="/growth/">
                <T zh="成长 ›" en="Growth ›" />
              </a>
            </div>
            {d.monthFocus.length === 0 && (
              <div class="hint">
                <T zh="本月重点还没设，月度 REVIEW 时定 3 项" en="No focus set yet — pick 3 in the monthly review" />
              </div>
            )}
          <div class="grid grid-cols-3 gap-2.5">
            {d.monthFocus.map((f) => {
              const ratio = f.target ? (f.current ?? 0) / f.target : 0;
              const label = f.target === undefined ? '—' : f.unit === '%' ? `${f.current ?? 0}%` : `${f.current ?? 0}/${f.target}`;
              return (
                <div class="text-center">
                  <span class="mx-auto mb-1.5 block w-16" style="color:var(--text)">
                    <Ring value={ratio} color={AREA_COLOR.growth} label={label} />
                  </span>
                  <div class="text-[12.5px] leading-snug">
                    {f.no}. {f.title}
                  </div>
                  <div class="mt-0.5 text-[11.5px] text-ink-3">
                    <T zh={`本月推进 ${f.loggedDays} 天`} en={`${f.loggedDays} days this month`} />
                  </div>
                </div>
              );
            })}
          </div>
          </section>
        </div>
      </div>

      {/* 原来首页的本周日历和全部提醒：不删，收在这里，点开才看 */}
      <details class="fold mt-4">
        <summary>
          <T zh="本周日历和全部提醒" en="This week and all alerts" />
          <span class="r">
            <T zh={`${d.flags.length} 条 · 平时收起`} en={`${d.flags.length} · collapsed`} />
          </span>
        </summary>
        <div class="fold-body grid grid-cols-1 gap-[14px] lg:grid-cols-2">
          <section class="card">
            <CardHead icon="bell" color={AREA_COLOR.client} label={L('本周', 'This week')} right={weekRange} />
          <div class="week-strip mb-2" role="tablist" aria-label="本周">
            <button type="button" class="wk-earlier" role="tab" aria-selected={shown.day === 'earlier'} title="本周之前到期、还没完成的" onClick={() => setPicked('earlier')}>
              <span class="text-[11px] text-ink-3">
                <T zh="之前" en="Earlier" />
              </span>
              <b class={`num text-[15px] ${earlierItems.length ? 'text-red' : 'text-ink-3'}`}>{earlierItems.length}</b>
            </button>
            {days.map((x) => (
              <button
                type="button"
                key={x.day}
                class={['wk-day', x.isToday && 'is-today', x.past && 'is-past'].filter(Boolean).join(' ')}
                role="tab"
                aria-selected={shown.day === x.day}
                onClick={() => setPicked(x.day)}
              >
                <span class="text-[11px]">
                  <T v={dWeekday(x.day)} />
                </span>
                <b class="num text-[13px]">{Number(x.day.slice(8))}</b>
                <span class="flex h-2 gap-[3px]">
                  {x.items.slice(0, 4).map((it) => (
                    <i class="dot !h-1.5 !w-1.5" style={`background:${KIND[it.kind].color}`} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          {/* 选中那天的明细：默认今天 */}
          <div class="wk-panels mb-2">
            <div class="mb-1 text-[12.5px] font-semibold text-ink-2">
              {shown.day === 'earlier' ? (
                <T zh="本周之前到期、还没完成" en="Overdue from before this week" />
              ) : (
                <>
                  <T v={dDateWeek(shown.day)} />
                  {shown.day === today && (
                    <>
                      {' · '}
                      <T zh="今天" en="Today" />
                    </>
                  )}
                </>
              )}
            </div>
            {shown.items.length === 0 && (
              <div class="hint !mt-0 pb-1">
                <T zh="这天没有到期的事" en="Nothing due" />
              </div>
            )}
            <Collapse limit={3} key={shown.day}>
              {shown.items.map((it) => (
                <a class="line !py-1.5" href={it.href} title={it.sub}>
                  <span class="dot" style={`background:${KIND[it.kind].color}`}></span>
                  <span class="grow truncate text-[14px]">{it.title}</span>
                  <span class="end text-[12px]" style={it.date < today ? 'color:var(--red)' : undefined}>
                    {shown.day === 'earlier' ? dShort(it.date) : <T v={KIND[it.kind].label} />}
                  </span>
                </a>
              ))}
            </Collapse>
          </div>
          </section>
          <section class="card">
            <CardHead icon="flag" color={AREA_COLOR.client} label={L('全部提醒', 'All alerts')} right={`${d.flags.length}`} />
            {d.flags.length === 0 && (
              <div class="hint">
                <T zh="没有提醒" en="No alerts" />
              </div>
            )}
            <Collapse limit={6}>
              {[...due, ...d.flags.filter((f) => !due.includes(f))].map((f) => (
                <FlagRow flag={f} today={today} />
              ))}
            </Collapse>
          </section>
        </div>
      </details>
    </>
  );
}
