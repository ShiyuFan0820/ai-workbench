# AI Workbench

<a name="en"></a>**English** | [中文](#zh)

A personal work dashboard that AI keeps up to date for you. You only tell it what happened; AI files it, follows it up and writes your reports.

Part of [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system), together with [SessionHub](https://github.com/ShiyuFan0820/sessionhub).

![Overview](docs/img/01-overview.png)

## Before you start

- **You need an AI assistant subscription** (Claude, ChatGPT or similar) that can read and write files and run scheduled tasks.
- **It is not install-and-go, and you do not edit it by hand.** The workbench is read-only. All updates go through the AI: you describe your day in a chat, and the AI writes the records, arranges them and sets the reminders.
- **Scheduled tasks do the routine work:** a daily reminder to log your day, and weekly and monthly summaries pushed to you.

## The problem

1. **Materials are not reused.** Slides, demos and notes from each project end up scattered in folders, and I rebuild the same things.
2. **No reminders to follow up.** Projects have no automatic reminder for the next follow-up or next step.
3. **Too many layers to find things.** Every project has lots of files; I dig folder by folder.
4. **Reports take hours.** A weekly or monthly report means collecting everything by hand.
5. **No clear view of my own growth.** It is hard to see what I have learnt, achieved and still need to improve over the months.

## What it does

All your work records live as simple text files, shown as one website. AI writes them from your conversations; the site calculates reminders and summaries; reports are generated on a schedule.

## Why you will like it

- **You never fill in forms.** You talk; the AI does the filing.
- **It comes to you.** Follow-ups, due tasks and reports arrive on schedule; you do not have to remember to check.
- **Your files stay where they are.** Every record links to the real folder or file; one click opens it.
- **Your data is plain text you own.** Everything is Markdown files in your own folder or private repository, readable even without the workbench.

## Features

1. **Today's answer on the first screen.** What is in progress, what is due and what needs a follow-up. It is worked out from the dates in your records, so nothing needs updating by hand.

   ![Feature 1](docs/img/02-home.png)

2. **One workbench, any kind of work.** Group your work into areas, each with projects underneath, a status and a next follow-up date that reminds you when due. An area can be clients for a consultant, courses for a student or products for a product manager, so the same workbench fits very different jobs.

   ![Feature 2](docs/img/03-areas.png)

3. **Each project page is the front door to its folder.** Stage, timeline, next step and every related file on one page. Click any file or folder and it opens on your computer straight from the browser, so you stop digging through folders.

   ![Feature 3](docs/img/04-project.png)

4. **Your best material rises to the top by itself.** A reusable library of slides, demos and documents, each linked to the real file. Items are sorted by how many projects and tasks use them, so what you reuse most is always first.

   ![Feature 4](docs/img/05-resources.png)

5. **Tasks start themselves before they are due.** Tasks with a due date move to "in progress" a few days ahead. You do not have to remember when to start; the list rearranges itself as deadlines approach.

   ![Feature 5](docs/img/06-tasks.png)

6. **See your own growth.** Monthly focus, skills and milestones. The AI fills it in from what you already tell it, so tracking your growth takes no extra writing.

   ![Feature 6](docs/img/07-growth.png)

7. **Reports that are already written.** Daily logs build up; weekly and monthly summaries are generated on a schedule. The AI has been writing your log every day, so the weekly report summarises records that already exist.

   ![Feature 7](docs/img/08-report.png)

## How it works

![How it works](docs/img/architecture.png)

1. **You** tell the AI what happened today, in plain words.
2. **The AI** turns it into records (area, project, task, log) and saves them as files.
3. **The workbench** rebuilds from those files and works out what is due, overdue or needs a follow-up.
4. **Scheduled tasks** in your AI assistant remind you to log your day and send weekly and monthly summaries.

## Connecting your folders

You do **not** need to reorganise your files before you start.

- **It works with the folders you already have.** Each record in the workbench stores the path to a file or folder on your computer. Nothing is copied or moved.
- **The AI adds the links for you.** When you say "the slides for the launch project are in Documents/Launch", the AI saves that path on the project or resource, and the workbench shows an open button for it.
- **Start small.** Link only the folders you open often. The rest can be added whenever you mention them.
- **If you do move files later**, run `npm run paths:check` to find broken links, or let the AI fix them.

## Where it runs: local or cloud

- **By default it runs locally.** The site is built on your computer, and you open it in a browser while your computer is on.
- **To see it on your phone or anywhere online**, push the records to a private Git repository and deploy the site to a static host (for example Cloudflare Pages), protected by a login. Setup steps are in `docs/cloud.md`.

## How to use it

1. **Open the workbench.** Run `npm install` then `npm run dev`, and open `http://localhost:4321`. You will see it filled with sample data. ![Step 1](docs/img/how-1.png)
2. **Turn on one-click open.** Run `npm run opener:install` once. After that, clicking a file or folder in the workbench opens it on your computer. ![Step 2](docs/img/how-2.png)
3. **Connect your AI assistant.** Open the workbench folder in Claude Code (or give it to your AI assistant) and say: "Read CONVENTIONS.md. From now on, when I tell you what I did, update this workbench."
4. **Set up the scheduled tasks.** Copy each prompt from `prompts/` into a scheduled task in your AI assistant, at the time shown below. Replace `<WORKBENCH_PATH>` with your folder.
5. **That is it.** Reply to the evening question each day. The AI files everything, follows up and sends your summaries.

### Scheduled tasks

| Task | When | Prompt file | What it does |
|---|---|---|---|
| Morning check | Weekdays 09:30 | `prompts/1-morning-check.md` | Tells you what is due today, what to start preparing, and what to follow up |
| Daily log | Weekdays 18:30 | `prompts/2-daily-log.md` | Asks what you did today and writes it into the workbench |
| Weekly summary | Fridays 18:30 | `prompts/3-weekly-summary.md` | Writes and sends your weekly summary |
| Monthly review | 1st of each month, 20:00 | `prompts/4-monthly-review.md` | Reviews last month, your growth, and suggests three focus points |

How to create a scheduled task:
- **Claude**: in the Claude desktop app, just ask: "Create a scheduled task that runs this prompt every weekday at 18:30", then paste the prompt. Claude sets it up for you.
- **ChatGPT**: ask "Remind me every weekday at 18:30 with this prompt:" and paste it, or use **Tasks** in the app.

## Customisation

- Sections, fields and project stages are set in one config file.
- English and Chinese interface.

## Notes / Issues recorded

Problems I ran into and how I solved them.

## Part of a bigger system

The AI Workbench is where work is recorded and followed up. It works on its own, but it is one part of [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system):
- **[SessionHub](https://github.com/ShiyuFan0820/sessionhub)** is where work gets done: a group chat for Claude Code sessions. Morning checks and reviews from the workbench are posted there.
- A **knowledge base method** ([`HANDOVER.md`](https://github.com/ShiyuFan0820/ai-work-system/blob/main/HANDOVER.md)) that your AI follows, so it and every scheduled task write records the same way.

See the [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system) repo for the full architecture and how the parts are managed together.

## Privacy

Your records stay on your computer, or in your own private repository if you choose the cloud option.

**All screenshots, names, areas, projects and data shown in this README and in the sample workbench are made up for demonstration. They are not real people, clients or work.**

---

<a name="zh"></a>

# AI 工作台

[English](#en) | <strong>中文</strong>

一个由 AI 帮你维护的个人工作台。你只要告诉它发生了什么，记录、跟进和写报告都交给 AI。

它是 [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system#zh) 的一部分，另一部分是 [SessionHub](https://github.com/ShiyuFan0820/sessionhub#zh)。

![总览](docs/img/zh/01-overview.png)

## 开始之前

- <strong>需要 AI 助手的订阅</strong>（Claude、ChatGPT 等），而且要能读写文件、能设定时任务。
- <strong>不是装上就能用，也不手动编辑。</strong> 工作台本身是只读的，所有更新都通过 AI：你在对话里说今天做了什么，AI 写记录、排好、设提醒。
- <strong>日常的事交给定时任务：</strong> 每天提醒你记录，每周、每月推送总结。

## 要解决的问题

1. <strong>资料没法沉淀复用</strong>：每个项目的演示、PPT、笔记散在各个文件夹里，同样的东西反复重做。
2. <strong>项目没有跟进提醒</strong>：下次什么时候跟进、下一步做什么，没有自动提醒。
3. <strong>找资料要一层层翻</strong>：每个项目资料很多，只能一个文件夹一个文件夹找。
4. <strong>写报告很费时间</strong>：周报、月报要手动把东西一样样收集起来。
5. <strong>看不清自己的成长</strong>：几个月下来学了什么、做成了什么、还差什么，很难看清。

## 它做什么

所有工作记录都是简单的文本文件，显示成一个网站。AI 根据你的对话写记录；网站自动算出提醒和汇总；报告按定时任务自动生成。

## 为什么好用

- <strong>永远不用填表。</strong> 你只管说，归档交给 AI。
- <strong>它主动来找你。</strong> 要跟进的、到期的、报告，按时送到，不用记着去看。
- <strong>文件留在原处。</strong> 每条记录都连着真实的文件夹或文件，点一下就打开。
- <strong>数据是你自己的纯文本。</strong> 全部是 Markdown 文件，放在你自己的文件夹或私有仓库里，离开工作台也能读。

## 功能

1. <strong>打开第一屏，就知道今天做什么。</strong>进行中的事、到期的事、要跟进的事。按记录里的日期自动算出来，不用手动维护。

   ![功能 1](docs/img/zh/02-home.png)

2. <strong>一个工作台，什么工作都装得下。</strong>把工作分成类别，每个类别下面放项目，各有状态和下次跟进日期，到期提醒。类别可以是顾问的客户、学生的课程、产品经理的产品，同一个工作台适合很不一样的工作。

   ![功能 2](docs/img/zh/03-areas.png)

3. <strong>每个项目页就是它文件夹的大门。</strong>阶段、时间线、下一步和所有相关资料都在一页。点任何文件或文件夹，直接从浏览器在电脑上打开，不用再一层层翻。

   ![功能 3](docs/img/zh/04-project.png)

4. <strong>最好用的资料自己浮到最上面。</strong>可复用的 PPT、演示、文档，每一项都连着真实文件。按被多少项目和任务用过来排序，最常复用的永远排第一。

   ![功能 4](docs/img/zh/05-resources.png)

5. <strong>任务快到期时自己开始。</strong>有截止日期的任务，提前几天自动进入「进行中」。不用自己记什么时候该开始，截止日越近，列表自己往前排。

   ![功能 5](docs/img/zh/06-tasks.png)

6. <strong>看见自己的成长。</strong>每月重点、技能和里程碑。AI 从你每天本来就会说的话里整理出来，记录成长不用多写。

   ![功能 6](docs/img/zh/07-growth.png)

7. <strong>报告早就写好了。</strong>每天的记录自动沉淀，周总结、月总结按定时任务生成。AI 每天都在帮你记，周报只是把已有记录汇总一下。

   ![功能 7](docs/img/zh/08-report.png)

## 工作流程

![工作流程](docs/img/zh/architecture.png)

1. <strong>你</strong>用大白话告诉 AI 今天发生了什么。
2. <strong>AI</strong> 把它整理成记录（类别、项目、任务、日志），存成文件。
3. <strong>工作台</strong>根据这些文件重新生成，算出哪些到期、逾期、要跟进。
4. <strong>AI 助手里的定时任务</strong>每天提醒你记录，每周、每月推送总结。

## 连接你的文件夹

开始之前<strong>不需要</strong>先整理文件。

- <strong>直接用你现有的文件夹。</strong> 工作台里每条记录只存电脑上文件或文件夹的路径，不复制、不移动任何文件。
- <strong>链接由 AI 帮你加。</strong> 你说「发布会项目的 PPT 在 文稿/发布会」，AI 就把这个路径存到对应的项目或资源上，工作台里出现一个打开按钮。
- <strong>先从常用的开始。</strong> 只连你经常打开的文件夹，其他的等你提到时再加。
- <strong>之后挪了文件</strong>，运行 `npm run paths:check` 找出失效的链接，或者让 AI 帮你改好。

## 在哪里运行：本地还是云端

- <strong>默认在本地运行</strong>：网站在你自己的电脑上生成，电脑开着时用浏览器打开看。
- <strong>想在手机或网上看</strong>：把记录推到一个私有 Git 仓库，再把网站部署到静态托管（比如 Cloudflare Pages），加上登录保护。步骤写在 `docs/cloud.md`。

## 使用方法

1. <strong>打开工作台</strong>：运行 `npm install`、`npm run dev`，打开 `http://localhost:4321`，先看到示例数据。![第 1 步](docs/img/zh/how-1.png)
2. <strong>开启一键打开</strong>：运行一次 `npm run opener:install`。之后在工作台里点文件或文件夹，就直接在电脑上打开。![第 2 步](docs/img/zh/how-2.png)
3. <strong>接上你的 AI 助手</strong>：在 Claude Code 里打开工作台文件夹（或交给你的 AI 助手），说：「读一下 CONVENTIONS.md。以后我告诉你做了什么，你就更新这个工作台。」
4. <strong>设好定时任务</strong>：把 `prompts/` 里的每份提示词复制到 AI 助手的定时任务里，按下表的时间设好，把 `<WORKBENCH_PATH>` 换成你的文件夹路径。
5. <strong>就这样</strong>：每天晚上回答一下 AI 的提问。记录、跟进、总结都由 AI 完成。

### 定时任务

| 任务 | 时间 | 提示词文件 | 做什么 |
|---|---|---|---|
| 早间提醒 | 工作日 09:30 | `prompts/1-morning-check.md` | 告诉你今天到期的事、要开始准备的事、要跟进的事 |
| 每日记录 | 工作日 18:30 | `prompts/2-daily-log.md` | 问你今天做了什么，写进工作台 |
| 周总结 | 周五 18:30 | `prompts/3-weekly-summary.md` | 写好并发给你本周总结 |
| 月度复盘 | 每月 1 日 20:00 | `prompts/4-monthly-review.md` | 复盘上个月和自己的成长，给出 3 条本月重点 |

怎么建定时任务：
- <strong>Claude</strong>：在 Claude 桌面程序里直接说「建一个定时任务，每个工作日 18:30 运行这段提示词」，再粘贴提示词，Claude 会帮你设好。
- <strong>ChatGPT</strong>：说「每个工作日 18:30 用这段提示词提醒我：」再粘贴提示词，或者用 App 里的 <strong>任务</strong> 功能。

## 整体体系的一部分

AI 工作台是记录和跟进的地方，可以单独用，也是 [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system#zh) 的一部分：
- <strong>[SessionHub](https://github.com/ShiyuFan0820/sessionhub#zh)</strong> 是干活的地方，一个 Claude Code 会话的群聊；工作台的早间提醒和复盘都发到那个群里。
- 一份<strong>知识库管理方法</strong>（[`HANDOVER.md`](https://github.com/ShiyuFan0820/ai-work-system/blob/main/HANDOVER.md)），你的 AI 照着做，保证它和每个定时任务的记录写法一致。

完整的架构和怎么统一管理，见总仓库 [My AI Work System](https://github.com/ShiyuFan0820/ai-work-system#zh)。

## 隐私

记录只在你的电脑上；选了云端方案的话，在你自己的私有仓库里。

<strong>本 README 和示例工作台里出现的所有截图、人名、类别、项目和数据都是为了演示虚构的，不是真实的人、客户或工作内容。</strong>
