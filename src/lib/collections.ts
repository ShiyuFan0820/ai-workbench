// 内容集合一览：目录、schema、读出来以后的排序。
// Astro（src/content.config.ts）和 npm run flags（src/lib/content-fs.ts）共用这一份，保证两边读到的数据一样。
import {
  taskSchema,
  clientSchema,
  projectSchema,
  resourceSchema,
  milestoneSchema,
  focusSchema,
  skillSchema,
  achievementSchema,
  caseSchema,
  reviewSchema,
  logSchema,
  docSchema,
  type Dataset,
} from './schema.ts';

/** 集合名 → content/ 下的目录。文件名（去掉 .md，含子目录）就是 id */
export const COLLECTIONS = {
  tasks: { dir: 'tasks', schema: taskSchema },
  clients: { dir: 'clients', schema: clientSchema },
  projects: { dir: 'projects', schema: projectSchema },
  resources: { dir: 'resources', schema: resourceSchema },
  milestones: { dir: 'growth/milestones', schema: milestoneSchema },
  focus: { dir: 'growth/focus', schema: focusSchema },
  skills: { dir: 'growth/skills', schema: skillSchema },
  achievements: { dir: 'growth/achievements', schema: achievementSchema },
  cases: { dir: 'growth/cases', schema: caseSchema },
  reviews: { dir: 'growth/reviews', schema: reviewSchema },
  logs: { dir: 'log', schema: logSchema },
  docs: { dir: 'docs', schema: docSchema },
} as const;

export type CollectionName = keyof typeof COLLECTIONS;

/** 每个集合的条目（id + body + frontmatter）→ Dataset，顺便统一排序 */
export function toDataset(raw: Record<CollectionName, any[]>): Dataset {
  return {
    ...raw,
    milestones: [...raw.milestones].sort((a, b) => a.due.localeCompare(b.due)),
    skills: [...raw.skills].sort((a, b) => a.month.localeCompare(b.month)),
    achievements: [...raw.achievements].sort((a, b) => b.date.localeCompare(a.date)),
    reviews: [...raw.reviews].sort((a, b) => b.date.localeCompare(a.date)),
    logs: [...raw.logs].sort((a, b) => b.date.localeCompare(a.date)),
  } as Dataset;
}
