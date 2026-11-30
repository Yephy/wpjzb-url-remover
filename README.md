# WPJZB URL Remover

**100% 开源 · 永久免费 · 无每日条数限制** — 面向 SEO 与站长的批量链接处理浏览器扩展（Chrome / Edge Manifest V3），用于在 **Google Search Console**、**Bing Webmaster Tools** 中批量提交移除、缓存清理与索引检查请求，并通过 **IndexNow** 批量推送网址变更。

[简体中文](#简体中文) | [English](#english)

---

## 简体中文

### 界面预览

| Google 批量移除（浅色） | 批量进度与结果导出（浅色） | IndexNow 推送（深色模式） |
| :---: | :---: | :---: |
| <img src="docs/screenshots/zh/google-removals-light.png" width="260" alt="Google Search Console 批量移除界面（简体中文）"> | <img src="docs/screenshots/zh/batch-results-light.png" width="260" alt="批量提交结果与 CSV 导出界面（简体中文）"> | <img src="docs/screenshots/zh/indexnow-dark.png" width="260" alt="IndexNow 深色模式界面（简体中文）"> |

### 为什么开发这个扩展？

在清理历史垃圾页面、网站改版迁移、剔除被恶意抓取的动态参数页面（如 `?filter_`）时，Google Search Console 和 Bing Webmaster Tools 官方后台原生每次只能手动提交 1 条链接，处理成百上千条链接非常耗时。而同类商业扩展通常每日限免 100 条、需要注册账号或付费买断。

**WPJZB URL Remover** 提供同等完整的批量自动化能力，同时坚持：
- **完全开源（MIT 协议）**：代码透明可审计，支持自行打包或二次开发。
- **永久免费、无每日限额**：扩展本身不设任何条数限制、付费墙或账号登录（仅受搜索引擎官方平台自身的每日配额限制）。
- **原生支持简体中文与英文界面及后台**：自动检测系统/浏览器语言——简体中文环境默认展示简体中文窗口，非简中环境（如英文、繁体中文及其他语言）默认展示英文窗口；同时适配简体中文版与英文版 Google / Bing 站长后台及 Google 多账号路径（`/u/0/`、`/u/1/` 等）。
- **可选防休眠与防黑屏**：处理大批量链接时，可勾选「提交时禁止电脑休眠和黑屏」（基于 `chrome.power` 的 `display` 级别保持唤醒），任务暂停、阻塞、完成或停止后自动释放。
- **本地运行、零数据收集**：无自建后台服务器、无统计埋点，草稿与提交记录仅存储在本地浏览器中。

---

### 核心功能

#### 1. Google Search Console — 批量移除（「移除」工具）
- **临时移除网址**：批量提交单个网址临时移除请求（Google 官方有效期约 6 个月）。
- **匹配网址前缀**：按前缀批量移除整批 URL（如整个目录或同类参数前缀）。
- **清除搜索摘要**：批量清除单个网址在搜索结果中的缓存摘要与快照。
- **智能容错**：自动识别并跳过「重复请求（Duplicate request）」，识别并记录平台拒绝与每日配额提示；中断后继续时支持对历史「待确认」记录进行只读核对。

#### 2. Google Search Console — 批量网址检查（「网址检查」工具）
- **只检查索引状态**：批量读取每个 URL 的收录状态、未编入索引原因、上次抓取时间与 Google 选定的规范网址，并汇总到报告中。
- **检查并请求编入索引**：自动执行「检查 → 测试实际网址 → 请求编入索引」完整流程，适合站点修复或上线后批量催收。
- 可直接从 Google 的「移除」或「网址检查」页面启动任务。

#### 3. Bing Webmaster Tools — 批量阻止（「阻止 URL」工具）
- **屏蔽单个页面 / 整个目录**：支持单页或目录级（需以 `/` 结尾且不含查询参数）批量阻止（Bing 官方有效期约 90 天）。
- **屏蔽网址及缓存 / 仅屏蔽缓存**：按需选择完全屏蔽链接或仅清理缓存副本。

#### 4. IndexNow — 批量快速推送
- 一键生成 32 位合法密钥并下载 `<key>.txt` 验证文件。
- 支持选填自定义密钥文件地址（`keyLocation`），自动校验网址是否位于密钥文件所在目录及同一主机名下。
- 按速度档位自动分批向 `api.indexnow.org` 推送，单批最高支持 **10,000 条**链接（支持 200 / 202 / 403 / 429 / 超时状态识别与断点续传）。

#### 5. 队列管理、草稿恢复与 CSV 报告
- **批量导入与预校验**：支持直接粘贴或导入 **CSV / TXT** 文件；自动去重、校验站点资源归属（兼容 `sc-domain:` 网域属性与 URL 前缀属性），可「排除无效项并重新预览」。
- **提交前核对预览**：展示有效条数、目标站点、操作类型与预计速度档位，确认后才开始执行。
- **草稿自动保存**：输入列表、操作选项及 IndexNow 密钥设置会保存在浏览器本地，关闭弹窗或刷新页面后可自动恢复。
- **多语言启动拦截**：启动前自动校验页面语言，非简体中文或英文后台会弹窗提醒切换，防止因页面文案不匹配而误操作。
- **三档提交速度与随时控制**：支持 **安全**（相邻请求间隔 3.5 秒，IndexNow 单批上限 100 条）、**标准**（间隔 1.6 秒，IndexNow 单批上限 1,000 条）、**快速**（间隔 0.65 秒，IndexNow 单批上限 10,000 条）——其中 Google 与 Bing 每次固定提交 1 条网址，速度决定每条之间的等待间隔；可随时暂停、继续、停止或「转到任务标签页」查看，扩展图标实时显示百分比进度或状态。
- **结果筛选与导出**：支持按状态筛选与关键词搜索（展示最近 100 条匹配记录），支持手动导出或勾选「批次完成时自动下载 CSV」生成完整报告（内置表格公式注入转义保护）。

---

### 安装与使用

#### 安装方式（Chrome / Edge）
1. 前往 [Releases](https://github.com/Yephy/wpjzb-url-remover/releases) 下载最新 `WPJZB-URL-Remover-v*.zip` 并解压（或直接 `git clone` 本仓库）。
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`），开启右上角「**开发者模式**」。
3. 点击「**加载已解压的扩展程序**」，选择包含 `manifest.json` 的文件夹。
4. 后续升级时，将新版文件覆盖到同一目录后点击扩展卡片的「**重新加载**」，本地任务记录会自动保留。

#### 使用步骤
1. 登录 Google Search Console 或 Bing Webmaster Tools，选定你要管理的站点资源，打开「**移除**」「**网址检查**」或「**阻止 URL**」页面（确保后台语言为**简体中文**或**英文**）。
2. 点击浏览器工具栏上的 **WPJZB URL Remover** 图标。
3. 粘贴或导入需要处理的链接，选择操作类型、匹配范围与速度，点击「**预览批次**」。
4. 核对有效条数与站点无误后点击「**确认提交**」；处理期间请保持对应站长标签页处于打开状态。
5. 如使用 **IndexNow**，直接点击顶部 `IndexNow` 标签页生成/填写密钥，将密钥文件上传到网站对应目录后即可批量推送。

> **SEO 提示**：Google「临时移除」（约 6 个月）与 Bing「阻止 URL」（约 90 天）均为临时隐藏措施；如需永久从搜索结果移除页面，请同时在服务器端配置 `404` / `410` 状态码或 `noindex` 标签。

---

### 隐私与权限说明

- **本地存储**：所有输入链接、草稿、IndexNow 密钥及批次结果仅保存于浏览器本地（`chrome.storage.local`），不上传至任何第三方服务器（详见 [隐私政策](PRIVACY.md)）。
- **极简权限**：
  - `activeTab` & `scripting`：仅用于在你点击扩展图标后读取当前受支持的站长页面信息并执行提交/读取操作。
  - `storage`：用于本地保存草稿与任务状态，实现断点继续。
  - `downloads`：仅在你勾选「批次完成时自动下载 CSV」时用于保存报告文件。
  - `power`：仅在你勾选「提交时禁止电脑休眠和黑屏」且任务正在运行时申请系统/屏幕常亮保护，避免电脑休眠或黑屏导致提交中断。
  - 主机权限仅限 `https://search.google.com/*` 与 `https://api.indexnow.org/*`。

---

### 版本更新日志

#### v0.4.1（2026-11-30）
- **补充项目跳转链接地址**：将顶部版本号徽章左移，并在其右侧新增直达 GitHub 项目主页的链接按钮。
- **补充版权信息、帮助反馈和开源说明信息**：在界面底部新增版权声明（`© 2026 WPJZB.COM`，点击链接至 `https://www.wpjzb.com/`）、帮助反馈按钮（跳转至 GitHub Issues）及可展开的 MIT 开源说明与协议链接面板。

#### v0.4.0（2026-11-30）
- **新增系统语言自动识别与双语工具界面**：启动弹窗与后台提示自动检测系统/浏览器语言——简体中文（`zh` / `zh-CN` / `zh-SG` / `zh-Hans`）用户默认显示简体中文界面，其余非简中用户（包含英文、繁体中文等）默认显示英文界面，覆盖弹窗 UI、校验提示、后台徽标、平台脚本反馈及 CSV 导出报告。
- **新增可选「禁止电脑休眠和黑屏」功能**：在新建批次与运行中面板新增防休眠开关（基于 `chrome.power.requestKeepAwake("display")`），在批量提交期间阻止电脑休眠或关闭屏幕；支持草稿持久化与任务中实时切换，并在暂停、等待处理、停止、完成、丢弃或浏览器重启恢复时自动释放。

#### v0.3.1（2026-11-27）
- 支持 Google Search Console 多账号路径（`/u/N/`）与 Bing 域名地址兼容。
- 新增启动前站长后台语言校验（非简中/英文页面弹窗提醒）。
- 全新浅色 / 深色双主题 UI 与图标设计，新增草稿自动保存恢复与完成后自动导出 CSV。

---

## English

### Screenshots

| Google Bulk Removals (Light) | Batch Progress & CSV Export (Light) | IndexNow Push (Dark Mode) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/en/google-removals-light.png" width="260" alt="Google Search Console bulk removals popup (English)"> | <img src="docs/screenshots/en/batch-results-light.png" width="260" alt="Batch progress and CSV export view (English)"> | <img src="docs/screenshots/en/indexnow-dark.png" width="260" alt="IndexNow dark mode popup (English)"> |

### Overview

Managing hundreds or thousands of outdated URLs, spam query parameters (such as `?filter_`), or post-migration cleanups one by one in Google Search Console and Bing Webmaster Tools is slow and tedious. Many third-party extensions cap free usage at 100 URLs per day or require paid licenses and accounts.

**WPJZB URL Remover** is a **100% open-source (MIT), completely free** Chrome / Edge browser extension (Manifest V3) with **no daily limits, no accounts, and no paywalls**. It automatically matches your system/browser language (**Simplified Chinese** for `zh-CN`/`zh-SG`/`zh-Hans`, **English** for all other locales) and works seamlessly on both **English** and **Simplified Chinese** webmaster consoles, including multi-account Google URLs (`/u/0/`, `/u/1/`, etc.).

---

### Key Features

- **Google Search Console — Bulk Removals**:
  - Batch-submit **Temporarily remove URL** (single URL or **prefix** matching) and **Clear snippet in search**.
  - Automatically detects and skips **Duplicate request** dialogs, logs rejections/quota limits, and reconciles uncertain entries on resume.
- **Google Search Console — Bulk URL Inspection**:
  - **Inspect only**: Bulk-read index verdicts, coverage reasons, last crawl timestamps, and Google-selected canonicals into a downloadable report.
  - **Inspect & request indexing**: Inspects each URL, runs **Test live URL**, and triggers **Request indexing** automatically.
- **Bing Webmaster Tools — Bulk Block URLs**:
  - Batch-block **Page** or **Directory** URLs (ending with `/`) with **URL & Cache** or **Cache only**.
- **IndexNow Bulk Submission**:
  - Built-in key generator and `.txt` verification key file download, optional `keyLocation` path validation, and automatic batching up to **10,000 URLs per request**.
- **Queue Control, Draft Recovery & CSV Export**:
  - Paste links or import **CSV / TXT** files; automatic deduplication, property-ownership checks (`sc-domain:` and URL prefixes), and one-click invalid-row exclusion.
  - Persistent local drafts restore your input, preview, and IndexNow settings if the popup closes.
  - Pre-start language guard checks that Google/Bing tabs are in English or Simplified Chinese before running.
  - **Optional Keep-Awake Mode**: Prevent system sleep and display turn-off (`chrome.power`) while a batch is actively running, configurable before starting or toggled mid-batch, and automatically released when paused, blocked, stopped, or completed.
  - **Safe** (3.5s delay between requests; up to 100 URLs per IndexNow batch), **Standard** (1.6s delay; up to 1,000 per IndexNow batch), and **Fast** (0.65s delay; up to 10,000 per IndexNow batch) pacing — Google and Bing process 1 URL per request with the configured interval — plus Pause, Resume, Stop, live badge progress, searchable results, and manual or automatic CSV export.

---

### Installation

1. Download the latest `WPJZB-URL-Remover-v*.zip` from [Releases](https://github.com/Yephy/wpjzb-url-remover/releases) and extract it (or `git clone` this repo).
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. To update later while preserving local batch history, overwrite the files in that folder and click **Reload** on the extension card.

> **SEO Note**: Google Removals (approx. 6 months) and Bing URL Blocks (approx. 90 days) are temporary measures. For permanent de-indexing, return HTTP `404`/`410` or add a `noindex` directive on your server.

---

### Build & Package Locally

```bash
./scripts/package.sh
```

Outputs into `dist/`:
- `WPJZB-URL-Remover-v<version>.zip` — wrapped folder archive for unpacked distribution.
- `WPJZB-URL-Remover-v<version>-cws.zip` — flat-root archive (`manifest.json` at root) for extension store uploads.

### Changelog

#### v0.4.1 (2026-11-30)
- **GitHub Repository Link in Header**: Shifted the version badge left and added a direct GitHub repository link pill beside it.
- **Footer Copyright, Feedback & Open-Source Info**: Added a footer bar showing copyright (`© 2026 WPJZB.COM`, linking to `https://www.wpjzb.com/`), a Feedback button linking to GitHub Issues, and an expandable Open Source info panel with MIT License and local-privacy details.

#### v0.4.0 (2026-11-30)
- **Automatic System Language Detection (Simplified Chinese / English)**: Automatically detects the user's browser/system locale—Simplified Chinese users (`zh`, `zh-CN`, `zh-SG`, `zh-Hans`) see the Simplified Chinese interface by default, while all non-Simplified Chinese users see the English interface across the popup UI, validation messages, status badges, platform feedback, and CSV exports.
- **Optional Keep-Awake Protection**: Added an optional "Prevent sleep & screen off while running" toggle (`chrome.power.requestKeepAwake("display")`) available before starting and during an active batch, preventing system sleep or screen lock from stalling submissions and releasing automatically on pause, block, stop, completion, discard, or restart recovery.

#### v0.3.1 (2026-11-27)
- Multi-account Google Search Console `/u/N/` paths and Bing URL origin compatibility.
- Pre-start language guard for Google and Bing webmaster consoles.
- Redesigned light/dark UI, new icons, draft persistence, and optional auto-download CSV on completion.

### Privacy

No developer backend, no analytics, and no tracking. All URL lists, drafts, keys, and job histories stay strictly local inside `chrome.storage.local`. Network calls only occur directly to `https://api.indexnow.org/indexnow` when you submit an IndexNow batch, or inside your own authenticated Google / Bing browser tabs. The `power` permission is only used locally while you enable the optional keep-awake toggle during a running batch. See [PRIVACY.md](PRIVACY.md) for the full Privacy Policy.

## License

[MIT](LICENSE)
