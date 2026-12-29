// 一件任务一行：logo + 标题 + 一行说明 + 右边的日期。首页「今天」、任务三栏、客户页、项目页都用它。
import { Logo } from './Logo.tsx';
import { T } from './T.tsx';
import type { TaskView } from '../lib/rules.ts';
import type { ISODate } from '../lib/dates.ts';
import { L, dRel, type L as LT } from '../i18n/index.ts';

/** 右边那几个字：逾期标红，今天标紫，其余写日期；没有日期就不写 */
export function dueShort(v: TaskView, today: ISODate): { text: LT; cls: string } | undefined {
  if (v.effective === '完成') return v.task.done_date ? { text: dRel(v.task.done_date, today), cls: '' } : undefined;
  if (!v.task.due) return undefined;
  if (v.overdue) return { text: L(`逾期 ${v.daysOverdue} 天`, `${v.daysOverdue}d overdue`), cls: 'red' };
  if (v.dueToday) return { text: L('今天', 'Today'), cls: 'acc' };
  return { text: dRel(v.task.due, today), cls: '' };
}

interface Props {
  v: TaskView;
  today: ISODate;
  /** 客户 id / internal / personal；不传就不画 logo（已经在这个客户或项目的页面里） */
  owner?: string;
  ownerName?: string;
  sub?: string;
  /** 序号（首页 1–5） */
  n?: number;
  /** 右边的字，不传就按日期写 */
  right?: { text: LT; cls?: string };
  /** 窄的栏里：把右边的字放到标题下面那一行，标题就不会被挤短 */
  below?: boolean;
}

export function TaskItem({ v, today, owner, ownerName, sub, n, right, below }: Props) {
  const r = right ?? dueShort(v, today);
  const wait = v.waiting ? L(`等${v.task.waiting_on}`, `Waiting on ${v.task.waiting_on}`) : undefined;
  return (
    <a class="item" href={`/tasks/${v.task.id}/`} id={`task-${v.task.id}`}>
      {n !== undefined && <span class="n num">{n}</span>}
      {owner && <Logo owner={owner} name={ownerName} size="sm" />}
      <div class="b">
        <div class="t">{v.task.title}</div>
        {(sub || wait || (below && r)) && (
          <div class="s">
            {below && r && (
              <b class={`r ${r.cls ?? ''}`} style="margin:0 6px 0 0">
                <T v={r.text} />
              </b>
            )}
            {wait && (
              <span style="color:var(--purple)">
                <T v={wait} />
              </span>
            )}
            {wait && sub && ' · '}
            {sub}
          </div>
        )}
      </div>
      {r && !below && (
        <span class={`r ${r.cls ?? ''}`}>
          <T v={r.text} />
        </span>
      )}
    </a>
  );
}
