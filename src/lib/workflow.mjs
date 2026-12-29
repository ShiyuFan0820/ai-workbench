// 把正文里的 ```mermaid flowchart 渲染成现代风格的流程图（构建时生成 HTML + SVG，不需要浏览器端库）。
// 只支持常用子集：节点形状、--> 连线、|标签|。遇到不支持的写法返回 null，交给浏览器端 Mermaid 兜底。
//
// 节点类型（决定颜色和图标）：
//   ([文字])  输入 / 输出      [[文字]]  AI Agent     [(文字)]  系统 / 数据
//   ((文字))  人工              {文字}    判断          [文字]    普通步骤（按关键词自动识别类型）

const KINDS = {
  io: { zh: '输入 / 输出', en: 'Input / Output', color: 'var(--c-project)', icon: '<path d="M4 12h12M12 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  agent: { zh: 'AI Agent', en: 'AI Agent', color: 'var(--c-task)', icon: '<path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z" fill="currentColor"/>' },
  system: { zh: '系统', en: 'System', color: 'var(--c-resource)', icon: '<ellipse cx="12" cy="6" rx="7" ry="3" fill="currentColor"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" fill="currentColor" opacity=".55"/>' },
  human: { zh: '人工', en: 'Human', color: 'var(--c-client)', icon: '<circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" fill="currentColor"/>' },
  decision: { zh: '判断', en: 'Decision', color: 'var(--purple)', icon: '<path d="M12 3v6M12 9l-6 6M12 9l6 6M6 15v5M18 15v5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  step: { zh: '步骤', en: 'Step', color: 'var(--text-2)', icon: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/>' },
};

const SHAPES = [
  [/^\(\[(.*)\]\)$/, 'io'],
  [/^\[\[(.*)\]\]$/, 'agent'],
  [/^\[\((.*)\)\]$/, 'system'],
  [/^\(\((.*)\)\)$/, 'human'],
  [/^\{\{(.*)\}\}$/, 'decision'],
  [/^\{(.*)\}$/, 'decision'],
  [/^\[(.*)\]$/, null],
  [/^\((.*)\)$/, null],
  [/^>(.*)\]$/, null],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clean = (s) => s.trim().replace(/^"(.*)"$/, '$1').replace(/<br\s*\/?>/gi, ' ').trim();

function guessKind(label) {
  if (/agent|\bAI\b|智能|模型|LLM|GPT|OCR|识别|解析/i.test(label)) return 'agent';
  if (/人工|复核|审批|审核人|确认|主管|经理|用户|客户|组长|销售/.test(label)) return 'human';
  if (/ERP|系统|数据库|接口|API|过账|凭证|入库|存储/i.test(label)) return 'system';
  return null;
}

const NODE = String.raw`([A-Za-z0-9_一-龥-]+)\s*(\(\[.*?\]\)|\[\[.*?\]\]|\[\(.*?\)\]|\(\(.*?\)\)|\{\{.*?\}\}|\{.*?\}|\[.*?\]|\(.*?\)|>.*?\])?`;
const EDGE = String.raw`\s*(?:-->|---|-\.->|==>|--\s*([^-|>][^>]*?)\s*-->)\s*(?:\|([^|]*)\|)?\s*`;

export function parseFlowchart(src) {
  const lines = src.split(/\n|;/).map((l) => l.trim()).filter((l) => l && !l.startsWith('%%'));
  if (!lines.length || !/^(flowchart|graph)\s+(LR|RL|TD|TB|BT)\b/.test(lines[0])) return null;
  const nodes = new Map();
  const edges = [];
  const touch = (id, shape) => {
    if (!nodes.has(id)) nodes.set(id, { id, label: id, kind: null, order: nodes.size });
    if (shape) {
      const n = nodes.get(id);
      for (const [re, kind] of SHAPES) {
        const m = shape.match(re);
        if (m) {
          n.label = clean(m[1]);
          n.kind = kind;
          break;
        }
      }
    }
  };
  for (const line of lines.slice(1)) {
    if (/^(classDef|class|style|linkStyle|click|subgraph|end|direction)\b/.test(line)) continue;
    if (/\s&\s/.test(line)) return null;
    const re = new RegExp(`^${NODE}(?:${EDGE}${NODE})*$`);
    if (!re.test(line)) return null;
    const tokens = [];
    let m;
    const nodeRe = new RegExp(`^${NODE}`);
    const edgeRe = new RegExp(`^${EDGE}`);
    let rest = line;
    let expectNode = true;
    while (rest.length) {
      if (expectNode) {
        m = rest.match(nodeRe);
        if (!m) return null;
        tokens.push({ node: m[1], shape: m[2] });
      } else {
        m = rest.match(edgeRe);
        if (!m) return null;
        tokens.push({ edge: true, label: clean(m[2] ?? m[1] ?? '') });
      }
      rest = rest.slice(m[0].length);
      expectNode = !expectNode;
    }
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].node) touch(tokens[i].node, tokens[i].shape);
    }
    for (let i = 1; i < tokens.length; i += 2) {
      edges.push({ from: tokens[i - 1].node, to: tokens[i + 1].node, label: tokens[i].label });
    }
  }
  if (!nodes.size) return null;
  for (const n of nodes.values()) {
    n.kind ??= guessKind(n.label);
    if (!n.kind) {
      const hasIn = edges.some((e) => e.to === n.id);
      const hasOut = edges.some((e) => e.from === n.id);
      n.kind = !hasIn || !hasOut ? 'io' : 'step';
    }
  }
  return { nodes: [...nodes.values()], edges };
}

