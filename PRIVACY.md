# Privacy Policy — WPJZB URL Remover

**Last Updated:** 2026-11-30  
**Applies to:** WPJZB URL Remover (Chrome / Edge Browser Extension)

[English](#english) | [简体中文](#简体中文)

---

## English

WPJZB URL Remover is a free, open-source (MIT) browser extension. We do not operate any developer backend, collect personal analytics, use tracking pixels, sell user data, or require user accounts.

### 1. Data Handled Locally
When you use the extension, the following data is processed and stored **strictly locally** in your browser via `chrome.storage.local`:
- URL lists you paste or import (`.csv` / `.txt`)
- Selected platform, action, scope, speed pacing, auto-export, and keep-awake preferences
- IndexNow verification keys and optional key-file URLs (`keyLocation`)
- Active queue progress and batch execution results

You can clear drafts, discard batches, or remove the extension at any time to delete all locally stored data.

### 2. Website Content & External Requests
- **Google Search Console & Bing Webmaster Tools:** When you start or resume a queue, the extension reads the active console tab's selected site property, language setting, form controls, and submission status feedback directly inside your own authenticated browser tab. No Google or Bing credentials or session cookies are ever read, exported, or sent to any third party.
- **IndexNow API (`https://api.indexnow.org/indexnow`):** Only when you explicitly submit an IndexNow batch does your browser send an HTTPS `POST` request containing your host, IndexNow key, optional `keyLocation`, and queued URL list directly to the official IndexNow endpoint.
- **No Developer Servers:** No URLs, keys, or results are ever transmitted to `wpjzb.com` or any developer-controlled server.

### 3. Permissions Usage
- `activeTab` & `scripting`: Used solely after you initiate an action on a supported Google Search Console or Bing Webmaster Tools tab to read the property context and automate form submission/status inspection.
- `storage`: Stores drafts, IndexNow settings, and job progress locally (`chrome.storage.local`).
- `downloads`: Saves the exported CSV report file to your Downloads folder only when you enable automatic CSV export or manually export results.
- `power`: Used only while you enable the optional "Prevent sleep & screen off" toggle during a running batch, calling `chrome.power.requestKeepAwake("display")` and releasing it immediately upon pause, stop, block, or completion.

### 4. Data Sharing & Disclosures
- User data is **never** sold or transferred to third parties outside of your explicit IndexNow submissions to `api.indexnow.org`.
- User data is **never** used for advertising, profiling, creditworthiness, lending, or any purpose unrelated to the extension's single purpose.

### 5. Contact
- GitHub Issues / Support: <https://github.com/Yephy/wpjzb-url-remover/issues>
- Project Homepage: <https://github.com/Yephy/wpjzb-url-remover>
- Publisher Website: <https://www.wpjzb.com/>

---

## 简体中文

**WPJZB URL Remover** 是一款免费、开源（MIT 协议）的浏览器扩展。本扩展**不设任何开发者后台服务器**，不收集个人隐私与使用埋点，不出售用户数据，也无需注册账号。

### 1. 本地存储的数据
使用本扩展时，以下内容仅保存于你本机浏览器的 `chrome.storage.local` 中：
- 你手动粘贴或导入（`.csv` / `.txt`）的网址列表
- 所选平台、操作类型、匹配范围、速度档位、自动导出与防休眠选项
- 你填写或生成的 IndexNow 密钥及可选密钥文件地址（`keyLocation`）
- 当前批次进度与执行结果记录

你可随时在弹窗中清空网址、丢弃批次或卸载扩展，以清除全部本地数据。

### 2. 网页内容访问与外部请求
- **Google Search Console 与 Bing Webmaster Tools**：仅在你主动启动或恢复队列后，扩展才会在你当前已登录的站长后台标签页内读取站点属性、页面语言、表单控件及提交结果反馈。扩展不会读取、导出或上传任何账号密码或登录 Cookie。
- **IndexNow 接口（`https://api.indexnow.org/indexnow`）**：仅在你主动提交 IndexNow 批次时，浏览器才会将站点主机名、密钥、可选 `keyLocation` 与网址列表直接通过 HTTPS POST 发送至官方 IndexNow 接口。
- **零开发者服务器传输**：任何网址、密钥或结果都不会发送到 `wpjzb.com` 或其他第三方/开发者服务器。

### 3. 权限用途说明
- `activeTab` 与 `scripting`：仅在你于受支持的 Google / Bing 站长后台页面发起操作后，用于识别站点属性并自动填表提交或读取索引结果。
- `storage`：用于在本地浏览器持久化保存草稿、IndexNow 设置与任务队列状态。
- `downloads`：仅在你勾选自动导出 CSV 或手动导出报告时，将结果 CSV 保存到本地下载目录。
- `power`：仅在你启用可选「禁止电脑休眠和黑屏」且任务正在运行时申请系统/屏幕常亮保护，并在暂停、阻塞、停止或完成后立即释放。

### 4. 联系方式
- 问题反馈（GitHub Issues）：<https://github.com/Yephy/wpjzb-url-remover/issues>
- 项目源码主页：<https://github.com/Yephy/wpjzb-url-remover>
- 官方网站：<https://www.wpjzb.com/>
