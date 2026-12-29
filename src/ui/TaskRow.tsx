// 首页、项目页、客户页里的一行任务。
import { Icon } from './Icon.tsx';
import { T } from './T.tsx';
import type { TaskView } from '../lib/rules.ts';
import { dueLabel } from '../lib/view.ts';
import { ev } from '../i18n/index.ts';

export function TaskRow({ v, today, context }: { v: TaskView; today: string; context?: string }) {
  const due = dueLabel(v, today);
  const t = v.task;
  const done = v.effective === '完成';
  return (
    <a class="line" style="align-items:flex-start" href={`/tasks/${t.id}/`}>
      <span class={done ? 'rc done' : 'rc'} aria-hidden="true"></span>
      <div class="grow">
        <div class={done ? 'leading-snug text-ink-2 line-through decoration-ink-3' : 'leading-snug'}>{t.title}</div>
        <div class="sub flex flex-wrap items-center gap-x-2 gap-y-1">
          {context && <span>{context}</span>}
          {t.type !== '普通' && (
            <span>
              <T v={ev(t.type)} />
            </span>
          )}
          {v.waiting && (
            <span class="font-semibold" style="color:var(--purple)">
              ● <T zh={`等${t.waiting_on}`} en={`Waiting on ${t.waiting_on}`} />
            </span>
          )}
          {v.auto && (
            <span class="inline-flex items-center gap-0.5 font-semibold" style="color:var(--c-task)">
              <Icon name="bolt" size={11} />
              <T zh="自动进入" en="Auto-started" />
            </span>
          )}
        </div>
      </div>
      <span class="end pt-0.5" style={`color:${due.color}`}>
        <T v={due.text} />
      </span>
    </a>
  );
}
