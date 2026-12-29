// 客户 logo（2026-12-14 定）：有图的用 public/logos/ 里的图，没有的用字母色块。
// 没有图就自动用名字的第一个字。
import { INTERNAL, PERSONAL } from './enums.ts';

/** 客户 id → 图片文件；dark = 白色 logo，要放在深色底上 */
const FILES: Record<string, { file: string; dark?: boolean }> = {
  // 例：'acme': { file: 'acme.png' },  图放 public/logos/
};

export interface LogoInfo {
  src?: string;
  dark?: boolean;
  /** 没有图时显示的字 */
  text: string;
  /** 内部、个人：灰紫色块 */
  neutral?: boolean;
}

/** owner：客户 id、internal 或 personal；name：客户名（取第一个字做色块） */
export function logoOf(owner: string, name?: string): LogoInfo {
  if (owner === INTERNAL) return { text: 'I', neutral: true };
  if (owner === PERSONAL) return { text: 'P', neutral: true };
  const f = FILES[owner];
  const text = (name ?? owner).trim().charAt(0).toUpperCase();
  return f ? { src: `/logos/${f.file}`, dark: f.dark, text } : { text };
}
