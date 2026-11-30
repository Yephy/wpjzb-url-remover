import {
  isZh,
  jobStatusLabels,
  platformLabels,
  speedNames,
  staticPlaceholders,
  staticTexts,
  t,
} from "./i18n.js";
import { reportCsv, reportFilename, resultStatuses } from "./report.js";

const $ = id => document.getElementById(id);
const googleInspectionPage = "https://search.google.com/search-console/inspect";
const indexNowKeyPattern = /^[a-zA-Z0-9-]{8,128}$/u;
const serviceButtons = [...document.querySelectorAll("[data-platform]")];
let tabId;
let context;
let preferredPlatform;
let preview;
let job;
let editingNewBatch = false;
let confirmingDiscard = false;
let busy = false;
let draftWrite = Promise.resolve();

function applyTranslations() {
  document.documentElement.lang = isZh ? "zh-CN" : "en";
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const value = staticTexts[element.dataset.i18n];
    if (value !== undefined) element.textContent = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) {
    const value = staticPlaceholders[element.dataset.i18nPlaceholder];
    if (value !== undefined) element.placeholder = value;
  }
  for (const element of document.querySelectorAll("[data-i18n-aria]")) {
    const value = staticTexts[element.dataset.i18nAria];
    if (value !== undefined) element.setAttribute("aria-label", value);
  }
}

applyTranslations();

function saveDraft() {
  const draft = {
    platform: preferredPlatform || context?.platform,
    text: $("urls").value,
    action: $("action").value,
    scope: $("scope").value,
    speed: $("speed").value,
    autoExport: $("auto-export").checked,
    keepAwake: $("keep-awake").checked,
    key: $("indexnow-key").value,
    keyLocation: $("key-location").value,
    previewContext: preview?.context || null,
    baseJobId: job?.id || null,
  };
  draftWrite = draftWrite.catch(() => {}).then(() => chrome.storage.local.set({ draft }));
  return draftWrite;
}

function clearDraft() {
  draftWrite = draftWrite.catch(() => {}).then(() => chrome.storage.local.remove("draft"));
  return draftWrite;
}

function saveDraftInBackground() {
  saveDraft().catch(() => setNotice(t("草稿保存失败，请检查扩展的本地存储。", "Failed to save draft. Check local extension storage.")));
}

function setNotice(message) {
  $("notice").textContent = message;
  $("notice").hidden = !message;
}

function operation(platform, action, scope) {
  const labels = platformLabels[platform];
  if (platform === "indexnow") return labels.push;
  return `${labels[action]} · ${scope === "exact" ? t("单个网址", "Single URL") : labels.prefix}`;
}

function speedDisplay(speed) {
  const name = speedNames[speed || "standard"];
  return isZh ? `${name}档` : `${name} pacing`;
}

function isInspectionAction(action) {
  return action === "inspect" || action === "index";
}

function hasEnded(status) {
  return status === "done" || status === "stopped";
}

async function request(type, payload) {
  const response = await chrome.runtime.sendMessage({ type, ...payload });
  if (!response?.ok) throw new Error(response?.error || t("扩展后台没有返回结果，请重新检测页面。", "Background service did not respond. Re-check the page."));
  return response;
}

function renderInputs() {
  const platform = context?.platform;
  const isIndexNow = platform === "indexnow";
  const isGoogle = platform === "google";
  const onInspectionPage = isGoogle && context.page === googleInspectionPage;
  const labels = platformLabels[platform];
  const action = $("action");
  const scope = $("scope");
  const prefix = scope.options[1];
  $("removal-options").hidden = isIndexNow;
  $("indexnow-options").hidden = !isIndexNow;
  for (const id of ["indexnow-key", "key-location", "generate-key"]) $(id).disabled = busy || !isIndexNow;
  $("download-key").disabled = busy || !isIndexNow || !indexNowKeyPattern.test($("indexnow-key").value.trim());
  action.disabled = busy || isIndexNow;
  for (const option of action.options) {
    const inspection = isInspectionAction(option.value);
    option.hidden = inspection && !isGoogle;
    option.disabled = inspection ? !isGoogle : onInspectionPage;
  }
  if (onInspectionPage && !isInspectionAction(action.value)) action.value = "inspect";
  if (platform === "bing" && isInspectionAction(action.value)) action.value = "remove";
  const inspecting = isGoogle && isInspectionAction(action.value);
  scope.disabled = busy || isIndexNow || inspecting;
  prefix.disabled = isGoogle && (action.value === "cache" || inspecting);
  if (prefix.disabled && scope.value === "prefix") scope.value = "exact";
  if (labels && !isIndexNow) {
    action.options[0].textContent = labels.remove;
    action.options[1].textContent = labels.cache;
    prefix.textContent = labels.prefix;
  }
  const hint = $("scope-hint");
  hint.hidden = isIndexNow || (!inspecting && scope.value !== "prefix");
  if (inspecting) {
    hint.textContent = action.value === "inspect"
      ? t("逐个记录 Google 返回的索引状态。", "Records index status returned by Google for each URL.")
      : t("逐个检查网址并记录 Google 的索引请求反馈。", "Inspects each URL, runs a live test, and requests indexing.");
  } else {
    hint.textContent = platform === "bing"
      ? t("会影响目录内所有网址。请输入以 / 结尾且不含查询参数的目录网址。", "Affects all URLs inside the directory. End with / and omit query parameters.")
      : t("匹配此前缀的所有网址都会受影响。", "All URLs matching this prefix will be affected.");
  }
  $("prepare").disabled = busy || !context || !$("urls").value.trim() || (isIndexNow && !$("indexnow-key").value.trim());
}

