// 任务池里的一张任务卡片。
import { Icon } from './Icon.tsx';
import { T } from './T.tsx';
import type { TaskView } from '../lib/rules.ts';
import { AREA_COLOR, dueLabel } from '../lib/view.ts';
import { dShort, ev } from '../i18n/index.ts';

export function TaskCard({ v, today, context }: { v: TaskView; today: string; context?: string }) {
  const t = v.task;
  const due = dueLabel(v, today);
  const note = t.body?.trim();
  const done = v.effective === '完成';
  return (
    <a class="card flex gap-3 hover:ring-1 hover:ring-sep" href={`/tasks/${t.id}/`} id={`task-${t.id}`}>
      <span class={done ? 'rc mt-0.5 done' : 'rc mt-0.5'} aria-hidden="true"></span>
      <div class="min-w-0 flex-1">
        <div class="flex items-start gap-2">
          <span class={done ? 'flex-1 font-semibold leading-snug text-ink-2' : 'flex-1 font-semibold leading-snug'}>{t.title}</span>
          <span class="whitespace-nowrap pt-px text-[13px] font-semibold" style={`color:${due.color}`}>
            <T v={due.text} />
          </span>
        </div>
        {context && <div class="mt-0.5 truncate text-[13px] text-ink-2">{context}</div>}
        {note && <div class="clamp-3 mt-1 text-[13px] leading-normal text-ink-2">{note}</div>}
        <div class="mt-2 flex flex-wrap gap-1.5">
          <span class="chip">
            <T v={ev(t.type)} />
          </span>
          {v.waiting && (
            <span class="chip tint" style="color:var(--purple)">
              <T zh={`等${t.waiting_on}`} en={`Waiting on ${t.waiting_on}`} />
            </span>
          )}
          {v.auto && (
            <span class="chip tint" style={`color:${AREA_COLOR.task}`}>
              <Icon name="bolt" size={10} />
              <T zh={`提前 ${v.lead} 个工作日自动进入`} en={`Auto-started ${v.lead} workdays early`} />
            </span>
          )}
          {v.effective === '池中' && v.start && (
            <span class="chip">
              <T zh={`${dShort(v.start)} 起进入进行中`} en={`Starts ${dShort(v.start)}`} />
            </span>
          )}
        </div>
      </div>
    </a>
  );
}
