(() => {
  const origin = 'https://www.bing.com';
  const origins = new Set(['https://www.bing.com', 'https://bing.com', 'https://cn.bing.com']);
  const path = '/webmasters/searchconfig/blockurl';
  const formSelector = '.submitBlockUrlPanel';
  const errorSelector = '.ms-TextField-errorMessage, [role="alert"]';
  const noticeSelector = '.successBlock, .errorBlock';
  const panelSelector = '.ms-Panel, [role="dialog"]';
  const platformLimit = /\b(?:quota|too many requests|rate limit|limit exceeded|try again later)\b|配额|请求过多|超出限制|超过限制|稍后再试/iu;
  const duplicateRequest = /\b(?:duplicate (?:block )?request|already (?:(?:been )?(?:blocked|submitted|added)|exists))\b|重复(?:的)?(?:请求|提交)|已(?:经)?(?:提交|存在|阻止|受到阻止)/iu;
  const english = {
    SelectWebsite: 'Select website',
    BlockUrl_Title: 'Block URLs',
    AddUrlToBlock: 'Add URL to block',
    EnterUrl: 'Enter URL',
    Directory: 'Directory',
    Page: 'Page',
    CacheOnly: 'Cache only',
    URLAndCache: 'URL & Cache',
    Submit: 'Submit',
    Submitting: 'Submitting',
    Cancel: 'Cancel',
    Close: 'Close',
    Ok: 'OK',
    BlockUrl_AddSuccess: 'Block request got added successfully for 90 days',
    BlockRequestDenied_Title: 'Block request denied',
  };

  function pageLabels() {
    // Bing supplies its current UI language in a server-rendered inline JSON dictionary.
    for (const script of document.scripts) {
      const source = script.textContent.match(/^\s*var resources\s*=\s*(\{[^\r\n]+\});\s*$/mu)?.[1];
      if (!source) continue;
      try {
        const dictionary = JSON.parse(source);
        return Object.fromEntries(Object.entries(english).map(([key, fallback]) => {
          const value = dictionary[key];
          return [key, typeof value === 'string' && value.trim() ? clean(value) : fallback];
        }));
      } catch {
        break;
      }
    }
    return english;
  }

  const names = pageLabels();

  function visible(element) {
    return !!(element?.isConnected && element.getClientRects().length && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));
  }

  function clean(value) {
    return value?.replace(/\s+/g, ' ').trim();
  }

  function label(element) {
    return clean(element?.innerText);
  }

  const simplifiedUiLang = /^zh(?:[-_](?:cn|sg|chs|hans)(?:[-_][a-z0-9]+)*)?$/i;
  const msg = (zh, en) => {
    const lang = globalThis.__wpjzbLang ?? (typeof navigator !== 'undefined' && simplifiedUiLang.test(navigator.language || '') ? 'zh' : 'en');
    return lang === 'zh' ? zh : en;
  };

  function only(root, selector, matches = () => true) {
    const elements = [...root.querySelectorAll(selector)].filter(element => visible(element) && matches(element));
    if (elements.length > 1) throw new Error(msg('Bing 页面出现多个匹配的控件，已暂停。', 'Multiple matching Bing controls found. Paused.'));
    return elements[0];
  }

  function validUrl(value) {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.href.includes('#')) {
      throw new Error(msg('Bing 仅接受不含用户名、密码或片段的 HTTP(S) URL。', 'Bing only accepts HTTP(S) URLs without credentials or fragments.'));
    }
    return url;
  }

  const supportedLang = /^(?:en(?:-[a-z0-9]+)*|zh(?:-(?:cn|sg|chs|hans)(?:-[a-z0-9]+)*)?)$/i;
  const supportedBingTitles = new Set(['Block URLs', '阻止 URL', '阻止网址']);

  function getContext() {
    if (!origins.has(location.origin) || location.pathname.replace(/\/$/, '').toLowerCase() !== path) {
      throw new Error(msg('请打开 Bing Webmaster Tools 的 Block URLs 页面。', 'Open the Bing Webmaster Tools Block URLs page.'));
    }
    const lang = document.documentElement.lang?.trim() || '';
    if ((lang && !supportedLang.test(lang)) || (!lang && !supportedBingTitles.has(names.BlockUrl_Title))) {
      throw new Error(msg(
        `请先将 Bing 页面语言切换为简体中文或英文，再开始或继续提交${lang ? `（当前语言：${lang}）` : ''}。`,
        `Switch Bing Webmaster Tools language to English or Simplified Chinese first${lang ? ` (current: ${lang})` : ''}.`,
      ));
    }
    const properties = new URLSearchParams(location.search).getAll('siteUrl');
    const selector = only(document, 'button[aria-label]', element =>
      clean(element.getAttribute('aria-label')) === names.SelectWebsite && !!element.querySelector('.userSiteName'));
    const selected = selector && only(selector, '.userSiteName');
    const heading = only(document, 'h2', element => label(element) === names.BlockUrl_Title);
    if (properties.length !== 1 || !selected || !heading) {
      throw new Error(msg('请在 Bing 的站点菜单重选已验证站点，再打开阻止 URL 页面。', 'Select a verified site in Bing Webmaster Tools and open Block URLs.'));
    }
    const property = validUrl(properties[0]);
    const display = label(selected);
    if (property.search || !display || validUrl(/^https?:\/\//i.test(display) ? display : `${property.protocol}//${display}`).href !== property.href) {
      throw new Error(msg('Bing 地址栏中的站点与界面选中的站点不一致。', 'Bing URL site parameter does not match the selected site.'));
    }
    return { platform: 'bing', property: property.href, page: `${origin}${path}` };
  }

  function button(root, name) {
    return only(root, 'button', element => (clean(element.getAttribute('aria-label')) || label(element)) === name && !element.disabled && element.getAttribute('aria-disabled') !== 'true');
  }

  function radio(form, name) {
    const matches = [...form.querySelectorAll('input[type="radio"]')].flatMap(input =>
      [...input.labels].filter(element => visible(element) && label(element) === name).map(element => ({ input, element }))
    );
    if (matches.length !== 1 || matches[0].input.disabled) throw new Error(msg(`无法唯一识别 Bing 选项 ${name}。`, `Could not uniquely identify Bing option ${name}.`));
    return matches[0];
  }

  function feedbackItems(panel) {
    const elements = new Set([
      ...document.querySelectorAll('.successBlock .messageStatus, .errorBlock .messageStatus, .panelHeaderTitle'),
      ...(panel?.querySelectorAll(errorSelector) ?? []),
    ]);
    return [...elements].flatMap(element => {
      const message = label(element);
      const notice = element.closest(noticeSelector);
      const dialog = element.closest(panelSelector);
      let kind = element.closest('.successBlock') ? 'success' : 'error';
      if (element.matches('.panelHeaderTitle')) {
        if (message !== names.BlockRequestDenied_Title && !duplicateRequest.test(message) && !platformLimit.test(message)) return [];
        kind = 'dialog';
      }
      return [{ element, message, kind, notice, dialog, shown: visible(element) && !element.closest('[aria-hidden="true"]') }];
    });
  }

  const signature = ({ kind, message }) => `${kind}:${message}`;

  function followSubmission(panel, confirm, prior) {
    const before = new Map(feedbackItems(panel).map(item => [item.element, item]));
    const previouslyVisible = new Set(prior.filter(item => item.shown).map(signature));
    const updates = new Map();
    let wasSending = false;
    function sample(records) {
      const spinner = `${names.Submitting}...`;
      const sending = value => value === names.Submitting || value === spinner;
      wasSending ||= [...panel.querySelectorAll('button')].some(control => visible(control) &&
        sending(clean(control.getAttribute('aria-label')) || label(control))) || records.some(record =>
        record.target === confirm && sending(record.oldValue));
      for (const item of feedbackItems(panel)) {
        if (!item.shown || !item.message) continue;
        const initial = before.get(item.element);
        const rewritten = records.some(record => item.element.contains(record.target) &&
          (record.type === 'characterData' || (record.type === 'childList' && [...record.addedNodes].some(node => clean(node.textContent)))));
        const revealed = records.some(record => record.type === 'attributes' && record.attributeName !== 'aria-hidden' &&
          (record.target === item.element || record.target === item.notice || record.target === item.dialog));
        const distinct = !previouslyVisible.has(signature(item)) || wasSending;
        if (rewritten || (initial && initial.message !== item.message) ||
            (distinct && (!initial || (!initial.shown && revealed)))) {
          updates.set(item.element, signature(item));
        }
      }
    }
    const observer = new MutationObserver(sample);
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true,
      attributeFilter: ['aria-label', 'aria-hidden', 'hidden', 'class', 'style'],
    });
    return {
      read() {
        sample(observer.takeRecords());
        return feedbackItems(panel).filter(item => item.shown && updates.get(item.element) === signature(item));
      },
      stop: () => observer.disconnect(),
    };
  }

  function noticeClose(notice) {
    return notice && only(notice, '.actionMenuClose[role="button"]', element =>
      clean(element.getAttribute('aria-label')) === names.Close && element.getAttribute('aria-disabled') !== 'true');
  }

  async function dismissFailure(failure, panel, form) {
    const surface = failure.kind === 'dialog' ? failure.dialog : failure.notice;
    if (failure.kind === 'dialog' || surface) {
      const dismiss = failure.kind === 'dialog' ? surface && button(surface, names.Ok) : noticeClose(surface);
      if (!dismiss) throw new Error(msg(`Bing 显示「${failure.message}」，但无法安全关闭提示。`, `Bing showed "${failure.message}", but the notice could not be dismissed safely.`));
      dismiss.click();
      if (!await waitFor(() => !visible(surface), 2500)) throw new Error(msg(`Bing 未关闭「${failure.message}」提示。`, `Bing did not close the "${failure.message}" notice.`));
    }
    if (visible(form)) {
      const cancel = button(panel, names.Cancel);
      if (!cancel) throw new Error(msg(`Bing 显示「${failure.message}」，但无法安全关闭表单。`, `Bing showed "${failure.message}", but the form could not be closed safely.`));
      cancel.click();
      if (!await waitFor(() => !visible(form), 2500)) throw new Error(msg('Bing 表单仍在打开，暂停队列。', 'Bing form remained open. Queue paused.'));
    }
  }

  async function waitFor(read, duration) {
    const deadline = performance.now() + duration;
    do {
      const value = read();
      if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 100));
    } while (performance.now() < deadline);
    return null;
  }

  async function submit({ url, scope, action }) {
    let clicked = false;
    let feedback;
    try {
      const context = getContext();
      const property = new URL(context.property);
      const target = validUrl(url);
      if (target.origin !== property.origin || !(target.pathname === property.pathname || target.pathname.startsWith(`${property.pathname.replace(/\/$/, '')}/`))) {
        throw new Error(msg('URL 不在当前选中的 Bing 站点范围内。', 'URL is outside the selected Bing site scope.'));
      }
      if (!['exact', 'prefix'].includes(scope) || !['remove', 'cache'].includes(action) ||
          (scope === 'prefix' && (!target.pathname.endsWith('/') || target.href.includes('?')))) {
        throw new Error(msg('Bing 目录操作需要以 / 结尾且不含查询参数的目录 URL。', 'Bing directories must end with / and have no query parameters.'));
      }

      const oldDialogs = feedbackItems(null).filter(item => item.shown && item.kind === 'dialog');
      if (oldDialogs.length > 1) throw new Error(msg('Bing 同时显示多个提示，请先核对上次提交。', 'Multiple Bing dialogs are open. Check the last submission first.'));
      if (oldDialogs.length) {
        const [oldDialog] = oldDialogs;
        if (platformLimit.test(oldDialog.message)) return { status: 'blocked', message: oldDialog.message };
        await dismissFailure(oldDialog, null, null);
        if (getContext().property !== context.property) throw new Error(msg('关闭旧提示期间 Bing 站点已改变。', 'Bing site changed while dismissing a previous dialog.'));
      }
      if (only(document, '.blockUrlDeniedButton')) throw new Error(msg('Bing 显示无法确认的弹窗，请先核对上次提交。', 'Bing showed an unrecognized dialog. Check the last submission first.'));
      let form = only(document, formSelector);
      let prior = feedbackItems(form?.closest(panelSelector));
      if (!form) {
        const oldSuccess = prior.find(item => item.shown && item.kind === 'success' && item.message === names.BlockUrl_AddSuccess);
        const close = noticeClose(oldSuccess?.notice);
        if (close) {
          close.click();
          if (!await waitFor(() => !visible(oldSuccess.element), 2500)) throw new Error(msg('Bing 的上一条成功提示仍在显示。', 'Previous Bing success banner is still visible.'));
          prior = feedbackItems(null);
        }
        const header = only(document, '.containerHeader', element => !!only(element, 'h2', heading => label(heading) === names.BlockUrl_Title));
        const open = header && button(header, names.AddUrlToBlock);
        if (!open || getContext().property !== context.property) throw new Error(msg(`无法确认 Bing 当前站点或 ${names.AddUrlToBlock} 按钮。`, `Could not verify Bing site or "${names.AddUrlToBlock}" button.`));
        open.click();
        form = await waitFor(() => only(document, formSelector), 5000);
      }
      const panel = form?.closest(panelSelector);
      const input = form && only(form, 'input[aria-label]', element => clean(element.getAttribute('aria-label')) === names.EnterUrl);
      if (!panel || !input || input.disabled || input.readOnly || input.value) {
        throw new Error(msg('Bing 表单无法确认，或已含有其他 URL。', 'Bing form could not be verified or already contains a URL.'));
      }
      const urlTypes = scope === 'prefix' ? [names.Directory, names.Page] : [names.Page, names.Directory];
      const blockTypes = action === 'cache' ? [names.CacheOnly, names.URLAndCache] : [names.URLAndCache, names.CacheOnly];
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setValue.call(input, target.href);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      for (const [choice] of [urlTypes, blockTypes]) {
        const current = radio(form, choice);
        if (!current.input.checked) current.element.click();
      }
      const confirm = await waitFor(() => {
        if (!form.isConnected || getContext().property !== context.property) throw new Error(msg('Bing 表单或站点已改变。', 'Bing form or site changed.'));
        if (input.value !== target.href || ![urlTypes, blockTypes].every(([wanted, other]) =>
          radio(form, wanted).input.checked && !radio(form, other).input.checked)) return null;
        return button(panel, names.Submit);
      }, 2000);
      if (!confirm) throw new Error(msg('无法核对 Bing 的 URL、操作类型或提交按钮。', 'Could not verify Bing URL, options, or Submit button.'));

      feedback = followSubmission(panel, confirm, prior);
      clicked = true;
      confirm.click();
      const outcome = await waitFor(() => {
        if (getContext().property !== context.property) throw new Error(msg('提交后 Bing 站点已改变，请在站长后台核对结果。', 'Bing site changed after submitting. Check the console.'));
        const updates = feedback.read();
        const quota = updates.find(item => item.kind !== 'success' && platformLimit.test(item.message));
        if (quota) return { status: 'blocked', message: quota.message };
        const failure = updates.find(item => item.kind === 'dialog' || item.notice?.matches('.errorBlock') ||
          (item.kind === 'error' && item.element.matches('.ms-TextField-errorMessage'))) ??
          updates.find(item => item.kind === 'error' && duplicateRequest.test(item.message));
        const success = updates.find(item => item.kind === 'success' && item.message === names.BlockUrl_AddSuccess);
        if (failure && success) throw new Error(msg('Bing 同时显示了成功与错误，请在站长后台核对结果。', 'Bing showed both success and error notices. Check the console.'));
        if (failure) return { status: duplicateRequest.test(failure.message) ? 'duplicate' : 'rejected', message: failure.message, failure };
        return success && !visible(form) ? { status: 'submitted', message: success.message } : null;
      }, 15000);
      if (!outcome) return { status: 'uncertain', message: msg('Bing 尚未显示本次提交的明确结果，请在站长后台核对。', 'Bing has not shown a clear outcome yet. Check the console.') };
      const { status, message, failure } = outcome;
      if (failure) await dismissFailure(failure, panel, form);
      return { status, message };
    } catch (error) {
      return { status: clicked ? 'uncertain' : 'blocked', message: error.message };
    } finally {
      feedback?.stop();
    }
  }

  globalThis.webmasterRemovalAdapter = { getContext, submit };
})();
