import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent } from '../src/lib/content-fs.ts';
import { projectCommitDates } from '../src/lib/git-dates.ts';

test('仓库里的全部内容通过 schema 和引用检查', () => {
  const { errors, files, ds } = loadContent();
  assert.deepEqual(errors, []);
  assert.ok(files > 0);
  assert.ok(ds.tasks.length > 0);
});

test('id 是 content/<集合目录>/ 下去掉 .md 的相对路径', () => {
  const { ds } = loadContent();
  assert.ok(ds.logs.every((l) => /^(daily|weekly)\//.test(l.id)));
  assert.ok(ds.tasks.every((t) => !t.id.endsWith('.md') && !t.id.includes('/')));
});

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'workbench-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('字段不合法、引用不存在都会报出文件和字段', () => {
  const root = fixture({
    'content/tasks/bad-status.md': '---\ntitle: X\nstatus: 搞定\nproject: internal\ncreated: 2026-10-01\n---\n',
    'content/tasks/bad-ref.md': '---\ntitle: Y\nproject: nobody\ncreated: 2026-10-01\n---\n',
  });
  const { errors } = loadContent(root);
  assert.ok(errors.some((e) => e.startsWith('content/tasks/bad-status.md: status')));
  assert.ok(errors.some((e) => e.includes('tasks/bad-ref.project') && e.includes('projects/nobody')));
});

test('§18.1 任务不能写 client、必须有 project；节点必须属于这个项目', () => {
  const root = fixture({
    'content/clients/acme.md': '---\nname: Acme\nindustry: 制造\n---\n',
    'content/projects/p.md': '---\ntitle: P\nkind: client\nclient: acme\nstage: Demo\nmilestones:\n  - { id: demo, title: 演示, date: 2026-11-05, type: demo }\n---\n',
    'content/tasks/has-client.md': '---\ntitle: A\nclient: acme\nproject: p\ncreated: 2026-10-01\n---\n',
    'content/tasks/no-project.md': '---\ntitle: B\ncreated: 2026-10-01\n---\n',
    'content/tasks/wrong-node.md': '---\ntitle: C\nproject: p\nmilestone: quote\ncreated: 2026-10-01\n---\n',
    'content/tasks/personal-node.md': '---\ntitle: D\nproject: personal\nmilestone: demo\ncreated: 2026-10-01\n---\n',
    'content/tasks/ok.md': '---\ntitle: E\nproject: p\nmilestone: demo\ncreated: 2026-10-01\n---\n',
  });
  const { errors } = loadContent(root);
  assert.ok(errors.some((e) => e.startsWith('content/tasks/has-client.md: client') && e.includes('§18.1')));
  assert.ok(errors.some((e) => e.startsWith('content/tasks/no-project.md: project')));
  assert.ok(errors.some((e) => e.includes('tasks/wrong-node.milestone') && e.includes('quote')));
  assert.ok(errors.some((e) => e.includes('tasks/personal-node.milestone')));
  assert.ok(!errors.some((e) => e.includes('tasks/ok')));
});

test('资源"演示"只放可给客户的', () => {
  const root = fixture({
    'content/resources/internal-demo.md': '---\ntitle: 同事版手册\ncategory: 演示\ntags: [Demo]\nsummary: x\n---\n',
    'content/resources/client-demo.md': '---\ntitle: 客户版\ncategory: 演示\ntags: [Demo, 可给客户]\nsummary: x\n---\n',
  });
  const { errors } = loadContent(root);
  assert.ok(errors.some((e) => e.startsWith('content/resources/internal-demo.md: tags')));
  assert.ok(!errors.some((e) => e.includes('client-demo')));
});

test('npm run flags：校验失败时退出码 1 且不写文件；成功时写 flags.json', () => {
  const script = join(process.cwd(), 'scripts/flags.ts');
  const bad = fixture({ 'content/tasks/x.md': '---\ntitle: X\n---\n' });
  assert.throws(() => execFileSync('node', [script, '--date', '2026-10-26'], { cwd: bad, stdio: 'pipe' }), (e: any) => e.status === 1);

  const good = fixture({
    'content/tasks/x.md': '---\ntitle: 准备演示\ntype: 演示准备\nproject: internal\ndue: 2026-10-30\ncreated: 2026-10-01\n---\n',
  });
  const out = execFileSync('node', [script, '--date', '2026-10-26'], { cwd: good, encoding: 'utf8' });
  assert.match(out, /## 提醒 2026-10-26/);
  const json = JSON.parse(readFileSync(join(good, 'data/flags.json'), 'utf8'));
  assert.equal(json.date, '2026-10-26');
  assert.equal(json.counts.auto_started, 1); // 周五到期的演示准备，周一已经提前进入
  assert.equal(json.daily.auto_started[0].id, 'x');
});

test('§19.1 项目 kind：客户项目要填客户；内部项目 client 写 internal 并写 purpose', () => {
  const root = fixture({
    'content/clients/acme.md': '---\nname: Acme\nindustry: 制造\n---\n',
    'content/projects/no-kind.md': '---\ntitle: A\nclient: acme\nstage: 需求\n---\n',
    'content/projects/client-internal.md': '---\ntitle: B\nkind: client\nclient: internal\nstage: 需求\n---\n',
    'content/projects/no-purpose.md': '---\ntitle: C\nkind: internal\nclient: internal\nstage: 需求\n---\n',
    'content/projects/ok-internal.md': '---\ntitle: D\nkind: internal\nclient: internal\npurpose: 市场活动\nstage: 需求\nfolder: "https://drive.google.com/drive/folders/x"\n---\n',
    'content/projects/ok-client.md': '---\ntitle: E\nkind: client\nclient: acme\nstage: 需求\n---\n',
  });
  const { errors } = loadContent(root);
  assert.ok(errors.some((e) => e.startsWith('content/projects/no-kind.md: kind')));
  assert.ok(errors.some((e) => e.startsWith('content/projects/client-internal.md: client')));
  assert.ok(errors.some((e) => e.startsWith('content/projects/no-purpose.md: purpose')));
  assert.ok(!errors.some((e) => e.includes('ok-internal') || e.includes('ok-client')));
});

test('§19.2 项目文件最后一次提交日期；一次改很多项目文件的批量提交不算', () => {
  const root = fixture({ 'content/projects/a.md': 'a', 'content/projects/b.md': 'b' });
  const git = (args: string[], date: string) =>
    execFileSync('git', args, { cwd: root, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  git(['init', '-q'], '2026-10-01T10:00:00+08:00');
  git(['add', '.'], '2026-10-01T10:00:00+08:00');
  git(['commit', '-qm', 'add'], '2026-10-01T10:00:00+08:00');
  writeFileSync(join(root, 'content/projects/a.md'), 'a2');
  git(['commit', '-qam', 'edit a'], '2026-10-20T23:30:00+00:00'); // 新加坡已经是 10/21
  for (const f of ['b', 'c', 'd', 'e']) writeFileSync(join(root, `content/projects/${f}.md`), `${f}2`);
  git(['add', '.'], '2026-10-25T10:00:00+08:00');
  git(['commit', '-qm', 'bulk'], '2026-10-25T10:00:00+08:00');
  const dates = projectCommitDates(root);
  assert.equal(dates.a, '2026-10-21');
  assert.equal(dates.b, '2026-10-01');
  assert.equal(dates.c, undefined);
});

test('项目正文不手写"## 下一步"（由节点和任务自动生成）', () => {
  const { ds } = loadContent();
  const manual = ds.projects.filter((p) => /^## 下一步\s*$/m.test(p.body ?? '')).map((p) => p.id);
  assert.deepEqual(manual, []);
});