function canStart() {
  return !!preview && preview.urls.length > 0 && preview.rejected.length === 0;
}

function fillList(list, entries) {
  list.replaceChildren(...entries.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  list.hidden = entries.length === 0;
}

function renderPreview() {
  const section = $("preview");
  section.hidden = !preview || !context || (!!job && (!hasEnded(job.status) || job.inFlight || !editingNewBatch));
  if (section.hidden) return;

  const { context: target, urls, duplicates, rejected, action, scope, speed } = preview;
  $("preview-summary").textContent = isZh
    ? `${urls.length} 条有效网址 · ${operation(target.platform, action, scope)} · ${speedDisplay(speed)}`
    : `${urls.length} valid URL${urls.length === 1 ? "" : "s"} · ${operation(target.platform, action, scope)} · ${speedDisplay(speed)}`;
  $("preview-property").textContent = t(`站点 ${target.property}`, `Property ${target.property}`);
  $("preview-duplicates").hidden = !duplicates;
  $("preview-duplicates").textContent = isZh
    ? `已略过 ${duplicates} 条重复网址。`
    : `Skipped ${duplicates} duplicate URL${duplicates === 1 ? "" : "s"}.`;
  $("preview-auto-export").hidden = !(preview.autoExport ?? $("auto-export").checked);
  $("preview-keep-awake").hidden = !(preview.keepAwake ?? $("keep-awake").checked);
  $("preview-problems").hidden = !rejected.length;
  $("preview-problems").textContent = isZh
    ? `有 ${rejected.length} 行需要修改。${rejected.length > 20 ? "下方列出前 20 行。" : ""}`
    : `${rejected.length} line${rejected.length === 1 ? "" : "s"} need attention.${rejected.length > 20 ? " Showing first 20 below." : ""}`;
  fillList(
    $("preview-rejected"),
    rejected.slice(0, 20).map(({ line, value, reason }) =>
      t(`第 ${line} 行 · ${reason}${value ? ` · ${value}` : ""}`, `Line ${line} · ${reason}${value ? ` · ${value}` : ""}`)),
  );
  $("skip-invalid").hidden = !urls.length || !rejected.length;
  $("skip-invalid").disabled = busy;
  $("start").hidden = !canStart();
  $("start").disabled = busy || !canStart();
  $("start").textContent = isZh
    ? `确认${action === "inspect" ? "检查" : "提交"}这 ${urls.length} 条网址`
    : `Confirm & ${action === "inspect" ? "inspect" : "submit"} ${urls.length} URL${urls.length === 1 ? "" : "s"}`;
  $("edit-preview").disabled = busy;
}

function matchesJobSite() {
  if (job.context.platform === "indexnow") return true;
  if (!context || context.platform !== job.context.platform || context.property !== job.context.property) return false;
  return context.page === job.context.page || (context.platform === "google" && isInspectionAction(job.action));
}

function renderResults() {
  const results = job?.results ?? [];
  const status = $("result-status").value;
  const query = $("result-search").value.trim().toLowerCase();
  const matched = results.filter(result =>
    (!status || result.status === status) && (!query || `${result.url} ${result.message ?? ""}`.toLowerCase().includes(query)));
  $("result-filters").hidden = !results.length;
  $("result-match-count").textContent = isZh
    ? `匹配 ${matched.length} / ${results.length} 条${matched.length > 100 ? "，显示最近 100 条" : ""}`
    : `Matched ${matched.length} / ${results.length}${matched.length > 100 ? " (showing latest 100)" : ""}`;
  fillList($("job-results"), matched.slice(-100).reverse().map(result =>
    `${resultStatuses[result.status]} · ${result.url}${result.message ? ` · ${result.message}` : ""}`));
}

function renderJob() {
  const section = $("job");
  section.hidden = !job || (hasEnded(job.status) && !job.inFlight && editingNewBatch);
  if (section.hidden) return;

  const { status, context: target, urls, results, nextIndex, note, scope, action, speed, inFlight, keepAwake } = job;
  $("job-status").textContent = status === "running" && action === "inspect" ? jobStatusLabels.inspecting : jobStatusLabels[status];
  $("job-status").dataset.status = status;
  $("job-property").textContent = `${platformLabels[target.platform].name} · ${target.property} · ${operation(target.platform, action, scope)} · ${speedDisplay(speed)}`;
  $("job-progress").max = urls.length;
  $("job-progress").value = nextIndex;
  $("job-count").textContent = isZh
    ? `${nextIndex} / ${urls.length} 条已处理`
    : `${nextIndex} / ${urls.length} processed`;
  const counts = { submitted: 0, inspected: 0, duplicate: 0, rejected: 0, uncertain: 0 };
  for (const result of results) {
    if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
  }
  const totals = [];
  if (action !== "inspect" || counts.submitted) totals.push(t(`已提交 ${counts.submitted}`, `Submitted ${counts.submitted}`));
  if (action === "inspect" || counts.inspected) totals.push(t(`已检查 ${counts.inspected}`, `Inspected ${counts.inspected}`));
  totals.push(t(`拒绝 ${counts.rejected}`, `Rejected ${counts.rejected}`), t(`待确认 ${counts.uncertain}`, `Uncertain ${counts.uncertain}`));
  if (counts.duplicate) totals.push(t(`重复跳过 ${counts.duplicate}`, `Duplicate ${counts.duplicate}`));
  $("job-results-count").textContent = totals.join(" · ");
  const canResume = status === "paused" || status === "blocked";
  const sameSite = matchesJobSite();
  const siteHint = canResume && !sameSite
    ? t("请打开当前批次对应的站长后台页面后继续。", "Open the matching webmaster console page for this batch to resume.")
    : "";
  $("job-keep-awake-wrap").hidden = hasEnded(status);
  $("job-keep-awake").checked = !!keepAwake;
  $("job-keep-awake").disabled = busy;
  $("job-note").textContent = [note, siteHint].filter(Boolean).join(" ");
  $("job-note").hidden = !$("job-note").textContent;
  renderResults();
  $("pause").hidden = status !== "running";
  $("pause").disabled = busy;
  $("resume").hidden = !canResume;
  $("resume").disabled = busy || !sameSite || !!inFlight;
  $("focus-tab").hidden = !Number.isInteger(job.tabId);
  $("focus-tab").disabled = busy;
  $("stop").hidden = hasEnded(status);
  $("stop").disabled = busy;
  const canDiscard = canResume || status === "stopped";
  $("discard").hidden = !canDiscard;
  $("discard").disabled = busy || !!inFlight;
  if (!canDiscard || inFlight) confirmingDiscard = false;
  $("discard-confirm").hidden = !confirmingDiscard;
  $("confirm-discard").disabled = busy;
  $("export").hidden = results.length === 0;
  $("new").hidden = !hasEnded(status);
  $("new").disabled = busy || !context || !!inFlight;
}

function render() {
  const activePlatform = preferredPlatform || context?.platform;
  for (const button of serviceButtons) {
    button.disabled = busy;
    button.setAttribute("aria-pressed", String(button.dataset.platform === activePlatform));
  }
  $("compose").hidden = !!preview || !context || (!!job && (!hasEnded(job.status) || job.inFlight || !editingNewBatch));
  $("refresh").hidden = activePlatform === "indexnow";
  $("refresh").disabled = busy;
  for (const id of ["urls", "clear-urls", "speed", "import-button", "auto-export", "keep-awake"]) $(id).disabled = busy;
  renderInputs();
  renderPreview();
  renderJob();
}

function invalidatePreview() {
  preview = null;
  setNotice("");
  render();
}

async function act(callback) {
  if (busy) return;
  busy = true;
  setNotice("");
  render();
  try {
    await callback();
  } catch (error) {
    setNotice(error.message);
  } finally {
    busy = false;
    render();
  }
}

async function refreshContext() {
  invalidatePreview();
  context = null;
  $("site-platform").dataset.ready = "false";
  $("site-platform").textContent = t("正在检测当前页面", "Checking current page");
  $("site-property").textContent = "";
  if (preferredPlatform === "indexnow") {
    context = { platform: "indexnow" };
    $("site-platform").textContent = "IndexNow";
    $("site-platform").dataset.ready = "true";
    $("site-property").textContent = t("每批使用同一个站点和对应的密钥。", "Each batch targets one host and its verification key.");
    return;
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tab?.id;
    if (tabId === undefined) throw new Error(t("当前窗口没有活动标签页。", "No active tab in the current window."));
    ({ context } = await request("context", { tabId, platform: preferredPlatform }));
    $("site-platform").textContent = platformLabels[context.platform].name;
    $("site-platform").dataset.ready = "true";
    $("site-property").textContent = context.property;
  } catch (error) {
    $("site-platform").textContent = t("当前页面未绑定", "Page not connected");
    $("site-property").textContent = error.message;
    if (/(?:语言|language)/iu.test(error.message)) setNotice(error.message);
  }
}

function formPayload() {
  const { platform } = context;
  const fields = {
    platform,
    text: $("urls").value,
    speed: $("speed").value,
    autoExport: $("auto-export").checked,
    keepAwake: $("keep-awake").checked,
  };
  if (platform === "indexnow") {
    return { ...fields, key: $("indexnow-key").value.trim(), keyLocation: $("key-location").value.trim() };
  }
  return { ...fields, tabId, scope: $("scope").value, action: $("action").value };
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportResults() {
  const blob = new Blob([reportCsv(job)], { type: "text/csv;charset=utf-8" });
  downloadFile(blob, reportFilename(job));
}

function urlsFromCsv(source) {
  const csv = source.replace(/^\uFEFF/u, "");
  const field = /("(?:[^"]|"")*"|[^",\r\n]*)(,|\r\n?|\n|$)/uy;
  const rows = [];
  let row = [];
  while (field.lastIndex < csv.length) {
    const match = field.exec(csv);
    if (!match) throw new Error(t("CSV 格式无效。请检查带引号的字段或使用 TXT 文件。", "Invalid CSV format. Check quoted fields or import a TXT file."));
    const [, value, separator] = match;
    row.push(value.startsWith('"') ? value.slice(1, -1).replaceAll('""', '"') : value);
    if (separator !== ",") {
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    }
  }
  if (row.length) rows.push(row);
  const header = rows[0]?.findIndex(value => /^(url|网址|链接)$/iu.test(value.trim())) ?? -1;
  const data = header < 0 ? rows : rows.slice(1);
  const urls = data.map(values => values[Math.max(header, 0)]?.trim() || "");
  if (urls.some(url => /[\r\n]/u.test(url))) throw new Error(t("CSV 的网址字段需要每行只包含一个网址。", "CSV URL cells must contain only one URL per row."));
  return urls.join("\n");
}

