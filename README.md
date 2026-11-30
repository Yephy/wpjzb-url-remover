# WPJZB URL Remover

Google Search Console、Bing Webmaster Tools 与 IndexNow 批量链接处理 Chrome / Edge 浏览器扩展（Manifest V3）。

[English](#english) | [简体中文](#简体中文)

---

## 简体中文

### 功能特性

- **Google Search Console**：
  - 支持「移除」工具：批量临时移除单个网址、匹配网址前缀，以及清除搜索结果摘要。
  - 支持「网址检查」工具：批量只读检查索引状态，或执行“测试实际网址 + 请求编入索引”。
  - 支持多账号登录路径（`/u/0/`、`/u/1/` 等）以及简体中文、英文后台界面。
- **Bing Webmaster Tools**：
  - 支持「阻止 URL」工具：批量屏蔽单个页面或整个目录（网址及缓存 / 仅缓存）。
  - 兼容简体中文与英文后台界面。
- **IndexNow**：
  - 内置密钥生成与密钥文件（`.txt`）下载，支持自定义密钥文件地址（子目录前缀校验）及单批最高 10,000 条提交。
- **队列与导出体验**：
  - 支持粘贴网址或导入 CSV / TXT、自动去重与无效项排查、提交前核对预览、草稿本地持久化与恢复。
  - 支持安全 / 标准 / 快速三档间隔，暂停、继续、停止与断点恢复，结果搜索筛选及手动 / 完成自动导出 CSV 报告。
  - 启动前自动检测后台语言环境，非简体中文或英文页面会弹窗提示切换，避免误操作。
- **隐私说明**：
  - 无自建后端、无统计埋点、无账号或额度限制；草稿与队列记录仅保存在浏览器本地（`chrome.storage.local`）。

### 安装方法

1. 前往本仓库的 [Releases](https://github.com/Yephy/wpjzb-url-remover/releases) 下载最新 `WPJZB-URL-Remover-v*.zip`（或直接克隆本仓库）。
2. 解压后得到包含 `manifest.json` 的目录。
3. 打开 Chrome 或 Edge 的扩展管理页（`chrome://extensions` / `edge://extensions`），开启右上角「**开发者模式**」。
4. 点击「**加载已解压的扩展程序**」，选择解压出来的目录即可使用。
5. 后续升级时，将新版文件覆盖到原目录，点击扩展卡片上的「**重新加载**」即可保留本地任务记录。

### 本地打包

```bash
./scripts/package.sh
```

脚本会在 `dist/` 目录生成：
- `WPJZB-URL-Remover-v<version>.zip`（带外层目录，适合解压加载分发）
- `WPJZB-URL-Remover-v<version>-cws.zip`（`manifest.json` 位于根目录，适合上传商店后台）

---

## English

### Features

- **Google Search Console**:
  - **Removals**: Batch-submit temporary URL removals, prefix removals, and snippet clears.
  - **URL Inspection**: Bulk-inspect index status (read-only) or run live URL tests followed by indexing requests.
  - Supports multi-account URLs (`/u/0/`, `/u/1/`, etc.) and both English and Simplified Chinese console UIs.
- **Bing Webmaster Tools**:
  - **Block URLs**: Batch-block single pages or directories (URL & Cache, or Cache only) in English and Simplified Chinese consoles.
- **IndexNow**:
  - Generate keys, download verification `.txt` key files, validate optional `keyLocation` paths, and submit up to 10,000 URLs per batch.
- **Queue Management & Reporting**:
  - Paste URLs or import CSV / TXT, automatic deduplication and property validation, pre-submit preview, persistent local drafts, Safe / Standard / Fast pacing, pause/resume/stop controls, result filtering, and manual or automatic CSV export.
  - Pre-start language guard warns before running if a Google/Bing console tab is not in English or Simplified Chinese.
- **Privacy**:
  - No developer backend, no analytics, no daily quota limits. Drafts and job history remain strictly local in `chrome.storage.local`.

### Installation

1. Download the latest `WPJZB-URL-Remover-v*.zip` from [Releases](https://github.com/Yephy/wpjzb-url-remover/releases) (or clone this repository).
2. Extract the archive so `manifest.json` is inside the selected folder.
3. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.

### Packaging Locally

```bash
./scripts/package.sh
```

Generates both `dist/WPJZB-URL-Remover-v<version>.zip` (folder-wrapped for local distribution) and `dist/WPJZB-URL-Remover-v<version>-cws.zip` (flat root for web store upload).

## License

[MIT](LICENSE)
