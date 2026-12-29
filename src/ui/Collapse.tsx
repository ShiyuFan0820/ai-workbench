// 列表最多显示 limit 条，多出来的收起，下面一个"展开其余 N 项 / 收起"按钮（Preact 版，样式同 components/Collapse.astro）。
import { toChildArray, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

export function Collapse({ limit = 5, class: cls, children }: { limit?: number; class?: string; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const items = toChildArray(children);
  const extra = items.length - limit;
  return (
    <>
      <div class={cls}>{open || extra <= 0 ? items : items.slice(0, limit)}</div>
      {extra > 0 && (
        <button type="button" class="collapse-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? (
            <>
              <span class="t-zh">收起</span>
              <span class="t-en">Show less</span>
            </>
          ) : (
            <>
              <span class="t-zh">展开其余 {extra} 项</span>
              <span class="t-en">Show {extra} more</span>
            </>
          )}
        </button>
      )}
    </>
  );
}
