# Running the workbench online (optional)

By default the workbench runs on your own computer. If you want to open it on your phone or from anywhere:

1. Put the workbench folder in a **private** Git repository (GitHub, GitLab, ...).
2. Create a project on a static host such as Cloudflare Pages and connect it to that repository.
   - Build command: `npm ci && npm run build`
   - Output folder: `dist`
3. Protect the site with a login (for Cloudflare Pages: Cloudflare Access, allow only your own email).
4. From then on, every time your AI commits a change, the site rebuilds by itself.

Notes:
- One-click open of local folders only works on the computer where you ran `npm run opener:install`. Online, those links are shown but do nothing.
- Your records are private files. Never make the repository or the site public.

---

# 放到网上（可选）

默认工作台在自己电脑上运行。想在手机或任何地方打开：

1. 把工作台文件夹放进一个**私有** Git 仓库（GitHub、GitLab 等）。
2. 在静态托管（比如 Cloudflare Pages）建一个项目，连到这个仓库。
   - 构建命令：`npm ci && npm run build`
   - 输出目录：`dist`
3. 给网站加登录保护（Cloudflare Pages 用 Cloudflare Access，只允许你自己的邮箱）。
4. 以后 AI 每次提交改动，网站会自己重新构建。

注意：
- 一键打开本机文件夹只在运行过 `npm run opener:install` 的那台电脑上有效；网上版本里这些链接会显示，但点了没反应。
- 记录是私人文件，仓库和网站都不要公开。
