// 首页和任务池在浏览器里按当天重算时需要的数据：只留规则（rules.ts）和这两页用得到的字段，正文基本都去掉，页面小一些。
import type { Dataset } from './schema.ts';
import { QA_TAG } from './enums.ts';

export function forBrowser(ds: Dataset): Dataset {
  const noBody = <T extends { body?: string }>({ body: _, ...rest }: T) => rest as T;
  return {
    // 任务卡片会显示正文备注
    tasks: ds.tasks,
    clients: ds.clients.map(noBody),
    projects: ds.projects.map((p) => ({ ...noBody(p), files: [] })),
    // "Q&A 待补"要看 Q&A 资源的正文
    resources: ds.resources.map((r) => (r.tags.includes(QA_TAG) ? r : noBody(r))),
    focus: ds.focus.map(noBody),
    achievements: ds.achievements.map(noBody),
    logs: ds.logs.map(noBody),
    milestones: [],
    skills: [],
    cases: [],
    reviews: [],
    docs: [],
  };
}
