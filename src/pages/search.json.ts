// 搜索索引（Cmd/Ctrl+K 用）：所有内容的标题、副标题和正文纯文本。
// 构建时生成 /search.json；本地服务下每次请求都按最新内容生成。
import type { APIRoute } from 'astro';
import { getData } from '../lib/data';
import { nameMaps } from '../lib/view';

export interface SearchEntry {
  /** 类型：任务 / 客户 / 项目 / 资源 / 文档 / 记录 / 成就 */
  k: string;
  t: string;
  /** 副标题：客户、项目、摘要等 */
  s?: string;
  u: string;
  /** 正文纯文本 */
  b?: string;
}

const BODY_MAX = 6000;

/** Markdown → 纯文本：去掉代码块、图片、链接地址和标记符号 */
function plain(md = ''): string | undefined {
  const text = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^[#>\-*+|\s]+|[*_`~|]/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? text.slice(0, BODY_MAX) : undefined;
}

export const GET: APIRoute = async () => {
  const { ds, d } = await getData();
  const names = nameMaps(ds);
  const ctx = (t: { project?: string; client?: string }) => (t.project ? names.projectLabel(t.project) : t.client ? names.clientOf(t.client) : undefined);
  const statusOf = (id: string) => d.clientStatus[id];
  const entries: SearchEntry[] = [
    ...ds.tasks.map((t) => ({ k: '任务', t: t.title, s: [names.taskContext(t), t.status, t.due && `due ${t.due}`].filter(Boolean).join(' · '), u: `/tasks/${t.id}/`, b: plain(t.body) })),
    ...ds.clients.map((c) => ({ k: '客户', t: c.name, s: [c.industry, statusOf(c.id), c.next_step].filter(Boolean).join(' · '), u: `/clients/${c.id}/`, b: plain(c.body) })),
    ...ds.projects.map((p) => ({ k: '项目', t: p.title, s: [names.ownerOf(p), p.stage, p.status].filter(Boolean).join(' · '), u: `/projects/${p.id}/`, b: plain(p.body) })),
    ...ds.resources.map((r) => ({ k: '资源', t: r.title, s: [r.category, r.summary].filter(Boolean).join(' · '), u: `/resources/${r.id}/`, b: plain(`${r.tags.join(' ')} ${r.body ?? ''}`) })),
    ...ds.docs.map((d) => ({ k: '文档', t: d.title, s: ctx(d), u: `/docs/${d.id}/`, b: plain(d.body) })),
    ...ds.logs.map((l) => ({ k: '记录', t: `${l.type === '日' ? '日记录' : '周记录'} ${l.date}`, u: `/log/${l.id}/`, b: plain(l.body) })),
    ...ds.achievements.map((a) => ({ k: '成就', t: a.title, s: [a.date, a.type, a.summary].filter(Boolean).join(' · '), u: `/growth/#achievement-${a.id}`, b: plain(a.body) })),
  ];
  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
