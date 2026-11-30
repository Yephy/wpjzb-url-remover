import { badgeLabels, locale, t } from './i18n.js';
import { pushIndexNow } from './indexnow.js';
import { batching, isGoogleInspectUrl, platformFor, prepareIndexNow, prepareQueue, sameContext } from './queue.js';
import { reportCsv, reportFilename } from './report.js';

const store = chrome.storage.local;
const readJob = async () => (await store.get('job')).job;

function syncKeepAwake(job) {
  if (!chrome.power) return;
  try {
    if (job?.status === 'running' && job.keepAwake) {
      chrome.power.requestKeepAwake('display');
    } else {
      chrome.power.releaseKeepAwake();
    }
  } catch {}
}

async function saveJob(job) {
  await store.set({ job });
  syncKeepAwake(job);
  if (chrome.action) {
    const badge = job.status === 'running' ? String(Math.round(job.nextIndex / job.urls.length * 100)) :
      badgeLabels[job.status];
    await chrome.action.setBadgeText({ text: badge || '' }).catch(() => {});
    await chrome.action.setBadgeBackgroundColor({ color: job.status === 'blocked' ? '#c2410c' : '#0284c7' }).catch(() => {});
  }
}

let pending = Promise.resolve();
let runner;

function serialized(work) {
  const result = pending.then(work);
  pending = result.catch(() => {});
  return result;
}

async function execute(tabId, command, expected, item) {
  if (command === 'submit') {
    const file = ['inspect', 'index'].includes(item.action) ? 'inspection' : expected.platform;
    await chrome.scripting.executeScript({ target: { tabId }, files: [`${file}.js`] });
  }
  const [execution] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [command, expected ?? null, item ?? null, locale],
    func: async (operation, expectedContext, input, uiLang) => {
      globalThis.__wpjzbLang = uiLang;
      const zh = uiLang === 'zh';
      const adapter = globalThis.webmasterRemovalAdapter;
      try {
        const context = adapter.getContext();
        if (operation === 'context') return { context };
        if (context.platform !== expectedContext.platform || context.property !== expectedContext.property ||
            context.page !== expectedContext.page) {
          return {
            status: 'blocked',
            message: zh ? '当前站点资源或工具页面已切换。' : 'The selected site property or console page changed.',
          };
        }
      } catch (error) {
        return {
          status: 'blocked',
          message: error.message || (zh ? '无法识别当前站长后台。' : 'Could not recognize the current webmaster console page.'),
        };
      }
      if (operation === 'reconcile') return adapter.reconcile ? adapter.reconcile(input) : [];
      return adapter.submit(input);
    },
  });
  return execution?.result;
}

async function identifyTab(tabId, expectedPlatform, action) {
  if (!Number.isInteger(tabId)) throw new Error(t('请从站长后台标签页打开扩展。', 'Open the extension from a webmaster console tab.'));
  const tab = await chrome.tabs.get(tabId);
  if (!tab.active) throw new Error(t('请切换到相应的站长后台标签页。', 'Switch to the target webmaster console tab.'));
  const platform = platformFor(tab.url);
  if (expectedPlatform && expectedPlatform !== platform) throw new Error(t('当前标签页与所选平台不一致。', 'Current tab does not match the selected platform.'));
  const onInspectPage = platform === 'google' && isGoogleInspectUrl(tab.url);
  if (onInspectPage && ['remove', 'cache'].includes(action)) {
    throw new Error(t('请在 Google 的「移除」页面提交移除或清除摘要请求。', 'Open Google Search Console Removals to submit URL removal or snippet-clear requests.'));
  }
  const inspect = ['inspect', 'index'].includes(action) || onInspectPage;
  const file = platform === 'google' && inspect ? 'inspection' : platform;
  await chrome.scripting.executeScript({ target: { tabId }, files: [`${file}.js`] });
  const result = await execute(tabId, 'context');
  if (result?.context?.platform !== platform || !result.context.property) {
    throw new Error(result?.message || t('无法读取当前选中的站点资源。', 'Could not read the currently selected site property.'));
  }
  return result.context;
}

function record(job, url, status, message) {
  job.results.push({ url, status, message });
  job.nextIndex += 1;
}

async function recoverJob() {
  const job = await readJob();
  if (!job || runner || (job.status !== 'running' && !job.inFlight)) {
    if (!runner) syncKeepAwake(job);
    return job;
  }
  job.status = 'blocked';
  if (job.inFlight) {
    job.note = t('浏览器中断了一条进行中的请求。请到平台核对该 URL 的记录。', 'The browser interrupted an in-flight request. Check that URL on the platform.');
    for (const url of job.urls.slice(job.nextIndex, job.nextIndex + job.inFlightCount)) {
      record(job, url, 'uncertain', job.note);
    }
    delete job.inFlight;
    delete job.inFlightCount;
  } else {
    job.note = t('浏览器中断了队列，请重新打开同一站点的工具页继续。', 'The browser interrupted the queue. Re-open the same console page to resume.');
  }
  await saveJob(job);
  return job;
}

