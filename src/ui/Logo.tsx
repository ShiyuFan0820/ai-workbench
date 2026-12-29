// 客户 logo 小块：有图用图，没有用字母色块。Astro 页面和 Preact 组件都用它。
import { logoOf } from '../lib/logos.ts';

export function Logo({ owner, name, size }: { owner: string; name?: string; size?: 'sm' | 'lg' }) {
  const l = logoOf(owner, name);
  const cls = ['logo', size, l.src && 'img', l.dark && 'dk', l.neutral && 'neutral'].filter(Boolean).join(' ');
  return (
    <span class={cls} aria-hidden="true">
      {l.src ? <img src={l.src} alt="" loading="lazy" decoding="async" /> : l.text}
    </span>
  );
}
