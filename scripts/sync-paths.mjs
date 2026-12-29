#!/usr/bin/env node
// 把本机文件整理造成的路径变更同步到 workbench 的 content/ 和根目录文档。
//   node scripts/sync-paths.mjs --check    只列出失效引用，不改任何文件
//   node scripts/sync-paths.mjs            读 _整理日志/*.tsv 做替换，再列出剩余失效
// 日志格式（可选，你自己的整理工具写的）：时间 \t 旧路径 \t 新路径。没有日志时只做 --check
// 环境变量：WORKBENCH_LOGDIR 日志文件夹（默认 ~/Desktop/_moves），WORKBENCH_WORKDIR 相对路径的起点（默认 ~/Desktop）

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'

const HOME = homedir()
const ROOT = join(dirname(new URL(import.meta.url).pathname), '..')
const LOGDIR = process.env.WORKBENCH_LOGDIR || join(HOME, 'Desktop/_moves')
const checkOnly = process.argv.includes('--check')

const walk = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === '.git' || n === '.astro' || n === 'dist') continue
    const p = join(dir, n)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (n.endsWith('.md')) out.push(p)
  }
  return out
}

const files = [...walk(join(ROOT, 'content')), ...readdirSync(ROOT).filter(n => n.endsWith('.md')).map(n => join(ROOT, n))]
const short = p => p.replace(HOME, '~')
const abs = p => {
  if (p.startsWith('~')) return p.replace('~', HOME)
  if (p.startsWith('资产/') || p.startsWith('项目/') || p.startsWith('客户/')) return join(WORKDIR, p)
  return p
}

// 1) 从整理日志收集 旧→新（后出现的覆盖先出现的，取最终位置）
const moves = new Map()
if (existsSync(LOGDIR)) {
  for (const f of readdirSync(LOGDIR).filter(n => n.endsWith('.tsv')).sort()) {
    for (const line of readFileSync(join(LOGDIR, f), 'utf8').split('\n')) {
      const [, from, to] = line.split('\t')
      if (!from || !to) continue
      // 跳过表头和任何不是路径的行。硬盘归档日志的表头是「时间/本机路径/硬盘路径/校验」，
      // 不挡住的话脚本会学一条「本机路径 → 硬盘路径」，把正文里这两个词全替换掉
      // （2026-10-30 踩过，改坏了 ASSUMPTIONS.md 和 spec.md）。
      if (!/^[~/]/.test(from.trim()) || !/^[~/]/.test(to.trim())) continue
      moves.set(short(from.trim()), short(to.trim()))
    }
  }
  // 跟随链式移动：A→B，B→C  ⇒  A→C
  for (const [from] of moves) {
    let to = moves.get(from), seen = new Set([from])
    while (moves.has(to) && !seen.has(to)) { seen.add(to); to = moves.get(to) }
    moves.set(from, to)
  }
}

// 2) 替换
// 三道闸门，缺一个就会把对的路径改坏（例：A → A-new 这条记录，会把已经正确的 A-new 又接一次后缀）：
//   a. 旧路径在磁盘上还在 → 本来就没断，不许动
//   b. 新路径在磁盘上不存在 → 替了也是断的，只报警不写
//   c. 匹配处后面必须是路径边界（/ " ` 空白 ) 或行尾）→ 杜绝前缀串台
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
let changed = 0
if (!checkOnly && moves.size) {
  const live = [], stale = []
  for (const [from, to] of moves) {
    if (from === to) continue
    if (existsSync(abs(from))) continue              // a
    // 进了 _待删 的是故意删的，30 天后真删，不算异常
    if (!existsSync(abs(to))) { if (!to.includes('_\u5f85\u5220')) stale.push([from, to]); continue }  // b
    live.push([new RegExp(esc(from) + '(?=[/"`\\s)\\]]|$)', 'g'), to, from])  // c
  }
  for (const file of files) {
    const before = readFileSync(file, 'utf8')
    let after = before
    for (const [re, to] of live) { re.lastIndex = 0; after = after.replace(re, to) }
    if (after !== before) {
      writeFileSync(file, after)
      console.log(`  \u270e ${file.replace(ROOT + '/', '')}`)
      changed++
    }
  }
  console.log(changed ? `\n\u6539\u4e86 ${changed} \u4e2a\u6587\u4ef6\n` : '\u6ca1\u6709\u9700\u8981\u66ff\u6362\u7684\u8def\u5f84\n')
  if (stale.length) {
    console.log(`\u26a0 ${stale.length} \u6761\u8bb0\u5f55\u7684\u65b0\u4f4d\u7f6e\u4e5f\u4e0d\u5b58\u5728\uff0c\u672a\u66ff\u6362\uff1a`)
    for (const [f, t] of stale.slice(0, 10)) console.log(`    ${f}\n      \u2192 ${t}`)
    console.log('')
  }
}

// 3) 对账：列出仍然失效的引用
// 绝对路径、folder 字段，以及省略 WORKDIR 前缀的相对写法
const WORKDIR = process.env.WORKBENCH_WORKDIR || join(HOME, 'Desktop')
// 任何 frontmatter 字段里的本机路径都要查——不能只认 folder:。
// 2026-10-30 踩过：resources 的 30 个 local: 字段从来没被检查过，烂了 6 个没人知道。
const RE = [
  /`((?:~|\/Users\/[^/]+)\/[^`]+)`/g,
  /^\s*[A-Za-z_][A-Za-z0-9_-]*:\s*"?((?:~|\/Users\/[^/]+|资产\/|项目\/|客户\/)[^"\n]+?)"?\s*$/gm,
  /`((?:资产|项目|客户)\/[^`]+)`/g,
  // files: [{ href: "~/..." }] 和 evidence: [{ url: "~/..." }] 写在一行的流式映射里，
  // 行首那条匹配不到。整站 41 个 href，CI 不查（构建机上没有这台电脑），只能在这儿查。
  /\b[A-Za-z_][A-Za-z0-9_-]*:\s*"((?:~|\/Users\/[^/]+)\/[^"]+)"/g,
]
const bad = new Map()
for (const file of files) {
  const txt = readFileSync(file, 'utf8')
  for (const re of RE) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(txt))) {
      const p = m[1].trim().replace(/\/$/, '')
      if (p.includes('…') || p.includes('...') || p.includes('*')) continue
      // ~~`路径`~~ 是已删除条目的历史记录，故意留着，不算失效
      if (txt.slice(Math.max(0, m.index - 2), m.index) === '~~') continue
      if (!existsSync(abs(p))) {
        if (!bad.has(p)) bad.set(p, new Set())
        bad.get(p).add(file.replace(ROOT + '/', ''))
      }
    }
  }
}
if (bad.size) {
  console.log(`失效引用 ${bad.size} 处：`)
  for (const [p, fs] of [...bad].sort()) {
    console.log(`  ✗ ${p}`)
    for (const f of [...fs].sort()) console.log(`       ← ${f}`)
  }
  process.exitCode = checkOnly ? 1 : 0
} else {
  console.log('✓ 所有本机路径引用都有效')
}
