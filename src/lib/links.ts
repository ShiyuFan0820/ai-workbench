// 把文件地址（见 schema.ts 的 href）变成可点的链接。
export type LinkKind = 'web' | 'repo' | 'doc' | 'local';

/** 本地打开器的网址（tools/local-opener 安装后可用） */
export const localHref = (path: string, action: 'open' | 'reveal' = 'open') => `workbench-open://${action}?path=${encodeURIComponent(path)}`;

export function resolveHref(h: string): { kind: LinkKind; url: string } {
  if (h.startsWith('~/')) return { kind: 'local', url: localHref(h) };
  if (h.startsWith('files/')) return { kind: 'repo', url: `/${h}` };
  if (h.startsWith('docs/')) return { kind: 'doc', url: `/${h}/` };
  return { kind: 'web', url: h };
}

/** 文件名扩展名，用来显示类型标签 */
export function extOf(h: string): string {
  const m = h.replace(/\/$/, '').match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : '';
}
