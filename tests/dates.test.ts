import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addWorkingDays, daysBetween, isWorkingDay, startOfWeek, todayIn, weekday } from '../src/lib/dates.ts';

// 2026-10-26 是周一
test('周一到周五是工作日，周末不是', () => {
  assert.equal(weekday('2026-10-26'), 1);
  assert.ok(isWorkingDay('2026-10-30'));
  assert.ok(!isWorkingDay('2026-10-31'));
  assert.ok(!isWorkingDay('2026-11-01'));
});

test('往前数工作日会跳过周末', () => {
  assert.equal(addWorkingDays('2026-10-28', -3), '2026-10-23'); // 周三往前 3 个工作日 = 上周五
  assert.equal(addWorkingDays('2026-11-02', -1), '2026-10-30'); // 周一往前 1 个 = 周五
  assert.equal(addWorkingDays('2026-10-30', 1), '2026-11-02'); // 周五往后 1 个 = 下周一
  assert.equal(addWorkingDays('2026-10-31', -1), '2026-10-30'); // 从周六往前 1 个 = 周五
  assert.equal(addWorkingDays('2026-10-28', 0), '2026-10-28');
});

test('新加坡公共假日（含周日的补假）不是工作日', () => {
  assert.equal(weekday('2026-11-09'), 1);
  assert.ok(!isWorkingDay('2026-11-09')); // 屠妖节 11/8 周日 → 11/9 周一补假
  assert.ok(!isWorkingDay('2026-06-01')); // 卫塞节补假
  assert.ok(!isWorkingDay('2026-08-10')); // 国庆日补假
  assert.ok(!isWorkingDay('2026-12-25'));
  assert.ok(!isWorkingDay('2027-02-08')); // 春节第二天 2/7 周日 → 2/8 补假
  assert.ok(isWorkingDay('2026-11-10'));
});

test('数工作日会跳过公共假日', () => {
  assert.equal(addWorkingDays('2026-11-06', 1), '2026-11-10'); // 周五往后 1 个：跳过周末和 11/9 补假
  assert.equal(addWorkingDays('2026-11-10', -1), '2026-11-06');
  assert.equal(addWorkingDays('2026-04-06', -1), '2026-04-02'); // 跳过耶稣受难日
  assert.equal(addWorkingDays('2026-11-12', -3), '2026-11-06');
});

test('自然日差和跨月', () => {
  assert.equal(daysBetween('2026-10-26', '2026-11-25'), 30);
  assert.equal(daysBetween('2026-10-26', '2026-10-26'), 0);
  assert.equal(daysBetween('2026-10-27', '2026-10-26'), -1);
});

test('一周从周一开始，周日属于上一周', () => {
  assert.equal(startOfWeek('2026-10-26'), '2026-10-26');
  assert.equal(startOfWeek('2026-10-30'), '2026-10-26');
  assert.equal(startOfWeek('2026-11-01'), '2026-10-26');
});

test('"今天"按新加坡时间算', () => {
  // UTC 10-25 16:30 = 新加坡 10-26 00:30
  assert.equal(todayIn(new Date('2026-10-25T16:30:00Z')), '2026-10-26');
  assert.equal(todayIn(new Date('2026-10-25T15:59:00Z')), '2026-10-25');
});
