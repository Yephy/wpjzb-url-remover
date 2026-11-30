const simplifiedChinesePattern = /^zh(?:[-_](?:cn|sg|chs|hans)(?:[-_][a-z0-9]+)*)?$/i;

export function isSimplifiedChineseTag(tag) {
  return typeof tag === 'string' && simplifiedChinesePattern.test(tag.trim());
}

export function detectLocale(overrideTag) {
  const tag = overrideTag
    ?? (typeof chrome !== 'undefined' ? chrome.i18n?.getUILanguage?.() : undefined)
    ?? (typeof navigator !== 'undefined' ? (navigator.language || navigator.languages?.[0]) : undefined)
    ?? 'en';
  return isSimplifiedChineseTag(tag) ? 'zh' : 'en';
}

export const locale = detectLocale();
export const isZh = locale === 'zh';

export function t(zh, en) {
  return isZh ? zh : en;
}

export const staticTexts = {
  'nav-services-label': t('服务', 'Services'),
  'github-link-label': t('打开 GitHub 仓库主页', 'Open GitHub repository'),
  'site-section-label': t('当前站点', 'Current site'),
  'site-checking': t('正在检测当前页面', 'Checking current page'),
  'refresh-label': t('重新检测', 'Re-check'),
  'urls-label': t('网址列表', 'URLs'),
  'clear-urls': t('清空', 'Clear'),
  'import-button': t('导入 CSV / TXT', 'Import CSV / TXT'),
  'urls-hint': t('每行一个完整网址。', 'One full URL per line.'),
  'action-label': t('操作', 'Action'),
  'action-remove': t('临时移除网址', 'Temporarily remove URL'),
  'action-cache': t('清除缓存或摘要', 'Clear cache or snippet'),
  'action-inspect': t('只检查索引状态', 'Inspect index status'),
  'action-index': t('检查并请求编入索引', 'Inspect & request indexing'),
  'scope-label': t('范围', 'Scope'),
  'scope-exact': t('单个网址', 'Single URL'),
  'scope-prefix': t('匹配网址前缀', 'URL prefix'),
  'indexnow-key-label': t('IndexNow 密钥', 'IndexNow key'),
  'generate-key': t('生成密钥', 'Generate key'),
  'download-key': t('下载密钥文件', 'Download key file'),
  'key-location-label': t('密钥文件地址（选填）', 'Key file URL (optional)'),
  'indexnow-hint': t('把密钥文件上传到网站根目录，或填写同一站点下的公开文件地址。', 'Upload the key file to your site root, or enter a public file URL on the same host.'),
  'speed-label': t('提交速度', 'Speed'),
  'speed-safe': t('安全', 'Safe'),
  'speed-standard': t('标准', 'Standard'),
  'speed-fast': t('快速', 'Fast'),
  'auto-export-label': t('批次完成时自动下载 CSV', 'Auto-download CSV when finished'),
  'keep-awake-label': t('提交时禁止电脑休眠和黑屏', 'Prevent sleep & screen off'),
  'prepare': t('预览批次', 'Preview batch'),
  'preview-title': t('提交前核对', 'Review before starting'),
  'preview-auto-export': t('批次完成时自动下载 CSV。', 'Auto-download CSV when finished.'),
  'preview-keep-awake': t('运行期间禁止电脑休眠和黑屏。', 'System sleep and display turn-off will be prevented while running.'),
  'skip-invalid': t('排除无效项并重新预览', 'Exclude invalid URLs & re-preview'),
  'edit-preview': t('返回修改', 'Back to edit'),
  'job-title': t('当前批次', 'Current batch'),
  'job-progress-label': t('批次进度', 'Batch progress'),
  'job-keep-awake-label': t('禁止电脑休眠和黑屏', 'Prevent sleep & screen off'),
  'result-search-label': t('搜索结果', 'Search results'),
  'result-status-label': t('结果状态', 'Result status'),
  'result-status-all': t('全部状态', 'All statuses'),
  'job-results-label': t('批次结果', 'Batch results'),
  'pause': t('暂停', 'Pause'),
  'resume': t('继续', 'Resume'),
  'export': t('导出 CSV', 'Export CSV'),
  'focus-tab': t('转到任务标签页', 'Go to task tab'),
  'stop': t('停止批次', 'Stop batch'),
  'discard': t('丢弃批次', 'Discard batch'),
  'new': t('新建批次', 'New batch'),
  'discard-confirm-text': t('丢弃会删除本地批次和结果。已提交到站长后台的请求仍然有效。', 'Discarding deletes the local batch and results. Requests already submitted to the webmaster console remain active.'),
  'cancel-discard': t('取消', 'Cancel'),
  'confirm-discard': t('确认丢弃', 'Confirm discard'),
  'footer-feedback': t('帮助反馈', 'Feedback'),
  'footer-open-source': t('开源信息', 'Open Source'),
  'open-source-title': t('开源与协议信息', 'Open-Source Info'),
  'close-open-source': t('收起', 'Close'),
  'open-source-body': t(
    'WPJZB URL Remover 基于 MIT 协议完全开源，永久免费、无每日条数限制。所有网址列表、草稿、密钥与任务记录均仅保存在本地浏览器中。',
    'WPJZB URL Remover is 100% open-source under the MIT License with no daily limits. All URL lists, drafts, keys, and batch histories stay strictly in local browser storage.',
  ),
  'open-source-repo': t('项目主页', 'GitHub Repo'),
  'open-source-license': t('MIT 协议', 'MIT License'),
};

export const staticPlaceholders = {
  'indexnow-key': t('输入或生成 8-128 位密钥', 'Enter or generate an 8–128 char key'),
  'key-location': t('https://example.com/密钥.txt', 'https://example.com/your-key.txt'),
  'result-search': t('网址或结果说明', 'URL or details'),
};

export const platformLabels = {
  google: {
    name: 'Google Search Console',
    remove: t('临时移除网址', 'Temporarily remove URL'),
    cache: t('清除搜索摘要', 'Clear snippet in search'),
    prefix: t('匹配网址前缀', 'URL prefix'),
    inspect: t('只检查索引状态', 'Inspect index status'),
    index: t('检查并请求编入索引', 'Inspect & request indexing'),
  },
  bing: {
    name: 'Bing Webmaster Tools',
    remove: t('屏蔽网址及缓存', 'Block URL & cache'),
    cache: t('仅屏蔽缓存', 'Cache only'),
    prefix: t('整个目录', 'Directory'),
  },
  indexnow: {
    name: 'IndexNow',
    push: t('提交网址变更通知', 'Submit URL notifications'),
  },
};

export const speedNames = {
  safe: t('安全', 'Safe'),
  standard: t('标准', 'Standard'),
  fast: t('快速', 'Fast'),
};

export const jobStatusLabels = {
  running: t('提交中', 'Running'),
  inspecting: t('检查中', 'Inspecting'),
  paused: t('已暂停', 'Paused'),
  blocked: t('等待处理', 'Action needed'),
  done: t('已完成', 'Done'),
  stopped: t('已停止', 'Stopped'),
};

export const badgeLabels = {
  paused: t('暂停', 'HOLD'),
  blocked: '!',
  stopped: t('停止', 'STOP'),
  done: t('完成', 'DONE'),
};

export const resultStatusLabels = {
  submitted: t('已提交', 'Submitted'),
  inspected: t('已检查', 'Inspected'),
  duplicate: t('重复跳过', 'Duplicate'),
  rejected: t('平台拒绝', 'Rejected'),
  uncertain: t('待确认', 'Uncertain'),
};
