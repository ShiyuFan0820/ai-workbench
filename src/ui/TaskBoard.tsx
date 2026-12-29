// 任务页（2026-12-14 改版）：没完成的任务按「谁该动」分三栏——我要动 / 等别人 / 以后再说，不再排成一长串。
// 和首页一样，浏览器打开时按当天重算（池中任务到点自动进入进行中、逾期）。
// 网址 #doing / #waiting（#checking）/ #pool / #done 直接跳到对应那一栏。
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Collapse } from './Collapse.tsx';
import { Logo } from './Logo.tsx';
import { T } from './T.tsx';
import { TaskItem } from './TaskItem.tsx';
import { useToday } from './useToday.ts';
import { INTERNAL, NUDGE_DAYS, PERSONAL } from '../lib/enums.ts';
import { byUrgency, derive, isOpen, ownerOfTask, staleLooking, taskLane, type TaskView } from '../lib/rules.ts';
import type { Dataset, Task } from '../lib/schema.ts';
import { nameMaps } from '../lib/view.ts';
import { L, dShort } from '../i18n/index.ts';
import { daysBetween, type ISODate } from '../lib/dates.ts';

export default function TaskBoard({ ds, builtFor }: { ds: Dataset; builtFor: ISODate }) {
  const today = useToday(builtFor);
  const d = useMemo(() => derive(ds, today), [ds, today]);
  const names = useMemo(() => nameMaps(ds), [ds]);
  const [openOwner, setOpenOwner] = useState<string | null>(null);

  // 从别的页面带 #hash 过来：滚到那一栏（内容是浏览器里重算的，等渲染完再滚）
  useEffect(() => {
    const go = () => {
      const id = location.hash.slice(1);
      if (id === 'done' || id === 'dormant') document.querySelector<HTMLDetailsElement>(`#${id}`)?.setAttribute('open', '');
      if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
    };
    go();
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);

  const owner = (t: Task) => ownerOfTask(t, ds.projects);
  const ownerLabel = (id: string) => (id === INTERNAL ? L('内部', 'Internal') : id === PERSONAL ? L('个人', 'Personal') : L(names.clients[id] ?? id, names.clients[id] ?? id));
  const where = (t: Task) => (t.project === PERSONAL || t.project === INTERNAL ? undefined : names.projects[t.project]);
  const item = (v: TaskView, right?: Parameters<typeof TaskItem>[0]['right'], below = false) => (
    <TaskItem key={v.task.id} v={v} today={today} owner={owner(v.task)} ownerName={names.clients[owner(v.task)]} sub={where(v.task)} right={right} below={below} />
  );

  const open = d.tasks.filter(isOpen);
  const mine = open.filter((v) => taskLane(v) === 'mine').sort(byUrgency);
  const dated = mine.filter((v) => v.task.due);
  const doing = mine.filter((v) => !v.task.due);
  // 等别人：过了日期的排最前，其余同一个客户的排在一起
  const waiting = open
    .filter((v) => taskLane(v) === 'waiting')
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || owner(a.task).localeCompare(owner(b.task)) || byUrgency(a, b));
  const later = open.filter((v) => taskLane(v) === 'later');
  // 以后再说：按归谁数个数，多的在前
  const shelf = [...new Set(later.map((v) => owner(v.task)))]
    .map((id) => ({ id, list: later.filter((v) => owner(v.task) === id) }))
    .sort((a, b) => b.list.length - a.list.length);
  const opened = shelf.find((x) => x.id === openOwner);
  const stale = staleLooking(d.tasks, today);
  const doneThisWeek = d.done.filter((v) => v.task.done_date! >= d.weekStart).length;

  const waitRight = (v: TaskView) => {
    if (v.overdue) return { text: L(`过了 ${dShort(v.task.due!)}`, `Past ${dShort(v.task.due!)}`), cls: 'red' };
    const days = daysBetween(v.task.created, today);
    return days >= NUDGE_DAYS ? { text: L(`挂了 ${days} 天`, `${days}d open`), cls: 'red' } : undefined;
  };

  return (
    <>
      <div class="head">
        <div>
          <h1>
            <T zh="任务" en="Tasks" />
          </h1>
          <div class="sub">
            <T
              zh={`${open.length} 件没完成 · 要你动 ${mine.length} 件 · 等别人 ${waiting.length} 件 · 以后再说 ${later.length} 件`}
              en={`${open.length} open · ${mine.length} yours · ${waiting.length} waiting · ${later.length} later`}
            />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 items-start gap-[14px] md:grid-cols-2 xl:grid-cols-3">
        <section class="card lane scroll-mt-4" id="doing">
          <h2>
            <span class="dot" style="background:var(--accent)"></span>
            <T zh="我要动" en="Mine" />
            <span class="c num">{mine.length}</span>
          </h2>
          {mine.length === 0 && (
            <div class="hint">
              <T zh="没有要你动的事" en="Nothing on your side" />
            </div>
          )}
          {dated.map((v) => item(v))}
          {doing.length > 0 && (
            <div class="who">
              <T zh="在做，没有日期" en="Ongoing, no date" />
            </div>
          )}
          {doing.map((v) => item(v))}
        </section>

        <section class="card lane scroll-mt-4" id="waiting">
          <span id="checking"></span>
          <h2>
            <span class="dot" style="background:var(--purple)"></span>
            <T zh="等别人" en="Waiting on others" />
            <span class="c">
              <T zh={`${waiting.length} · 该催的排前面`} en={`${waiting.length} · overdue first`} />
            </span>
          </h2>
          {waiting.length === 0 && (
            <div class="hint">
              <T zh="没有在等的事" en="Nothing waiting" />
            </div>
          )}
          <Collapse limit={6}>{waiting.map((v) => item(v, waitRight(v), true))}</Collapse>
        </section>

        <section class="card lane scroll-mt-4" id="pool">
          <h2>
            <span class="dot" style="background:var(--text-3)"></span>
            <T zh="以后再说" en="Later" />
            <span class="c">
              <T zh={`${later.length} · 都没有日期`} en={`${later.length} · no dates`} />
            </span>
          </h2>
          {later.length === 0 && (
            <div class="hint">
              <T zh="任务池很干净" en="The pool is clear" />
            </div>
          )}
          <div class="shelf">
            {shelf.map((x) => (
              <button type="button" key={x.id} aria-expanded={openOwner === x.id} onClick={() => setOpenOwner(openOwner === x.id ? null : x.id)}>
                <Logo owner={x.id} name={names.clients[x.id]} size="sm" />
                <T v={ownerLabel(x.id)} />
                <b class="num">{x.list.length}</b>
              </button>
            ))}
          </div>
          {opened ? (
            <div class="mt-3">{opened.list.map((v) => <TaskItem key={v.task.id} v={v} today={today} sub={where(v.task)} />)}</div>
          ) : (
            later.length > 0 && (
              <div class="hint !mt-2.5">
                <T zh="点一个标签才展开那几件，平时只看数字。" en="Tap a tag to see its tasks." />
              </div>
            )
          )}
          {stale.length > 0 && (
            <div class="ask mt-3.5">
              <h3>
                <T zh={`这 ${stale.length} 件看着已经过期，还要吗？`} en={`These ${stale.length} look stale — still needed?`} />
              </h3>
              {stale.map(({ v, date, days }) => (
                <TaskItem key={v.task.id} v={v} today={today} sub={`标题里的 ${dShort(date)} 已经过了 ${days} 天`} />
              ))}
            </div>
          )}
        </section>
      </div>

      <details class="fold mt-4 scroll-mt-4" id="done">
        <summary>
          <T zh={`已完成 ${d.done.length} 件`} en={`${d.done.length} done`} />
          <span class="r">
            <T zh={`本周 ${doneThisWeek} 件 · 平时收起`} en={`${doneThisWeek} this week`} />
          </span>
        </summary>
        <div class="fold-body">
          <Collapse limit={10}>{d.done.map((v) => item(v))}</Collapse>
        </div>
      </details>

      {d.dormant.length > 0 && (
        <details class="fold mt-3 scroll-mt-4" id="dormant">
          <summary>
            <T zh={`休眠 ${d.dormant.length} 件`} en={`${d.dormant.length} dormant`} />
            <span class="r">
              <T zh="先放着，不算待办 · 平时收起" en="Parked, not counted as open" />
            </span>
          </summary>
          <div class="fold-body">
            <Collapse limit={10}>
              {d.dormant.map((v) => (
                <TaskItem key={v.task.id} v={v} today={today} owner={owner(v.task)} ownerName={names.clients[owner(v.task)]} sub={v.task.dormant_reason} below />
              ))}
            </Collapse>
          </div>
        </details>
      )}
    </>
  );
}
