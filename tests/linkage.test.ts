import { test } from 'node:test';
import assert from 'node:assert/strict';
import { focusLinkReminders, focusPath, focusProgress } from '../src/lib/linkage.ts';
import { focusSchema, type Focus } from '../src/lib/schema.ts';
import { checkReferences } from '../src/lib/integrity.ts';
import { dataset, resource } from './helpers.ts';

const focus = (no: number, x: Record<string, unknown> = {}): Focus => ({ id: `2026-11-${no}`, body: '', ...focusSchema.parse({ month: '2026-11', no, title: `重点 ${no}`, ...x }) });
const at = (times: Record<string, number | 'dirty'>) => (path: string) => times[path];
const LIB = 'content/resources/ai-scene-library.md';

test('联动提醒：关联资源的提交晚于重点文件，提醒核对进度', () => {
  const f = focus(3, { target: 4, current: 0, unit: '张', resources: ['ai-scene-library'] });
  const r = focusLinkReminders([f], '2026-11', at({ [focusPath(f.id)]: 100, [LIB]: 200 }));
  assert.equal(r.length, 1);
  assert.equal(r[0].no, 3);
  assert.equal(r[0].progress, '0/4 张');
  assert.deepEqual(r[0].changed, [{ kind: 'resources', id: 'ai-scene-library', at: 200 }]);
});

test('联动提醒：重点文件之后更新过（或同一次提交）就不提醒', () => {
  const f = focus(3, { resources: ['ai-scene-library'] });
  assert.deepEqual(focusLinkReminders([f], '2026-11', at({ [focusPath(f.id)]: 300, [LIB]: 200 })), []);
  assert.deepEqual(focusLinkReminders([f], '2026-11', at({ [focusPath(f.id)]: 200, [LIB]: 200 })), []);
});

test('联动提醒：这次改了关联内容但没动重点文件，提醒；两个都改了不提醒', () => {
  const f = focus(2, { projects: ['internal-hr-attendance'] });
  const p = 'content/projects/internal-hr-attendance.md';
  const r = focusLinkReminders([f], '2026-11', at({ [focusPath(f.id)]: 100, [p]: 'dirty' }));
  assert.deepEqual(r[0].changed, [{ kind: 'projects', id: 'internal-hr-attendance', at: 'dirty' }]);
  assert.deepEqual(focusLinkReminders([f], '2026-11', at({ [focusPath(f.id)]: 'dirty', [p]: 'dirty' })), []);
});

test('联动提醒：只看本月、进行中的重点；没有关联的不提醒', () => {
  const times = at({ 'content/growth/focus/2026-11-1.md': 100, 'content/growth/focus/2026-11-2.md': 100, 'content/growth/focus/2026-11-3.md': 100, [LIB]: 200 });
  const done = focus(1, { status: '已完成', resources: ['ai-scene-library'] });
  const none = focus(2);
  const live = focus(3, { resources: ['ai-scene-library'] });
  assert.deepEqual(focusLinkReminders([done, none, live], '2026-11', times).map((r) => r.no), [3]);
  assert.deepEqual(focusLinkReminders([live], '2026-12', times), []);
});

test('重点进度的写法：数量、百分比、没设目标', () => {
  assert.equal(focusProgress({ target: 4, current: 5, unit: '张' }), '5/4 张');
  assert.equal(focusProgress({ target: 100, current: 40, unit: '%' }), '40%');
  assert.equal(focusProgress({}), '没有设目标数字');
});

test('重点关联的项目 / 资源必须存在', () => {
  const ds = dataset({ resources: [resource('ai-scene-library', { title: 'AI 场景库', category: '学习', tags: ['AI 学习'], summary: 's' })], focus: [focus(3, { resources: ['ai-scene-library', 'no-such'], projects: ['gone'] })] });
  assert.deepEqual(checkReferences(ds), ['focus/2026-11-3.projects: 找不到 projects/gone', 'focus/2026-11-3.resources: 找不到 resources/no-such']);
});
