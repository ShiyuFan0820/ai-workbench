// 读取所有内容集合，做引用检查，并按"今天"（新加坡时间）派生数据。
// 只在 Astro 页面里使用；规则本身在 rules.ts。
// 构建时整次构建只算一次；本地服务（astro dev）下每次打开页面都重新读，
// 这样跨天和内容改动都会马上反映出来（以前缓存了一整个服务进程，日期会停在启动那天）。
import { existsSync } from 'node:fs';
import { getCollection, type CollectionKey } from 'astro:content';
import type { Dataset } from './schema.ts';
import { checkReferences } from './integrity.ts';
import { derive, type Derived } from './rules.ts';
import { todayIn } from './dates.ts';
import { COLLECTIONS, toDataset, type CollectionName } from './collections.ts';
import { withCommitDates } from './git-dates.ts';

let cache: { day: string; at: number; data: Promise<{ ds: Dataset; d: Derived }> } | undefined;
/** 本地服务下同一次页面渲染会调用多次 getData，2 秒内复用 */
const DEV_REUSE_MS = 2000;

async function all(name: CollectionKey): Promise<any[]> {
  const entries = await getCollection(name);
  return entries.map((e) => ({ id: e.id, body: e.body, ...e.data }));
}

const currentDay = () => process.env.WORKBENCH_TODAY ?? todayIn();

async function load(today: string): Promise<{ ds: Dataset; d: Derived }> {
  const names = Object.keys(COLLECTIONS) as CollectionName[];
  const raw = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await all(n)]))) as Record<CollectionName, any[]>;
  const ds = withCommitDates(toDataset(raw));

  const errors = checkReferences(ds, (f) => existsSync(`public/${f}`));
  if (errors.length) throw new Error(`内容引用错误：\n${errors.join('\n')}`);

  return { ds, d: derive(ds, today) };
}

export function getData() {
  // WORKBENCH_TODAY 只用于截图和调试，正常用新加坡当天日期
  const day = currentDay();
  const fresh = cache && cache.day === day && (import.meta.env.PROD || Date.now() - cache.at < DEV_REUSE_MS);
  if (!fresh) cache = { day, at: Date.now(), data: load(day) };
  return cache!.data;
}
