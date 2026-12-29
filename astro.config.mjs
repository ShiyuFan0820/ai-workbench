// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';
import { satteri } from '@astrojs/markdown-satteri';
import { mdSections } from './src/lib/md-sections.mjs';

export default defineConfig({
  output: 'static',
  devToolbar: { enabled: false },
  // 按日期变化的部分（首页、任务池）用 Preact：构建时按构建日期渲染，浏览器打开时按当天重算
  integrations: [preact()],
  markdown: {
    // 正文按二级标题拆成卡片
    processor: satteri({ hastPlugins: [mdSections] }),
    // mermaid 代码块不做语法高亮，交给浏览器端的 Mermaid 渲染
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid'] },
  },
  vite: { plugins: [tailwindcss()] },
});
