// 一条提醒。
import { Icon } from './Icon.tsx';
import { T } from './T.tsx';
import type { Flag } from '../lib/rules.ts';
import type { IconName } from '../lib/icons.ts';
import { LEVEL_COLOR } from '../lib/view.ts';
import { dRel, flagDetail, flagTitle, type L } from '../i18n/index.ts';

/** subject：在对象自己的页面上，去掉标题里重复的对象名 */
export function FlagRow({ flag: f, today, subject }: { flag: Flag; today: string; subject?: string }) {
  let title: L | undefined = flagTitle(f);
  let detail: L | undefined = flagDetail(f);
  if (subject && f.title === subject) [title, detail] = [detail, undefined];
  else if (subject && f.title.startsWith(`${subject} · `)) title = { zh: f.title.slice(subject.length + 3), en: f.title.slice(subject.length + 3) };

  const href = !f.ref ? undefined : f.ref.type === 'achievements' ? `/growth/#achievement-${f.ref.id}` : `/${f.ref.type}/${f.ref.id}/`;
  const icon: IconName = f.kind.startsWith('client')
    ? 'client'
    : f.kind.startsWith('milestone') || f.kind.startsWith('project')
      ? 'flag'
      : f.kind === 'case-study'
        ? 'sparkle'
        : f.kind.startsWith('task') || f.kind === 'wip-over' || f.kind === 'weekly-review'
          ? 'task'
          : 'data';
  const color = LEVEL_COLOR[f.level];
  const end = f.date && f.date >= today && !f.kind.startsWith('project-stale') ? dRel(f.date, today) : undefined;
  const inner = (
    <>
      <span class="ic" style={`color:${color}`}>
        <Icon name={icon} size={14} />
      </span>
      <span class="grow">
        <div class="truncate text-[14.5px]">{title && <T v={title} />}</div>
        {detail && (
          <div class="sub">
            <T v={detail} />
          </div>
        )}
      </span>
      {end && (
        <span class="end" style={`color:${f.level === 'gray' ? 'var(--text-2)' : color}`}>
          <T v={end} />
        </span>
      )}
    </>
  );
  return href ? (
    <a class="line" href={href}>
      {inner}
    </a>
  ) : (
    <div class="line">{inner}</div>
  );
}
