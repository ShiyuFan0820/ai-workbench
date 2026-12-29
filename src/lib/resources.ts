// 资源的排序和分类链接（spec §11）。
import type { ResourceUse } from './rules.ts';
import { RESOURCE_CATEGORIES } from './enums.ts';
import type { Resource } from './schema.ts';

export const CATEGORY_SLUG: Record<(typeof RESOURCE_CATEGORIES)[number], string> = {
  演示: 'demo',
  话术与口径: 'pitch',
  实施与开发: 'build',
  方法与模板: 'methods',
  学习: 'learning',
};

/** 置顶 → 最近使用 → 用过的次数（没用过的排最后） */
export function sortResources(list: Resource[], use: Record<string, ResourceUse>): Resource[] {
  const key = (r: Resource) => use[r.id]?.lastUsed ?? '';
  const n = (r: Resource) => use[r.id]?.count ?? 0;
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || key(b).localeCompare(key(a)) || n(b) - n(a) || a.title.localeCompare(b.title, 'zh'));
}

/** Google Drive 文件链接 → 可嵌入的预览地址 */
export function drivePreview(link?: string): string | undefined {
  const m = link?.match(/^https:\/\/drive\.google\.com\/file\/d\/([^/]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : undefined;
}

/** 仓库内文件在站点上的地址 */
export function linkHref(link?: string): string | undefined {
  if (!link) return undefined;
  if (/^https?:\/\//.test(link)) return link;
  return link.startsWith('docs/') ? `/${link}/` : `/${link.replace(/^\//, '')}`;
}
