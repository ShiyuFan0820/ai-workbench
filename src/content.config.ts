import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { COLLECTIONS as C } from './lib/collections.ts';

// 内容放在仓库根目录 content/ 下，文件名（去掉 .md）就是 id。目录和 schema 见 src/lib/collections.ts。
const md = (dir: string) => glob({ pattern: '**/*.md', base: `./content/${dir}` });

export const collections = {
  tasks: defineCollection({ loader: md(C.tasks.dir), schema: C.tasks.schema }),
  clients: defineCollection({ loader: md(C.clients.dir), schema: C.clients.schema }),
  projects: defineCollection({ loader: md(C.projects.dir), schema: C.projects.schema }),
  resources: defineCollection({ loader: md(C.resources.dir), schema: C.resources.schema }),
  milestones: defineCollection({ loader: md(C.milestones.dir), schema: C.milestones.schema }),
  focus: defineCollection({ loader: md(C.focus.dir), schema: C.focus.schema }),
  skills: defineCollection({ loader: md(C.skills.dir), schema: C.skills.schema }),
  achievements: defineCollection({ loader: md(C.achievements.dir), schema: C.achievements.schema }),
  cases: defineCollection({ loader: md(C.cases.dir), schema: C.cases.schema }),
  reviews: defineCollection({ loader: md(C.reviews.dir), schema: C.reviews.schema }),
  logs: defineCollection({ loader: md(C.logs.dir), schema: C.logs.schema }),
  docs: defineCollection({ loader: md(C.docs.dir), schema: C.docs.schema }),
};
