// Sätteri hast 插件：把 Markdown 正文按二级标题拆成 <section class="md-sec" data-title="标题">，
// 页面就能把每一段做成一张卡片，并按标题排序（如项目页 §9 的 8 段顺序）。
// 第一个二级标题之前的内容放进 <section class="md-loose">。
// 同时把 ```mermaid 流程图换成构建时生成的现代流程图（见 workflow.mjs）。
import { renderWorkflow } from './workflow.mjs';
function text(node) {
  if (node.type === 'text') return node.value;
  return (node.children ?? []).map(text).join('');
}

export const mdSections = {
  name: 'md-sections',
  after(root, ctx) {
    const out = [];
    let current = null;
    for (let node of root.children) {
      const code = node.type === 'element' && node.tagName === 'pre' ? node.children?.find((c) => c.type === 'element' && c.tagName === 'code') : null;
      const cls = code?.properties?.className;
      if (code && (Array.isArray(cls) ? cls : [cls]).includes('language-mermaid')) {
        const html = renderWorkflow(text(code));
        if (html) node = { type: 'raw', value: html };
      }
      if (node.type === 'element' && node.tagName === 'h2') {
        current = {
          type: 'element',
          tagName: 'section',
          properties: { className: ['md-sec'], dataTitle: text(node).trim() },
          children: [node],
        };
        out.push(current);
      } else if (current) {
        current.children.push(node);
      } else if (node.type === 'text' && !node.value.trim()) {
        out.push(node);
      } else {
        current = { type: 'element', tagName: 'section', properties: { className: ['md-loose'] }, children: [node] };
        out.push(current);
      }
    }
    ctx.replaceNode(root, { type: 'root', children: out });
  },
};
