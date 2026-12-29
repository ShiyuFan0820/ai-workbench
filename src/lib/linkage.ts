// 联动提醒：一条内容的进度依赖别的文件时，源头改了就提醒回来核对。
// 现在只有本月重点（focus）声明了这种关系：`projects` / `resources` 是它的进度来源。
// 纯函数；文件什么时候改过由调用方传进来（flags 命令用 git 查）。
import type { Focus } from './schema.ts';

/** 一个文件的改动情况：'dirty' = 这次还没提交的改动；数字 = 最后一次提交的时间（秒）；undefined = 查不到 */
export type ChangedAt = (path: string) => number | 'dirty' | undefined;

export interface LinkReminder {
  /** 本月重点文件 id，如 2026-11-3 */
  focus: string;
  no: number;
  title: string;
  /** 现在的进度，如 "0/4 张" */
  progress: string;
  /** 在重点文件最后一次更新之后改过的关联内容 */
  changed: { kind: 'projects' | 'resources'; id: string; at: number | 'dirty' }[];
}

export const focusPath = (id: string) => `content/growth/focus/${id}.md`;
const linkedPath = (kind: 'projects' | 'resources', id: string) => `content/${kind}/${id}.md`;

export function focusProgress(f: Pick<Focus, 'target' | 'current' | 'unit'>): string {
  if (f.target === undefined) return '没有设目标数字';
  return f.unit === '%' ? `${f.current ?? 0}%` : `${f.current ?? 0}/${f.target}${f.unit ? ` ${f.unit}` : ''}`;
}

/**
 * 进行中的本月重点里，哪些的关联内容比重点文件新：
 * - 关联文件有没提交的改动，而重点文件没动 → 这次写入漏了重点
 * - 关联文件最后一次提交晚于重点文件最后一次提交 → 之前的写入漏了重点
 * 重点文件自己正在改（dirty）或查不到时间，就不提醒。
 */
export function focusLinkReminders(focus: Focus[], month: string, changedAt: ChangedAt): LinkReminder[] {
  const out: LinkReminder[] = [];
  for (const f of focus) {
    if (f.month !== month || f.status !== '进行中') continue;
    const own = changedAt(focusPath(f.id));
    if (typeof own !== 'number') continue;
    const changed: LinkReminder['changed'] = [];
    for (const kind of ['resources', 'projects'] as const) {
      for (const id of f[kind]) {
        const at = changedAt(linkedPath(kind, id));
        if (at === 'dirty' || (typeof at === 'number' && at > own)) changed.push({ kind, id, at });
      }
    }
    if (changed.length) out.push({ focus: f.id, no: f.no, title: f.title, progress: focusProgress(f), changed });
  }
  return out;
}
