(() => {
  const page = 'https://search.google.com/search-console/inspect';
  const inspectPath = /^(?:\/u\/\d+)?\/search-console\/inspect\/?$/u;
  const removalsPath = /^(?:\/u\/\d+)?\/search-console\/removals\/?$/u;
  const controls = 'button,[role="button"],[role="tab"]';
  const headings = 'h1,h2,h3,h4,[role="heading"],.UZY8u';
  const reportText = `${headings},span,p,div,td`;
  const dialogs = 'dialog[open],[role="dialog"],[role="alertdialog"]';
  const feedback = `${dialogs},[role="alert"],[role="status"]`;
  const liveLabels = ['test live url', '测试实际网址', '测试实际版本'];
  const indexedLabels = ['google index', 'google 索引', 'google 索引数据'];
  const requestLabels = ['request indexing', '请求编入索引', '请求将网址编入索引'];
  const closeLabels = ['got it', 'ok', 'close', 'done', '知道了', '我知道了', '确定', '关闭', '完成'];
  const inspectField = /^(?:inspect any url(?: in .+)?|inspect url|url inspection|检查(?:任意|任何)?网址|检查.+中的(?:任意|任何)?网址|网址检查)$/iu;
  const indexed = /^(?:URL is on Google(?:, but has issues)?|URL is not on Google|URL is unknown to Google|URL is an alternate version|网址已收录到 Google|此网址已显示在 Google 搜索结果中，但有问题|网址尚未收录到 Google|此网址是备用版本)$/iu;
  const liveEligible = /^(?:URL is available to Google(?:, but has issues)?|网址可编入 Google 索引(?:，但存在一些问题)?)$/iu;
  const liveIneligible = /^(?:URL is not available to Google|网址无法编入 Google 索引)$/iu;
  const knownReason = /^(?:page is (?:not )?indexed\b|page with redirect\b|crawled.{0,5}currently not indexed\b|discovered.{0,5}currently not indexed\b|网页(?:已|未)编入索引|已抓取.{0,5}尚未编入索引|已发现.{0,5}尚未编入索引|网页会自动重定向)/iu;
  const quota = /\b(?:quota exceeded|daily quota|daily limit|too many requests|try (?:submitting .{0,40} )?again tomorrow)\b|超(?:出|过).{0,14}(?:配额|上限)|配额(?:已)?用尽|配额已用完|请求过多|请明天重试/iu;
  const rejected = /^(?:indexing request rejected|url not in property|索引编制请求(?:遭拒|被拒绝)|编入索引请求(?:遭拒|被拒绝)|请求编入索引(?:遭拒|被拒绝)|网址不在(?:当前|此)?资源中|网址不属于(?:当前|此)?资源)[.。!！]?$/iu;
  const accepted = /^(?:indexing requested|已请求(?:将网址)?编入索引|已提交索引编制请求|已提交编入索引请求)[.。!！]?$/iu;

  const clean = value => value?.replace(/\s+/gu, ' ').trim() ?? '';
  const text = element => clean(element?.innerText || element?.textContent);
  const visible = element => !!element?.isConnected && !element.closest('[hidden],[inert],[aria-hidden="true"]') &&
    !!element.getClientRects().length && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const all = (root, selector) => [...root.querySelectorAll(selector)].filter(visible);
  const unique = list => list.length === 1 ? list[0] : null;

  const supportedLang = /^(?:en(?:-[a-z0-9]+)*|zh(?:-(?:cn|sg|chs|hans)(?:-[a-z0-9]+)*)?)$/i;
  const simplifiedUiLang = /^zh(?:[-_](?:cn|sg|chs|hans)(?:[-_][a-z0-9]+)*)?$/i;
  const msg = (zh, en) => {
    const lang = globalThis.__wpjzbLang ?? (typeof navigator !== 'undefined' && simplifiedUiLang.test(navigator.language || '') ? 'zh' : 'en');
    return lang === 'zh' ? zh : en;
  };

  function getContext() {
    const current = new URL(location.href);
    const properties = current.searchParams.getAll('resource_id');
    if (current.origin !== 'https://search.google.com' ||
        (!inspectPath.test(current.pathname) && !removalsPath.test(current.pathname)) ||
        properties.length !== 1 || !properties[0]) {
      throw new Error(msg(
        '请打开 Google「网址检查」或「移除」页面，在左上角选择站点资源。',
        'Open Google URL Inspection or Removals and select a property.',
      ));
    }
    const lang = document.documentElement.lang?.trim() || current.searchParams.get('hl')?.trim() || '';
    if (lang && !supportedLang.test(lang)) {
      throw new Error(msg(
        `请先将 Google 页面语言切换为简体中文或英文，再开始或继续提交（当前语言：${lang}）。`,
        `Switch Google Search Console language to English or Simplified Chinese first (current: ${lang}).`,
      ));
    }
    return { platform: 'google', property: properties[0], page };
  }

  function checkedUrl(raw, property) {
    const url = new URL(raw);
    if (!/^https?:$/u.test(url.protocol) || url.username || url.password || url.href.includes('#')) {
      throw new Error(msg('Google 网址检查需要不含凭据和片段的 HTTP(S) URL。', 'Google URL Inspection requires an HTTP(S) URL without credentials or fragments.'));
    }
    if (property.startsWith('sc-domain:')) {
      const domain = property.slice(10);
      if (domain && !/[\s\\/:@?#%]/u.test(domain)) {
        const host = new URL(`https://${domain}`).hostname;
        if (url.hostname === host || url.hostname.endsWith(`.${host}`)) return url.href;
      }
    } else {
      const prefix = new URL(property);
      if (!prefix.search && !prefix.hash && url.origin === prefix.origin && url.href.startsWith(prefix.href)) return url.href;
    }
    throw new Error(msg('网址不属于当前 Google 站点资源。', 'URL does not belong to the current Google property.'));
  }

  function accessibleName(element) {
    const labelled = element.getAttribute('aria-labelledby')?.split(/\s+/u).map(id => text(document.getElementById(id))).join(' ');
    return clean(element.getAttribute('aria-label') || labelled || text(element));
  }

  function named(root, labels) {
    return unique(all(root, controls).filter(element => !element.closest(':disabled,[aria-disabled="true"]') &&
      (labels.includes(accessibleName(element).toLowerCase()) || labels.includes(text(element).toLowerCase()))));
  }

  function canClick(element) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const left = Math.max(0, rect.left), right = Math.min(innerWidth, rect.right);
    const top = Math.max(0, rect.top), bottom = Math.min(innerHeight, rect.bottom);
    return right > left && bottom > top && element.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
  }

  function searchInput() {
    return unique(all(document, 'input:not([type]),input[type="text"],input[type="url"],input[type="search"]').filter(input =>
      !input.disabled && !input.readOnly && (inspectField.test(accessibleName(input)) || inspectField.test(clean(input.placeholder)) || input.matches('input.Ax4B8.ZAGvjd'))));
  }

  function fullUrl(candidate) {
    if (!/^https?:\/\/\S+$/iu.test(candidate)) return '';
    try { return new URL(candidate).href; } catch { return ''; }
  }

  function reportId() {
    const current = new URL(location.href);
    const ids = current.searchParams.getAll('id');
    return current.origin === 'https://search.google.com' && inspectPath.test(current.pathname) && ids.length === 1 && ids[0] ? ids[0] : null;
  }

  function reportFor(url, live) {
    const id = reportId();
    if (!id) return null;
    const patterns = live ? [liveEligible, liveIneligible] : [indexed];
    const matching = all(document, headings).filter(element => patterns.some(pattern => pattern.test(text(element))));
    const status = unique(matching.filter(element => !matching.some(other => other !== element && element.contains(other))));
    if (!status || status.closest('[aria-busy="true"]')) return null;
    const root = status.closest('main,[role="main"]') ?? document;
    const beforeStatus = all(root, 'span,p,div,a,h1,h2,[title]').filter(element =>
      !element.contains(status) && !element.closest('header,nav,aside,[role="banner"],[role="navigation"],[role="search"],[role="listbox"]') &&
      (element.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING));
    const displayedUrls = new Set(beforeStatus.map(element => fullUrl(text(element)) || fullUrl(clean(element.title))).filter(Boolean));
    if (displayedUrls.size !== 1 || !displayedUrls.has(url)) return null;
    const reasonNodes = all(root, reportText).filter(element => {
      const value = text(element);
      return value.length <= 220 && knownReason.test(value);
    });
    const reasons = new Set(reasonNodes.filter(element => !reasonNodes.some(other =>
      other !== element && element.contains(other))).map(text));
    const reason = reasons.size === 1 ? [...reasons][0] : '';
    const card = status.closest('section,article,.zQTmif.SSPGKf.eejsDc') ?? root;
    return { id, status: text(status), element: status, reason, root, card };
  }

  function reportDetails(root) {
    const fields = new Map([
      ['last crawl', msg('上次抓取', 'Last crawl')], ['上次抓取时间', msg('上次抓取', 'Last crawl')],
      ['google-selected canonical', msg('Google 选定的规范网址', 'Google-selected canonical')], ['google 选择的规范网址', msg('Google 选定的规范网址', 'Google-selected canonical')],
    ]);
    const details = new Set();
    for (const row of all(root, 'tr,[role="row"],dt')) {
      const cells = row.matches('dt') ? [row, row.nextElementSibling] : all(row, 'th,td,[role="rowheader"],[role="cell"],[role="gridcell"]');
      const fieldName = fields.get(text(cells[0]).replace(/[:：]$/u, '').toLowerCase());
      const value = visible(cells[1]) ? text(cells[1]) : '';
      if (cells.length === 2 && fieldName && value && value.length <= 220) details.add(`${fieldName} ${value}`);
    }
    return [...details];
  }

  function visibleFeedback() {
    return all(document, feedback).flatMap(element => {
      const lines = [text(element), accessibleName(element), ...all(element, 'h1,h2,h3,h4,[role="heading"],p,span,div').map(text)];
      const message = lines.find(line => line.length <= 420 && quota.test(line));
      if (message) return [{ element, status: 'blocked', message }];
      const denial = lines.find(line => rejected.test(line));
      if (denial) return [{ element, status: 'rejected', message: denial }];
      const success = lines.find(line => accepted.test(line));
      return success ? [{ element, status: 'submitted', message: success }] : [];
    });
  }

  function observeFeedback() {
    const prior = new Map(visibleFeedback().map(item => [item.element, item.message]));
    const known = new Set(document.querySelectorAll(feedback));
    const updated = new WeakSet();
    const note = records => {
      for (const item of visibleFeedback()) {
        if (records.some(record => item.element.contains(record.target) &&
            (record.type === 'characterData' || [...record.addedNodes].some(node => clean(node.textContent).includes(item.message))) ||
            (record.type === 'attributes' && record.target === item.element && !prior.has(item.element)))) {
          updated.add(item.element);
        }
      }
    };
    const observer = new MutationObserver(note);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    return { read() {
      note(observer.takeRecords());
      return visibleFeedback().find(item => !known.has(item.element) ||
        (prior.has(item.element) && prior.get(item.element) !== item.message) || updated.has(item.element));
    }, stop: () => observer.disconnect() };
  }

  async function waitFor(read, context, duration) {
    const until = performance.now() + duration;
    do {
      if (getContext().property !== context.property) throw new Error(msg('Google 当前站点资源已改变，请核对队列。', 'Google property changed. Check the queue.'));
      const result = read();
      if (result) return result;
      await new Promise(resolve => setTimeout(resolve, 120));
    } while (performance.now() < until);
    return null;
  }

  async function dismiss(item, context) {
    const dialog = item?.element.closest(dialogs);
    if (!dialog) return;
    const close = named(dialog, closeLabels);
    if (!canClick(close)) throw new Error(msg('无法确认关闭 Google 的结果提示，请核对当前网址后继续。', 'Could not close Google result dialog. Check this URL and resume.'));
    close.click();
    if (!await waitFor(() => !visible(dialog), context, 2500)) throw new Error(msg('Google 的结果提示仍在显示。', 'Google result dialog is still open.'));
  }

  function resultMessage(report) {
    return [report.status, report.reason, ...reportDetails(report.root)].filter(Boolean).join(' · ');
  }

  async function submit({ url, action, scope }) {
    let dispatched = false;
    let signal;
    try {
      const context = getContext();
      if (!['inspect', 'index'].includes(action) || scope !== 'exact') throw new Error(msg('Google 网址检查和请求索引仅支持单个网址。', 'Google URL Inspection only supports single URLs.'));
      const target = checkedUrl(url, context.property);
      const old = visibleFeedback()[0];
      if (old?.status === 'blocked') return { status: 'blocked', message: old.message };
      if (old) await dismiss(old, context);
      let report = reportFor(target, false);
      if (!report) {
        const displayedLive = reportFor(target, true);
        const switchToIndex = displayedLive && named(displayedLive.root, indexedLabels);
        if (canClick(switchToIndex)) {
          switchToIndex.click();
          report = await waitFor(() => reportFor(target, false), context, 3000);
        }
      }
      if (!report) {
        const previousId = reportId();
        const previousLive = reportFor(target, true);
        const input = searchInput();
        if (!canClick(input)) throw new Error(msg('无法唯一确认 Google 顶部网址检查输入框。', 'Could not locate the Google URL Inspection search box.'));
        signal = observeFeedback();
        input.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, target);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (!input.isConnected || input.value !== target || getContext().property !== context.property) throw new Error(msg('无法确认 Google 正在检查指定网址。', 'Could not confirm Google is inspecting the target URL.'));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        const inspected = await waitFor(() => {
          const item = signal.read();
          if (item && item.status !== 'submitted') return { item };
          const current = reportFor(target, false);
          return current && (current.id !== previousId || previousLive) ? { report: current } : null;
        }, context, 25000);
        signal.stop();
        if (inspected?.item) {
          const { status, message } = inspected.item;
          if (status === 'rejected') await dismiss(inspected.item, context);
          return { status, message };
        }
        report = inspected?.report;
        if (!report) return { status: 'uncertain', message: msg('未能确认 Google 返回的是本次检查的网址。', 'Could not confirm the Google inspection report matches this URL.') };
      }
      const indexedMessage = resultMessage(report);
      if (action === 'inspect') return { status: 'inspected', message: indexedMessage };

      const test = named(report.root, liveLabels);
      if (!canClick(test) || reportFor(target, true)) throw new Error(msg('无法确认当前网址的「测试实际网址」按钮，或已有实时测试。', 'Could not find the "Test live URL" button or a live test is already shown.'));
      const oldLive = new Map([...document.querySelectorAll(headings)].filter(element =>
        liveEligible.test(text(element)) || liveIneligible.test(text(element))).map(element => [element, text(element)]));
      signal = observeFeedback();
      test.click();
      const tested = await waitFor(() => {
        const item = signal.read();
        if (item && item.status !== 'submitted') return { item };
        const current = reportFor(target, true);
        return current && oldLive.get(current.element) !== current.status ? { report: current } : null;
      }, context, 105000);
      signal.stop();
      if (tested?.item) {
        const { status, message } = tested.item;
        if (status === 'rejected') await dismiss(tested.item, context);
        return { status, message };
      }
      if (!tested) return { status: 'uncertain', message: msg('未能确认当前网址的实时测试结果，请在 Search Console 核对。', 'Could not confirm the live test result. Check Google Search Console.') };
      if (liveIneligible.test(tested.report.status)) return { status: 'rejected', message: resultMessage(tested.report) };
      const current = reportFor(target, true);
      const request = current && (named(current.card, requestLabels) || named(current.root, requestLabels));
      if (!canClick(request) || current.id !== tested.report.id || getContext().property !== context.property) {
        throw new Error(msg('无法确认当前网址的「请求编入索引」按钮。', 'Could not find the "Request indexing" button for this URL.'));
      }

      signal = observeFeedback();
      dispatched = true;
      request.click();
      const item = await waitFor(() => {
        if (reportId() !== current.id) throw new Error(msg('提交后 Google 网址检查页面已改变，请核对本次请求。', 'Google URL Inspection page changed after requesting indexing. Check the page.'));
        return signal.read();
      }, context, 105000);
      if (!item) return { status: 'uncertain', message: msg('Google 尚未确认已接受本次索引请求，请在 Search Console 核对。', 'Google did not confirm the indexing request. Check Search Console.') };
      if (item.status !== 'blocked') await dismiss(item, context);
      return { status: item.status, message: item.status === 'submitted' ? `${item.message} · ${indexedMessage}` : item.message };
    } catch (error) {
      return { status: dispatched ? 'uncertain' : 'blocked', message: error.message };
    } finally {
      signal?.stop();
    }
  }

  globalThis.webmasterRemovalAdapter = { getContext, submit };
})();
