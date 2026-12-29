// 项目文件最后一次 git 提交的日期（新加坡），算项目 last_activity 用（spec §19.2）。
// 只在读内容时调用（构建、flags 命令），规则模块本身不读 git。不是 git 仓库或没装 git 时返回空。
// 一次提交改了很多个项目文件（批量改字段、迁移）不算这些项目有更新。
import { execFileSync } from 'node:child_process';
import type { Dataset } from './schema.ts';

/** 一次提交改的项目文件超过这个数就当批量修改，不计入 */
const BULK_FILES = 3;

export function projectCommitDates(root = process.cwd()): Record<string, string> {
  let out = '';
  try {
    out = execFileSync('git', ['log', '--date=format-local:%Y-%m-%d', '--format=%x00%cd', '--name-only', '--relative', '--', 'content/projects'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, TZ: 'Asia/Singapore' },
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch {
    return {};
  }
  const dates: Record<string, string> = {};
  // 每个提交一段：日期，然后是改过的文件；从新到旧，第一次出现的就是最后一次提交
  for (const block of out.split('\0').slice(1)) {
    const [date, ...files] = block.trim().split('\n');
    const ids = files.map((f) => f.match(/^content\/projects\/(.+)\.md$/)?.[1]).filter((x): x is string => !!x);
    if (ids.length > BULK_FILES) continue;
    for (const id of ids) if (!(id in dates)) dates[id] = date;
  }
  return dates;
}

/** 给项目补上 updated（就地修改，返回同一个 Dataset） */
export function withCommitDates(ds: Dataset, root = process.cwd()): Dataset {
  const dates = projectCommitDates(root);
  for (const p of ds.projects) if (dates[p.id]) p.updated = dates[p.id];
  return ds;
}