$("refresh").addEventListener("click", () => act(async () => {
  await refreshContext();
  if (editingNewBatch || !job) await saveDraft();
}));
for (const button of serviceButtons) {
  button.addEventListener("click", () => act(async () => {
    preferredPlatform = button.dataset.platform;
    await refreshContext();
    if (editingNewBatch || !job) await saveDraft();
  }));
}
for (const [id, event] of [["urls", "input"], ["action", "change"], ["scope", "change"], ["speed", "change"],
  ["auto-export", "change"], ["keep-awake", "change"], ["indexnow-key", "input"], ["key-location", "input"]]) {
  $(id).addEventListener(event, () => {
    invalidatePreview();
    saveDraftInBackground();
  });
}
$("clear-urls").addEventListener("click", () => {
  $("urls").value = "";
  invalidatePreview();
  saveDraftInBackground();
  $("urls").focus();
});
$("generate-key").addEventListener("click", () => {
  $("indexnow-key").value = crypto.randomUUID().replaceAll("-", "");
  invalidatePreview();
  saveDraftInBackground();
});
$("download-key").addEventListener("click", () => {
  const key = $("indexnow-key").value.trim();
  if (indexNowKeyPattern.test(key)) downloadFile(new Blob([key], { type: "text/plain;charset=utf-8" }), `${key}.txt`);
});
$("import-button").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", event => act(async () => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const data = await file.text();
    $("urls").value = /\.csv$/iu.test(file.name) ? urlsFromCsv(data) : data;
    invalidatePreview();
    await saveDraft();
  } finally {
    event.target.value = "";
  }
}));
$("compose").addEventListener("submit", event => {
  event.preventDefault();
  act(async () => {
    ({ preview } = await request("prepare", formPayload()));
    await saveDraft();
  });
});
$("edit-preview").addEventListener("click", () => {
  invalidatePreview();
  saveDraftInBackground();
  $("urls").focus();
});
$("skip-invalid").addEventListener("click", () => act(async () => {
  if (!preview?.urls.length || !preview.rejected.length) return;
  $("urls").value = preview.urls.join("\n");
  preview = null;
  ({ preview } = await request("prepare", formPayload()));
  await saveDraft();
}));
$("start").addEventListener("click", () => act(async () => {
  if (!canStart()) return;
  await request("start", { ...formPayload(), expectedContext: preview.context });
  await clearDraft();
  preview = null;
  $("urls").value = "";
}));
$("job-keep-awake").addEventListener("change", event => {
  const keepAwake = event.target.checked;
  act(() => request("keepAwake", { tabId: job.tabId, keepAwake }));
});
$("pause").addEventListener("click", () => act(() => request("pause", { tabId: job.tabId })));
$("resume").addEventListener("click", () => act(() => request("resume", { tabId: job.context.platform === "indexnow" ? job.tabId : tabId })));
$("focus-tab").addEventListener("click", () => act(() => request("focus", { tabId: job.tabId })));
$("stop").addEventListener("click", () => act(() => request("stop", { tabId: job.tabId })));
$("discard").addEventListener("click", () => {
  confirmingDiscard = true;
  render();
  $("cancel-discard").focus();
});
$("cancel-discard").addEventListener("click", () => {
  confirmingDiscard = false;
  render();
  $("discard").focus();
});
$("confirm-discard").addEventListener("click", () => act(async () => {
  await request("discard", { tabId: job.tabId });
  confirmingDiscard = false;
}));
$("new").addEventListener("click", () => {
  editingNewBatch = true;
  $("result-search").value = "";
  $("result-status").value = "";
  invalidatePreview();
  saveDraftInBackground();
  $("urls").focus();
});
$("export").addEventListener("click", exportResults);
$("open-source-btn").addEventListener("click", () => {
  const panel = $("open-source-panel");
  const open = panel.hidden;
  panel.hidden = !open;
  $("open-source-btn").setAttribute("aria-expanded", String(open));
});
$("close-open-source").addEventListener("click", () => {
  $("open-source-panel").hidden = true;
  $("open-source-btn").setAttribute("aria-expanded", "false");
  $("open-source-btn").focus();
});
for (const [status, label] of Object.entries(resultStatuses)) $("result-status").add(new Option(label, status));
$("result-status").addEventListener("change", renderResults);
$("result-search").addEventListener("input", renderResults);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.job) return;
  job = changes.job.newValue;
  if (!hasEnded(job?.status) || job.inFlight) editingNewBatch = false;
  render();
});