/** 分层（最长路径），有环返回 null */
function layout(g) {
  const parents = new Map(g.nodes.map((n) => [n.id, []]));
  for (const e of g.edges) parents.get(e.to).push(e.from);
  const layer = new Map();
  const visiting = new Set();
  const depth = (id) => {
    if (layer.has(id)) return layer.get(id);
    if (visiting.has(id)) throw new Error('cycle');
    visiting.add(id);
    const d = Math.max(-1, ...parents.get(id).map(depth)) + 1;
    visiting.delete(id);
    layer.set(id, d);
    return d;
  };
  try {
    g.nodes.forEach((n) => depth(n.id));
  } catch {
    return null;
  }
  const layers = [];
  for (const n of g.nodes) (layers[layer.get(n.id)] ??= []).push(n);
  // 每层按父节点位置排，并尽量和父节点对齐
  const pos = new Map();
  layers.forEach((nodes, li) => {
    // 没有父节点的（起点）按出现顺序紧挨着排；有父节点的对齐父节点的平均位置
    let rootIndex = 0;
    const want = [...nodes]
      .sort((a, b) => a.order - b.order)
      .map((n) => {
        const ps = parents.get(n.id).map((p) => pos.get(p));
        return { n, w: ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : rootIndex++ };
      });
    want.sort((a, b) => a.w - b.w || a.n.order - b.n.order);
    const got = [];
    want.forEach((x, i) => got.push(i === 0 ? x.w : Math.max(x.w, got[i - 1] + 1)));
    const shift = want.reduce((s, x) => s + x.w, 0) / want.length - got.reduce((s, x) => s + x, 0) / got.length;
    want.forEach((x, i) => pos.set(x.n.id, got[i] + shift));
  });
  const min = Math.min(...pos.values());
  for (const [k, v] of pos) pos.set(k, v - min);
  return { layer, pos, layers: layers.length, rows: Math.max(...pos.values()) + 1 };
}

const SIZE = {
  lr: { W: 128, H: 66, GX: 26, GY: 18 },
  tb: { W: 138, H: 60, GX: 14, GY: 38 },
};

function render(g, l, dir) {
  const LR = dir === 'lr';
  const { W, H, GX, GY } = LR ? SIZE.lr : SIZE.tb;
  const at = (n) => {
    const a = l.layer.get(n.id);
    const b = l.pos.get(n.id);
    return LR ? { x: a * (W + GX), y: b * (H + GY) } : { x: b * (W + GX), y: a * (H + GY) };
  };
  const width = LR ? l.layers * W + (l.layers - 1) * GX : l.rows * W + (l.rows - 1) * GX;
  const height = LR ? l.rows * H + (l.rows - 1) * GY : l.layers * H + (l.layers - 1) * GY;
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const paths = g.edges
    .map((e, i) => {
      const a = at(byId.get(e.from));
      const b = at(byId.get(e.to));
      const [x1, y1, x2, y2] = LR ? [a.x + W, a.y + H / 2, b.x - 4, b.y + H / 2] : [a.x + W / 2, a.y + H, b.x + W / 2, b.y - 4];
      const d = LR
        ? `M${x1},${y1} C${x1 + GX / 2},${y1} ${x2 - GX / 2},${y2} ${x2},${y2}`
        : `M${x1},${y1} C${x1},${y1 + GY / 2} ${x2},${y2 - GY / 2} ${x2},${y2}`;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const label = e.label
        ? `<span class="wf-elabel" style="left:${mx}px;top:${my}px">${esc(e.label)}</span>`
        : '';
      return { svg: `<path d="${d}" class="wf-edge" style="animation-delay:${(i * 0.15).toFixed(2)}s" marker-end="url(#wf-arrow)"/>`, label };
    });
  const nodes = g.nodes
    .map((n) => {
      const p = at(n);
      const k = KINDS[n.kind];
      return `<div class="wf-node wf-${n.kind}" style="left:${p.x}px;top:${p.y}px;width:${W}px;height:${H}px;--k:${k.color}">
<span class="wf-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${k.icon}</svg></span>
<span class="wf-tx"><span class="wf-kind"><span class="t-zh">${k.zh}</span><span class="t-en">${k.en}</span></span><span class="wf-label">${esc(n.label)}</span></span></div>`;
    })
    .join('');
  return `<div class="wf-canvas wf-${dir}" style="width:${width}px;height:${height}px">
<svg class="wf-lines" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
<defs><marker id="wf-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L8 5L1 9" fill="none" stroke="var(--text-3)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
${paths.map((p) => p.svg).join('')}</svg>${paths.map((p) => p.label).join('')}${nodes}</div>`;
}

/** 返回流程图 HTML；不支持时返回 null */
export function renderWorkflow(src) {
  const g = parseFlowchart(src);
  if (!g) return null;
  const l = layout(g);
  if (!l) return null;
  const used = [...new Set(g.nodes.map((n) => n.kind))];
  const legend = used
    .map((k) => `<span class="wf-chip" style="--k:${KINDS[k].color}"><i></i><span class="t-zh">${KINDS[k].zh}</span><span class="t-en">${KINDS[k].en}</span></span>`)
    .join('');
  return `<figure class="wf" data-lr-width="${l.layers * SIZE.lr.W + (l.layers - 1) * SIZE.lr.GX}">
<div class="wf-scroll">${render(g, l, 'lr')}${render(g, l, 'tb')}</div>
<figcaption class="wf-legend">${legend}</figcaption></figure>`;
}
