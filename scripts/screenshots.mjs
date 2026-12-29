// 截图并检查横向滚动。用法：先 npm run build，再 npm run shots
// 用本机 Google Chrome（playwright-core 不下载浏览器）。
import { chromium } from 'playwright-core';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawn } from 'node:child_process';

const PORT = 4322;
const BASE = `http://localhost:${PORT}`;
const OUT = process.env.SHOTS_DIR ?? 'screenshots';
const WIDTHS = [360, 768, 1280];
const SHOOT = { home: '/', resources: '/resources/', project: '/projects/website-refresh/' };

function pages(dir = 'dist') {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...pages(p));
    else if (f === 'index.html') out.push('/' + relative('dist', dir).split('\\').join('/') + (dir === 'dist' ? '' : '/'));
  }
  return out.map((p) => p.replace(/^\/\//, '/'));
}

const server = spawn('npx', ['astro', 'preview', '--port', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ channel: 'chrome' });
let failed = 0;
try {
  mkdirSync(OUT, { recursive: true });
  for (const width of WIDTHS) {
    for (const scheme of ['light', 'dark', 'en']) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme === 'dark' ? 'dark' : 'light', deviceScaleFactor: 2 });
      if (scheme === 'en') await ctx.addInitScript(() => localStorage.setItem('lang', 'en'));
      const page = await ctx.newPage();
      for (const [name, path] of Object.entries(SHOOT)) {
        if (scheme !== 'light' && width === 768) continue;
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
        // 把视口拉到整页高度再截，底部 tab 才会出现在页面最下方
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(200);
        await page.screenshot({ path: `${OUT}/${name}-${width}${scheme === 'light' ? '' : `-${scheme}`}.png` });
        await page.setViewportSize({ width, height: 900 });
      }
      if (scheme !== 'dark') {
        for (const path of pages()) {
          await page.goto(BASE + path, { waitUntil: 'load' });
          const { over, culprits } = await page.evaluate(() => {
            const W = window.innerWidth;
            const culprits = [...document.querySelectorAll('body *')]
              .filter((e) => e.getBoundingClientRect().right > W + 1 && !e.parentElement?.closest('[class*="overflow-x-auto"], .chips-row'))
              .slice(0, 3)
              .map((e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(' ').slice(0, 3).join('.')}`);
            return { over: document.documentElement.scrollWidth - W, culprits };
          });
          if (over > 0) {
            failed++;
            console.log(`横向溢出 ${over}px  ${width}px ${scheme}  ${path}  ${culprits.join('  ')}`);
          }
        }
      }
      await ctx.close();
    }
  }
  console.log(failed ? `${failed} 处横向溢出` : `${pages().length} 个页面 × ${WIDTHS.join('/')}px × 中英文：没有横向滚动`);
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
