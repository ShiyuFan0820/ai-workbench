// 测试用的小工具：按 schema 补默认值造条目，拼一个最小的 Dataset。
import {
  achievementSchema,
  clientSchema,
  logSchema,
  projectSchema,
  resourceSchema,
  taskSchema,
  type Dataset,
} from '../src/lib/schema.ts';

type Input = Record<string, unknown>;
const make = (schema: { parse: (x: unknown) => any }) => (id: string, x: Input, body = '') => ({ id, body, ...schema.parse(x) });

const makeTask = make(taskSchema);
/** created、project 是必填项，测试里给默认值（project 默认 internal） */
export const task = (id: string, x: Input, body = '') => makeTask(id, { created: '2026-10-01', project: 'internal', ...x }, body);
export const client = make(clientSchema);
const makeProject = make(projectSchema);
/** kind 由 client 推出（internal → 内部项目，purpose 默认"其他"），测试里少写两项 */
export const project = (id: string, x: Input, body = '') =>
  makeProject(id, { kind: x.client === 'internal' ? 'internal' : 'client', ...(x.client === 'internal' ? { purpose: '其他' } : {}), ...x }, body);
export const log = make(logSchema);
export const achievement = make(achievementSchema);
export const resource = make(resourceSchema);

export function dataset(parts: Partial<Dataset> = {}): Dataset {
  return {
    tasks: [],
    clients: [],
    projects: [],
    resources: [],
    milestones: [],
    focus: [],
    skills: [],
    achievements: [],
    cases: [],
    reviews: [],
    logs: [],
    docs: [],
    ...parts,
  };
}

export const m = (value: number, source = '客户提供') => ({ value, source });
