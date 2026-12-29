// 双语文字（Preact 版，和 components/T.astro 输出一样）：两种语言都输出，CSS 按 data-lang 显示一种。
import type { L } from '../i18n/index.ts';

export function T({ zh, en, v }: { zh?: string; en?: string; v?: L | string | number }) {
  const val = v !== undefined ? (typeof v === 'object' ? v : { zh: String(v), en: String(v) }) : { zh: zh ?? '', en: en ?? zh ?? '' };
  if (val.zh === val.en) return <>{val.zh}</>;
  return (
    <>
      <span class="t-zh">{val.zh}</span>
      <span class="t-en">{val.en}</span>
    </>
  );
}