async function run() {
  for (;;) {
    const job = await serialized(async () => {
      const current = await readJob();
      if (current?.status !== 'running') return null;
      const batchSize = current.indexNow ? batching(current.speed).batchSize : 1;
      current.inFlight = current.urls[current.nextIndex];
      current.inFlightCount = Math.min(batchSize, current.urls.length - current.nextIndex);
      await saveJob(current);
      return current;
    });
    if (!job) return;

    const urls = job.urls.slice(job.nextIndex, job.nextIndex + job.inFlightCount);
    let result;
    const receiptKey = job.context.platform === 'google' && ['remove', 'cache'].includes(job.action)
      ? `removal-receipt-${crypto.randomUUID()}` : null;
    try {
      result = job.indexNow
        ? await pushIndexNow(job.context.property, job.indexNow, urls)
        : await execute(job.tabId, 'submit', job.context, { url: urls[0], scope: job.scope, action: job.action, ...(receiptKey && { receiptKey }) });
      if (!['submitted', 'inspected', 'duplicate', 'rejected', 'blocked', 'uncertain'].includes(result?.status)) {
        throw new Error(t('站长后台未返回可确认的结果。', 'The console did not return a verifiable outcome.'));
      }
    } catch (error) {
      const receipt = receiptKey && (await store.get(receiptKey))[receiptKey];
      if (receipt?.status === 'duplicate' && receipt.url === urls[0] && receipt.scope === job.scope &&
          receipt.action === job.action && receipt.property === job.context.property) {
        result = {
          status: 'duplicate',
          message: t('Google 确认该网址已有一项有效请求。', 'Google confirmed an active request already exists for this URL.'),
        };
      } else {
        const detail = typeof error?.message === 'string' ? error.message.slice(0, 200) : t('未知错误', 'Unknown error');
        result = {
          status: 'uncertain',
          message: t(`执行结果未能返回（${detail}）。请核对该 URL 的请求记录。`, `No result returned (${detail}). Check this URL on the platform.`),
        };
      }
    }
    if (receiptKey) await store.remove(receiptKey);

    const keepRunning = await serialized(async () => {
      const current = await readJob();
      if (current?.id !== job.id) return false;
      delete current.inFlight;
      delete current.inFlightCount;
      if (result.status !== 'blocked') {
        for (const url of urls) record(current, url, result.status, result.message);
      }
      if (current.status !== 'stopped' && (result.status === 'blocked' || result.status === 'uncertain')) {
        current.status = 'blocked';
        current.note = result.message;
        if (Number.isFinite(result.retryAt) && result.retryAt > Date.now()) {
          const when = new Date(result.retryAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US');
          current.note += t(` 建议在 ${when} 后继续。`, ` Recommended to resume after ${when}.`);
        }
      } else if (current.status !== 'stopped' && current.nextIndex === current.urls.length) {
        current.status = 'done';
        delete current.note;
        delete current.indexNow;
      }
      if (current.status === 'stopped') current.note = t('已停止，处理记录已保留。', 'Stopped. Processed records are kept.');
      if (current.status === 'paused') current.note = t('已暂停。', 'Paused.');
      await saveJob(current);
      if (current.status === 'done') await exportCompleted(current);
      return current.status === 'running';
    });
    if (!keepRunning) return;
    await new Promise((resolve) => setTimeout(resolve, batching(job.speed).delay));
  }
}

async function exportCompleted(job) {
  if (!job.autoExport || job.reportDownloadId !== undefined) return;
  try {
    job.reportDownloadId = await chrome.downloads.download({
      url: `data:text/csv;charset=utf-8,${encodeURIComponent(reportCsv(job))}`,
      filename: reportFilename(job), saveAs: false,
    });
  } catch {
    job.note = t('自动下载报告失败，可在扩展中手动导出 CSV。', 'Auto-download failed. You can still export CSV manually.');
  }
  await saveJob(job);
}

function startRunner() {
  if (!runner) {
    const heartbeat = setInterval(() => store.get('job').catch(() => {}), 20000);
    runner = run().catch((error) => console.error('Queue error', error)).finally(() => {
      clearInterval(heartbeat);
      runner = null;
    });
  }
}

async function reconcileResults(job) {
  const items = job.results.filter(result => result.status === 'uncertain').map(result => ({
    url: result.url, scope: job.scope, action: job.action,
  }));
  if (!items.length) return;
  let confirmed;
  try {
    confirmed = await execute(job.tabId, 'reconcile', job.context, items);
  } catch {
    return;
  }
  if (!Array.isArray(confirmed)) return;
  for (const result of job.results) {
    if (result.status === 'uncertain' && confirmed.includes(result.url)) {
      result.status = 'submitted';
      result.message = t('已核对站长后台中的对应申请记录。', 'Verified against the webmaster console history.');
    }
  }
}

async function handle(message) {
  const { type, tabId, platform } = message;
  const job = await recoverJob();

  if (type === 'context') return { context: await identifyTab(tabId, platform) };
  if (type === 'prepare' || type === 'start') {
    const { preview, indexNow } = platform === 'indexnow'
      ? prepareIndexNow(message)
      : { preview: prepareQueue({ ...message, context: await identifyTab(tabId, platform, message.action) }) };
    preview.autoExport = message.autoExport === true;
    preview.keepAwake = message.keepAwake === true;
    if (type === 'prepare') return { preview };
    if (job && (!['done', 'stopped'].includes(job.status) || job.inFlight)) {
      throw new Error(t('请先完成或清除现有队列。', 'Finish or discard the current queue first.'));
    }
    const { context, urls, scope, action, speed } = preview;
    if (!sameContext(context, message.expectedContext) || preview.rejected.length || !preview.urls.length) {
      throw new Error(t('预览数据或所选站点已变化，请重新确认。', 'Preview data or selected property changed. Re-preview before starting.'));
    }
    await saveJob({
      id: crypto.randomUUID(), tabId: indexNow ? null : tabId, status: 'running',
      context, urls, scope, action, speed, autoExport: preview.autoExport, keepAwake: preview.keepAwake,
      nextIndex: 0, results: [], ...(indexNow && { indexNow }),
    });
    startRunner();
    return {};
  }

  if (!job) throw new Error(t('当前没有任务。', 'No active batch.'));
  if (type === 'focus' && Number.isInteger(job.tabId)) {
    const target = await chrome.tabs.update(job.tabId, { active: true });
    await chrome.windows.update(target.windowId, { focused: true });
    return {};
  }
  if (type === 'keepAwake' && job.tabId === tabId && !['done', 'stopped'].includes(job.status)) {
    job.keepAwake = message.keepAwake === true;
    await saveJob(job);
    return {};
  }
  if (type === 'stop' && job.tabId === tabId && !['done', 'stopped'].includes(job.status)) {
    job.status = 'stopped';
    job.note = job.inFlight
      ? t('当前请求结束后停止。', 'Stopping after the current request.')
      : t('已停止，处理记录已保留。', 'Stopped. Processed records are kept.');
    await saveJob(job);
    return {};
  }
  if (type === 'pause' && job.tabId === tabId && job.status === 'running') {
    job.status = 'paused';
    job.note = job.inFlight
      ? t('当前请求结束后暂停。', 'Pausing after the current request.')
      : t('已暂停。', 'Paused.');
    await saveJob(job);
    return {};
  }
  if (type === 'discard' && job.tabId === tabId && job.status !== 'running' && !job.inFlight) {
    await store.remove('job');
    syncKeepAwake(null);
    if (chrome.action) await chrome.action.setBadgeText({ text: '' });
    return {};
  }
  if (type === 'resume' && ['paused', 'blocked'].includes(job.status) && !job.inFlight) {
    if (!job.indexNow) {
      if (!sameContext(await identifyTab(tabId, job.context.platform, job.action), job.context)) {
        throw new Error(t('请在原站点资源的工具页继续。', 'Resume on the same property console page.'));
      }
      job.tabId = tabId;
      await reconcileResults(job);
    }
    job.status = job.nextIndex === job.urls.length ? 'done' : 'running';
    delete job.note;
    if (job.status === 'done') delete job.indexNow;
    await saveJob(job);
    if (job.status === 'done') await exportCompleted(job);
    if (job.status === 'running') startRunner();
    return {};
  }
  throw new Error(t('任务状态已变化，请重新查看。', 'Batch status changed. Refresh to check.'));
}

chrome.runtime.onStartup?.addListener(() => {
  serialized(() => recoverJob()).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!message || sender.url !== chrome.runtime.getURL('popup.html')) return false;
  serialized(() => handle(message)).then(
    (data) => reply({ ok: true, ...data }),
    (error) => reply({ ok: false, error: error.message || t('操作失败。', 'Action failed.') }),
  );
  return true;
});