act(async () => {
  const saved = await chrome.storage.local.get(["job", "draft"]);
  job = saved.job;
  const draft = saved.draft;
  const restore = draft && (!job || (hasEnded(job.status) && !job.inFlight && (job.id || null) === draft.baseJobId));
  if (restore) {
    editingNewBatch = true;
    preferredPlatform = draft.platform;
    $("urls").value = draft.text || "";
    $("action").value = draft.action || "remove";
    $("scope").value = draft.scope || "exact";
    $("speed").value = draft.speed || "standard";
    $("auto-export").checked = !!draft.autoExport;
    $("keep-awake").checked = !!draft.keepAwake;
    $("indexnow-key").value = draft.key || "";
    $("key-location").value = draft.keyLocation || "";
  } else if (job?.context.platform === "indexnow") preferredPlatform = "indexnow";
  await refreshContext();
  if (restore && draft.previewContext && context) {
    const result = await request("prepare", formPayload());
    const target = result.preview.context;
    if (target.platform === draft.previewContext.platform && target.property === draft.previewContext.property &&
        target.page === draft.previewContext.page) {
      preview = result.preview;
    } else {
      setNotice(t("当前站点与草稿预览时不同，请核对后重新预览。", "Current property differs from the saved draft preview. Review and re-preview."));
    }
  }
});
