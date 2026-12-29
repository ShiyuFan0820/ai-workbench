// 跨文件引用检查：各处引用的 id 必须存在。
// schema 只能检查单个文件，这里补上文件之间的关系。
import type { Dataset } from './schema.ts';
import { INTERNAL, PERSONAL } from './enums.ts';

/** fileExists 用来检查仓库内文件（相对 public/），不传就跳过 */
export function checkReferences(ds: Dataset, fileExists?: (path: string) => boolean): string[] {
  const ids = {
    clients: new Set(ds.clients.map((c) => c.id)),
    projects: new Set(ds.projects.map((p) => p.id)),
    resources: new Set(ds.resources.map((r) => r.id)),
    logs: new Set(ds.logs.map((l) => l.id)),
    achievements: new Set(ds.achievements.map((a) => a.id)),
    cases: new Set(ds.cases.map((c) => c.id)),
    docs: new Set(ds.docs.map((d) => d.id)),
  };
  const errors: string[] = [];
  const need = (kind: keyof typeof ids, id: string | undefined, where: string) => {
    if (id && !ids[kind].has(id)) errors.push(`${where}: 找不到 ${kind}/${id}`);
  };
  const local = (path: string | undefined, where: string) => {
    if (fileExists && path && !/^https?:\/\//.test(path) && !fileExists(path.replace(/^\//, ''))) {
      errors.push(`${where}: public/${path.replace(/^\//, '')} 不存在`);
    }
  };

  // §18.1：任务只挂项目（或 internal / personal），节点必须属于这个项目
  for (const t of ds.tasks) {
    const special = t.project === INTERNAL || t.project === PERSONAL;
    if (!special) need('projects', t.project, `tasks/${t.id}.project`);
    t.resources.forEach((id) => need('resources', id, `tasks/${t.id}.resources`));
    if (!t.milestone) continue;
    const p = ds.projects.find((x) => x.id === t.project);
    if (special) errors.push(`tasks/${t.id}.milestone: ${t.project} 没有节点，删掉 milestone 或改挂到具体项目`);
    else if (p && !p.milestones.some((m) => m.id === t.milestone)) errors.push(`tasks/${t.id}.milestone: 项目 ${t.project} 里没有节点 ${t.milestone}`);
  }
  // 文件地址：仓库文件要存在，文档页要存在；本机路径和网址不检查（构建机上没有你的电脑）
  const target = (h: string | undefined, where: string) => {
    if (!h) return;
    if (h.startsWith('docs/')) need('docs', h.slice(5), where);
    else if (h.startsWith('files/')) local(h, where);
  };
  for (const p of ds.projects) {
    if (p.client !== INTERNAL) need('clients', p.client, `projects/${p.id}.client`);
    p.files.forEach((f, i) => target(f.href, `projects/${p.id}.files[${i}]`));
    p.resources.forEach((id) => need('resources', id, `projects/${p.id}.resources`));
  }
  for (const a of ds.achievements) a.evidence.forEach((e, i) => target(e.url, `achievements/${a.id}.evidence[${i}]`));
  for (const doc of ds.docs) {
    need('projects', doc.project, `docs/${doc.id}.project`);
    need('clients', doc.client, `docs/${doc.id}.client`);
  }
  for (const r of ds.resources) {
    need('projects', r.source_project, `resources/${r.id}.source_project`);
    if (r.link?.startsWith('docs/')) target(r.link, `resources/${r.id}.link`);
    else local(r.link, `resources/${r.id}.link`);
    local(r.thumbnail, `resources/${r.id}.thumbnail`);
  }
  for (const a of ds.achievements) need('projects', a.project, `achievements/${a.id}.project`);
  for (const c of ds.cases) need('projects', c.project, `cases/${c.id}.project`);
  for (const s of ds.skills) {
    for (const [skill, v] of Object.entries(s.scores)) {
      for (const ref of v?.evidence ?? []) {
        const m = ref.match(/^(project|log|achievement|case):(.+)$/);
        if (!m) continue;
        const kind = ({ project: 'projects', log: 'logs', achievement: 'achievements', case: 'cases' } as const)[m[1] as 'project'];
        need(kind, m[2], `skills/${s.id}.scores.${skill}.evidence`);
      }
    }
  }
  for (const l of ds.logs) {
    l.clients.forEach((id) => need('clients', id, `log/${l.id}.clients`));
    l.projects.forEach((id) => need('projects', id, `log/${l.id}.projects`));
    l.resources.forEach((id) => need('resources', id, `log/${l.id}.resources`));
  }
  const months = new Map<string, number[]>();
  for (const f of ds.focus) {
    months.set(f.month, [...(months.get(f.month) ?? []), f.no]);
    f.projects.forEach((id) => need('projects', id, `focus/${f.id}.projects`));
    f.resources.forEach((id) => need('resources', id, `focus/${f.id}.resources`));
  }
  for (const [m, nos] of months) {
    if (new Set(nos).size !== nos.length) errors.push(`focus/${m}: 编号重复`);
  }
  return errors;
}
