// 不经过 Astro、直接用 Node 读 content/：给 npm run flags 和测试用。
// 读法和 Astro 的 glob loader 一致：每个 .md 的 frontmatter 按 schema 校验，文件名（去掉 .md）就是 id。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { COLLECTIONS, toDataset, type CollectionName } from './collections.ts';
import { checkReferences } from './integrity.ts';
import { withCommitDates } from './git-dates.ts';
import type { Dataset } from './schema.ts';

export interface LoadResult {
  ds: Dataset;
  /** schema 错误和跨文件引用错误；有错时 ds 里只有通过校验的条目 */
  errors: string[];
  files: number;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function mdFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.md'))
    .map((f) => join(dir, f))
    .sort();
}

export function loadContent(root = process.cwd()): LoadResult {
  const errors: string[] = [];
  const raw = {} as Record<CollectionName, any[]>;
  let files = 0;

  for (const [name, c] of Object.entries(COLLECTIONS) as [CollectionName, (typeof COLLECTIONS)[CollectionName]][]) {
    const base = join(root, 'content', c.dir);
    raw[name] = [];
    for (const file of mdFiles(base)) {
      files++;
      const where = relative(root, file);
      const id = relative(base, file).slice(0, -3).split(sep).join('/');
      const text = readFileSync(file, 'utf8');
      const m = text.match(FRONTMATTER);
      let data: unknown = {};
      try {
        data = m ? (parseYaml(m[1]) ?? {}) : {};
      } catch (e) {
        errors.push(`${where}: frontmatter 不是合法的 YAML（${(e as Error).message.split('\n')[0]}）`);
        continue;
      }
      const parsed = c.schema.safeParse(data);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) errors.push(`${where}: ${issue.path.join('.') || '(frontmatter)'} ${issue.message}`);
        continue;
      }
      raw[name].push({ id, body: m ? text.slice(m[0].length) : text, ...(parsed.data as object) });
    }
  }

  const ds = withCommitDates(toDataset(raw), root);
  errors.push(...checkReferences(ds, (f) => existsSync(join(root, 'public', f))));
  return { ds, errors, files };
}
