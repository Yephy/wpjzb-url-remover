(() => {
  const page = "https://search.google.com/search-console/removals";
  const removalsPath = /^(?:\/u\/\d+)?\/search-console\/removals\/?$/u;
  const button = "button,[role=button]";
  const dialogs = "dialog[open],[role=dialog],[role=alertdialog]";
  const notices = "[role=alert],[role=status],[aria-live=polite],[aria-live=assertive]";
  const field = 'input:not([type]),input[type=text],input[type=url]';
  const tabRole = '[role=tab]';
  const radioSelector = 'input[type=radio],[role=radio]';
  const scopes = ['exact', 'prefix'];
  const labels = {
    open: ["new request", "新请求", "新要求"],
    remove: ["temporarily remove url", "暂时移除网址"],
    cache: ["clear snippet in search", "clear snippet", "clear cached url", "清除搜索结果中的摘要", "清除摘要", "清除缓存的网址", "清除搜索摘要"],
    exact: ["remove this url only", "仅移除此网址", "只移除此网址"],
    prefix: ["remove all urls with this prefix", "移除所有带此前缀的网址", "移除带有此前缀的所有网址", "移除包含此前缀的所有网址"],
    url: ["enter url", "请输入网址", "输入网址"],
    cancel: ["cancel", "取消"],
    close: ["close", "关闭"],
    dismiss: ["cancel", "取消", "close", "关闭", "ok", "got it", "确定", "知道了", "我知道了", "好的"],
    next: ["next", "下一步", "下一页"],
    submit: ["submit request", "提交请求", "提交要求", "提交申请", "提交"],
  };
  const chromeContainers = 'header,nav,aside,[role="banner"],[role="navigation"],[role="search"],[role="complementary"]';
  const submittingLabels = ['submitting', '正在提交', '提交中'];
  const quotaPatterns = [
    /\b(?:daily (?:quota|limit)|quota exceeded|too many (?:requests|removals)|try again (?:later|tomorrow)|limit (?:has been )?(?:reached|exceeded)|(?:reached|exceeded) (?:your |the )?(?:daily |submission )?limit)\b/i,
    /(?:达到|已达|超出|超过)(?:当天的|今日的|每日的|提交|移除|请求)*(?:配额|次数上限|请求上限|每日上限)|请求过多|请(?:稍后|明天)重试/,
  ];
  const rejectionPatterns = [
    /\b(?:url not in property|url does not belong to (?:this|the) property|invalid url)\b/i,
    /(?:网址|URL)不(?:属于|在)(?:此|该|当前)资源|无效的(?:网址|URL)|(?:网址|URL)无效/i,
  ];
  const rejectionLabels = [
    'url not in property', 'url does not belong to this property', 'url does not belong to the property', 'invalid url',
    '网址不属于此资源', '网址不属于该资源', '网址不属于当前资源', '网址不在此资源中',
    '网址不在该资源中', '网址不在当前资源中', '无效的网址', '网址无效', 'url无效',
  ];
  const dailyLimits = [/\b(?:daily (?:quota|limit)|(?:quota|limit) (?:per day|for today))\b/i,
    /(?:当天|今日|今天|每日|每天|当日).{0,24}(?:上限|配额)|(?:上限|配额).{0,24}(?:当天|今日|今天|每日|每天|当日)/];
  const successLabels = ["request submitted", "已提交请求", "已提交申请", "已提交要求", "请求已提交"];
  const duplicateTitles = ["duplicate request", "request duplicate", "请求重复", "重复请求", "重复的请求"];
  const duplicateBodies = ["only one active request is allowed per url", "only 1 active request is allowed per url",
    "only one active request is allowed for the same url", "only 1 active request is allowed for the same url",
    "对于同一个网址，只允许提交 1 项有效请求"];
  const textElements = 'h1,h2,h3,h4,h5,h6,[role=heading],div,span,p';
  const prefixMarker = /^(?:starts with\b|开头为|以下列网址开头|以下列前缀开头|以下网址开头|以下前缀开头)\s*[:：]?\s*/i;
  const states = new Map([
    ["processing request", "submitted"], ["正在处理请求", "submitted"],
    ["temporarily removed", "submitted"], ["已暂时移除", "submitted"],
    ["cleared", "submitted"], ["已清除", "submitted"],
    ["request denied", "rejected"], ["请求遭拒", "rejected"],
  ]);

  const supportedLang = /^(?:en(?:-[a-z0-9]+)*|zh(?:-(?:cn|sg|chs|hans)(?:-[a-z0-9]+)*)?)$/i;
  const simplifiedUiLang = /^zh(?:[-_](?:cn|sg|chs|hans)(?:[-_][a-z0-9]+)*)?$/i;
  const msg = (zh, en) => {
    const lang = globalThis.__wpjzbLang ?? (typeof navigator !== 'undefined' && simplifiedUiLang.test(navigator.language || '') ? 'zh' : 'en');
    return lang === 'zh' ? zh : en;
  };

  function assertLanguage(url) {
    const lang = document.documentElement.lang?.trim() || url.searchParams.get("hl")?.trim() || "";
    if (lang && !supportedLang.test(lang)) {
      throw new Error(msg(
        `请先将 Google 页面语言切换为简体中文或英文，再开始或继续提交（当前语言：${lang}）。`,
        `Switch Google Search Console language to English or Simplified Chinese first (current: ${lang}).`,
      ));
    }
  }

  function getContext() {
    const url = new URL(location.href);
    const properties = url.searchParams.getAll("resource_id");
    if (url.origin !== "https://search.google.com" || !removalsPath.test(url.pathname) || properties.length !== 1 || !properties[0]) {
      throw new Error(msg(
        "请打开 Google Search Console 的「移除」页面，并选择站点属性。",
        "Open Google Search Console Removals and select a site property.",
      ));
    }
    assertLanguage(url);
    return { platform: "google", property: properties[0], page };
  }

  const clean = value => value?.replace(/\s+/g, " ").trim() ?? "";
  const text = element => clean(element.innerText || element.textContent);
  const messageLabel = value => clean(value).toLowerCase().replace(/[。.!！]$/, '');
  const visible = element => !element.closest('[hidden],[inert],[aria-hidden="true"]') &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const all = (root, selector) => [...root.querySelectorAll(selector)].filter(visible);
  const one = elements => elements.length === 1 ? elements[0] : null;

  function name(element) {
    const labels = element.getAttribute("aria-labelledby")?.split(/\s+/).map(id =>
      document.getElementById(id)?.textContent ?? "").join(" ");
    return clean(element.getAttribute("aria-label") || labels ||
      [...(element.labels || [])].map(label => label.textContent).join(" ") || text(element)).toLowerCase();
  }

  function control(root, labelChoices, selector = button, includeDisabled = false) {
    return one(all(root, selector).filter(element => onScreen(element) &&
      (labelChoices.includes(name(element)) || labelChoices.includes(text(element).toLowerCase())) &&
      (includeDisabled || !element.closest(':disabled,[aria-disabled="true"]'))));
  }

  function onScreen(element) {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 &&
      rect.left < innerWidth && rect.top < innerHeight;
  }

  function canClick(element) {
    if (!element || !onScreen(element)) return false;
    const rect = element.getBoundingClientRect();
    const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
    const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
    return element.contains(document.elementFromPoint(x, y));
  }

  function dialogRoots() {
    const opener = control(document, labels.open, button, true);
    return all(document, dialogs).filter(root => !root.contains(opener) &&
      !root.closest(chromeContainers) &&
      onScreen(root) && getComputedStyle(root).pointerEvents !== 'none');
  }

  function hasDialogText(root, choices) {
    return choices.includes(messageLabel(name(root))) ||
      all(root, `${textElements},${notices}`).some(element => choices.includes(messageLabel(text(element))));
  }

  function interactiveDialog(root, blockedTarget = null) {
    if (!canClick(root)) return false;
    if (control(root, labels.cancel) || control(root, labels.submit) ||
        control(root, labels.next, button, true) || all(root, field).length) return true;
    if (hasDialogText(root, [...labels.open, ...duplicateTitles, ...rejectionLabels, ...submittingLabels]) ||
        all(root, `${textElements},${notices}`).some(element => quotaPatterns.some(pattern => pattern.test(text(element))))) {
      return true;
    }
    if (!root.matches('dialog[open],[aria-modal="true"],[role=alertdialog]')) return false;
    const hasActionOrText = !!all(root, `${button},[href]`).length && text(root).length > 0;
    if (!hasActionOrText) return false;
    const target = blockedTarget || control(document, labels.open, button, true);
    return !target || !canClick(target);
  }

  function otherDialog(roots, expected = null, ignored = null) {
    return roots.some(root => !ignored?.has(root) && !root.contains(expected) && !expected?.contains(root) &&
      interactiveDialog(root, expected));
  }

  function urlField(root) {
    const fields = all(root, field).filter(element => onScreen(element) && !element.disabled && !element.readOnly);
    const urlFields = fields.filter(element => labels.url.includes(name(element)) ||
      labels.url.includes(clean(element.placeholder).toLowerCase()));
    return one(urlFields.length ? urlFields : fields);
  }

  function radioState(radio) {
    if (radio.matches('input[type=radio]')) return radio.checked;
    const value = radio.getAttribute('aria-checked');
    return value === 'true' ? true : value === 'false' ? false : null;
  }

  function scopeControls(form) {
    const radios = [...form.querySelectorAll(radioSelector)].filter(radio =>
      !radio.closest(':disabled,[aria-disabled="true"],[hidden],[inert]'));
    const visibleLabels = all(form, 'label,span,div,p').filter(onScreen);
    const options = scopes.map(scope => visibleLabels.filter(label => labels[scope].includes(text(label).toLowerCase())));

    function option(scope, optionLabels, otherLabels) {
      const matchingRadios = new Set(radios.filter(radio =>
        visible(radio) && onScreen(radio) && labels[scope].includes(name(radio))));
      const actions = [];
      for (const label of optionLabels) {
        let linked = radios.filter(radio => label.control === radio ||
          radio.getAttribute('aria-labelledby')?.split(/\s+/).some(id => {
            const reference = document.getElementById(id);
            return reference?.contains(label) && !otherLabels.some(other => reference.contains(other));
          }));
        if (!linked.length) {
          for (let row = label; row !== form; row = row.parentElement) {
            if (otherLabels.some(other => row.contains(other))) break;
            linked = radios.filter(radio => row.contains(radio));
            if (linked.length) break;
          }
        }
        for (const radio of linked) matchingRadios.add(radio);
        if (linked.length) actions.push(label);
      }

      // A wrapper and its nested native radio can describe the same option.
      const matches = [...matchingRadios];
      const radio = one(matches.filter(candidate =>
        !matches.some(other => other !== candidate && candidate.contains(other))));
      if (!radio) return null;
      const selected = radioState(radio);
      if (matches.some(other => radioState(other) !== null && radioState(other) !== selected)) return null;
      const nativeLabel = actions.find(label => label.control === radio && canClick(label));
      return { radio, selected, target: nativeLabel || [radio, ...actions.reverse()].find(canClick) };
    }

    const exact = option('exact', options[0], options[1]);
    const prefix = option('prefix', options[1], options[0]);
    const found = [exact, prefix].filter(choice => choice && choice.selected !== null).length;
    const pair = found === 2 && exact.radio !== prefix.radio && !exact.radio.contains(prefix.radio) &&
      !prefix.radio.contains(exact.radio) && !(exact.selected && prefix.selected);
    return { pair: pair ? { exact, prefix } : null, found };
  }

  function requestForm(roots) {
    const forms = new Map();
    for (const root of roots) {
      const input = urlField(root);
      const next = control(root, labels.next, button, true);
      const cancel = control(root, labels.cancel);
      if (!input || !next || !canClick(cancel) || !control(root, labels.remove, tabRole) || !control(root, labels.cache, tabRole)) continue;
      const hasTitle = labels.open.includes(name(root)) || all(root, 'h1,h2,h3,h4,h5,h6,[role=heading],div,span')
        .some(element => labels.open.includes(text(element).toLowerCase()));
      if (hasTitle) forms.set(input, { root, input });
    }
    return one([...forms.values()]);
  }

  function confirmationFor(url, roots, ignored = null) {
    const confirmations = new Map();
    for (const root of roots) {
      const confirm = control(root, labels.submit);
      if (canClick(confirm) && hasUrl(root, url) && !control(root, labels.next, button, true) &&
          !all(root, field).length && !otherDialog(roots, root, ignored)) {
        confirmations.set(confirm, { root, confirm });
      }
    }
    return one([...confirmations.values()]);
  }

  function duplicateDialog(roots, ignored = null) {
    const matches = new Map();
    for (const root of roots) {
      const close = control(root, labels.close);
      if (!canClick(close) || otherDialog(roots, root, ignored) || control(root, labels.submit) || all(root, field).length) continue;
      const content = all(root, textElements).map(element => messageLabel(text(element)));
      if ((duplicateTitles.includes(messageLabel(name(root))) || content.some(value => duplicateTitles.includes(value))) &&
          content.some(value => duplicateBodies.includes(value))) matches.set(close, { root, close });
    }
    return one([...matches.values()]);
  }

  function rejectionDismissal(roots, url, previous, ignored = null) {
    const matches = new Set();
    for (const root of roots) {
      if (otherDialog(roots, root, ignored) || previous.has(text(root)) || control(root, labels.submit)) continue;
      const fields = all(root, field);
      if (fields.length && (fields.length !== 1 || fields[0].value !== url)) continue;
      const known = rejectionLabels.includes(messageLabel(name(root))) ||
        all(root, `${textElements},${notices}`).some(element => rejectionLabels.includes(messageLabel(text(element))));
      const close = known && control(root, labels.dismiss);
      if (canClick(close)) matches.add(close);
    }
    return one([...matches]);
  }

  async function dismissDuplicate({ root, close }, assertContext, ignored = null) {
    assertContext();
    if (duplicateDialog(dialogRoots(), ignored)?.close !== close) {
      throw new Error(msg('Google 的重复请求窗口发生变化。', 'Google duplicate request dialog changed unexpectedly.'));
    }
    close.click();
    await waitFor(() => {
      assertContext();
      return !dialogRoots().includes(root) || !all(root, textElements).some(element =>
        duplicateBodies.includes(messageLabel(text(element))));
    }, msg('Google 的重复请求窗口尚未关闭，请检查后继续。', 'Google duplicate request dialog did not close. Check the page and resume.'));
  }

  function isSuccessText(value) {
    return successLabels.includes(messageLabel(value));
  }

  function successToasts() {
    const modals = dialogRoots().filter(interactiveDialog);
    const insideModal = element => modals.some(root => root.contains(element));
    const candidates = new Set([...document.querySelectorAll(notices)].filter(element => isSuccessText(text(element))));
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!isSuccessText(node.data)) continue;
      const element = node.parentElement;
      if (!element || insideModal(element) || !onScreen(element)) continue;
      const notice = element.closest(notices);
      if (notice && !candidates.has(notice)) candidates.add(element);
      if (notice || element.getBoundingClientRect().bottom < innerHeight * 0.75) continue;
      // Some Google snackbars render as plain text in a floating container.
      for (let wrapper = element; wrapper !== document.body && wrapper; wrapper = wrapper.parentElement) {
        const { position, bottom } = getComputedStyle(wrapper);
        if (position === 'fixed' || (position === 'absolute' && bottom !== 'auto')) {
          candidates.add(element);
          break;
        }
      }
    }
    return new Set([...candidates].filter(element => visible(element) && onScreen(element) && !insideModal(element)));
  }

  function watchSuccess() {
    let previous = successToasts();
    let confirmed = false;
    function replayed(element, record) {
      if (record.type === 'characterData') return element.contains(record.target) && isSuccessText(record.target.data);
      if (record.type === 'childList') return element.contains(record.target) &&
        [...record.addedNodes].some(node => isSuccessText(node.textContent));
      if (!record.target.contains(element)) return false;
      return (record.attributeName === 'hidden' && record.oldValue !== null) ||
        (record.attributeName === 'aria-hidden' && record.oldValue === 'true') ||
        (record.attributeName === 'style' && /(?:^|;)\s*(?:display:\s*none|visibility:\s*hidden|opacity:\s*0(?:\.0+)?)(?:;|\s*$)/i.test(record.oldValue || ''));
    }
    function inspect(records = []) {
      if (confirmed) return true;
      const current = successToasts();
      confirmed = [...current].some(element => !previous.has(element) || records.some(record => replayed(element, record)));
      previous = current;
      return confirmed;
    }
    const observer = new MutationObserver(inspect);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true,
      attributeOldValue: true, attributeFilter: ['hidden', 'aria-hidden', 'class', 'style'] });
    return { seen: () => inspect(observer.takeRecords()), stop: () => observer.disconnect() };
  }

  async function waitFor(read, message) {
    const deadline = performance.now() + 8000;
    do {
      const value = read();
      if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 80));
    } while (performance.now() < deadline);
    throw new Error(typeof message === 'function' ? message() : message);
  }

  function hasUrl(element, url) {
    if (element.getAttribute("title") === url ||
      all(element, "a[href]").some(link => link.getAttribute("href") === url) ||
      all(element, "*").some(child => child.getAttribute("title") === url || text(child) === url)) {
      return true;
    }
    const content = text(element);
    const urlChar = /[a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=%]/;
    for (let from = 0; ;) {
      const index = content.indexOf(url, from);
      if (index < 0) return false;
      const before = index > 0 ? content[index - 1] : '';
      const after = content[index + url.length] || '';
      if (!urlChar.test(before) && !urlChar.test(after)) return true;
      from = index + 1;
    }
  }

  function historyUrl(value) {
    const prefix = prefixMarker.test(value);
    const url = value.replace(prefixMarker, '');
    return /^https?:\/\/\S+$/i.test(url) ? { url, scope: prefix ? 'prefix' : 'exact' } : null;
  }

  function genericHistory(url, scope, actionLabels) {
    const titles = ['submitted requests', '已提交的申请', '已提交的请求'];
    const headings = [['url', '网址'], ['type', '类型'], ['status', '状态']];
    const candidates = all(document, `${textElements},th,[role=columnheader],a,time`);
    const fields = candidates.map(element => ({ element, value: text(element) }));
    const title = fields.filter(({ value }) => titles.includes(value.toLowerCase()));
    const header = one(title.filter(({ element }) => !title.some(item => item.element !== element && element.contains(item.element))));
    if (!header) return [];
    let section = header.element.parentElement;
    for (; section && section !== document.body; section = section.parentElement) {
      if (headings.every(choices => fields.some(({ element, value }) => section.contains(element) && choices.includes(value.toLowerCase())))) break;
    }
    if (!section || section === document.body) return [];

    const records = new Map();
    const urlCandidates = fields.flatMap(({ element, value }) => {
      const match = section.contains(element) && historyUrl(value);
      return match ? [{ element, ...match }] : [];
    });
    const urlFields = urlCandidates.filter(matches => !urlCandidates.some(other => other.element !== matches.element &&
      other.url === matches.url && other.element.contains(matches.element)));
    for (const match of urlFields) {
      if (match.url !== url || match.scope !== scope) continue;
      for (let row = match.element.parentElement; row !== section; row = row.parentElement) {
        if (urlFields.some(item => row.contains(item.element) && (item.url !== url || item.scope !== scope))) break;
        const values = fields.filter(({ element }) => row.contains(element)).map(({ value }) => value.toLowerCase());
        const actions = new Set(values.filter(value => [...labels.remove, ...labels.cache].includes(value)));
        const statuses = new Set(values.map(value => states.get(value)).filter(Boolean));
        if (actions.size > 1 || statuses.size > 1) break;
        if ([...actions].some(value => actionLabels.includes(value)) && statuses.size === 1) {
          records.set(row, { state: [...statuses][0], signature: text(row) });
          break;
        }
      }
    }
    return [...records.values()];
  }

  function history(url, scope, actionLabels) {
    const records = all(document, "tr,[role=row]").flatMap(row => {
      const cells = all(row, "td,[role=cell],[role=gridcell]");
      const [urlCell] = cells;
      const target = urlCell && historyUrl(text(urlCell));
      if (target?.url !== url || target.scope !== scope) return [];
      const values = cells.map(cell => text(cell).toLowerCase());
      if (!values.some(value => actionLabels.includes(value))) return [];
      const state = states.get(values.find(value => states.has(value)));
      return [{ state, signature: JSON.stringify(cells.map(text)) }];
    });
    return records.length ? records : genericHistory(url, scope, actionLabels);
  }

  function reconcile(items) {
    const { property } = getContext();
    return items.flatMap(({ url, action, scope }) => {
      if (!['remove', 'cache'].includes(action) || !scopes.includes(scope) || (action === 'cache' && scope !== 'exact')) return [];
      try {
        const target = new URL(url);
        if (!['https:', 'http:'].includes(target.protocol) || target.hash || target.username || target.password) return [];
        const base = property.startsWith('sc-domain:') ? new URL(`https://${property.slice(10)}`) : new URL(property);
        const belongs = property.startsWith('sc-domain:') ? target.hostname === base.hostname || target.hostname.endsWith(`.${base.hostname}`)
          : target.origin === base.origin && target.href.startsWith(base.href);
        return belongs && history(url, scope, labels[action]).some(record => record.state === 'submitted') ? [url] : [];
      } catch {
        return [];
      }
    });
  }

  function feedback() {
    return new Set([...dialogRoots(), ...all(document, notices)].map(text).filter(Boolean));
  }

  async function submit({ url, scope, action, receiptKey }) {
    let submitted = false;
    let success;
    try {
      const context = getContext();
      if (!["remove", "cache"].includes(action) || !["exact", "prefix"].includes(scope) ||
        (action === "cache" && scope !== "exact")) {
        return { status: "rejected", message: msg("Google 不支持该操作和匹配范围的组合。", "Unsupported Google action and scope combination.") };
      }
      const target = new URL(url);
      if (!["http:", "https:"].includes(target.protocol) || target.username || target.password || target.hash) {
        return { status: "rejected", message: msg("请输入不含账户信息和锚点的 HTTP 或 HTTPS URL。", "Enter an HTTP or HTTPS URL without credentials or fragments.") };
      }
      const assertContext = () => {
        if (getContext().property !== context.property) {
          throw new Error(msg("Google 站点属性已切换。", "Google Search Console property changed."));
        }
      };
      let initialRoots = dialogRoots();
      const previousDuplicate = duplicateDialog(initialRoots);
      if (previousDuplicate) {
        await dismissDuplicate(previousDuplicate, assertContext);
        initialRoots = dialogRoots();
      }
      const before = history(url, scope, labels[action]);
      const originalFeedback = feedback();
      let request = requestForm(initialRoots);
      const ignoredRoots = new Set();
      if (request) {
        for (const root of initialRoots) {
          if (root !== request.root && !root.contains(request.root) && !request.root.contains(root)) {
            ignoredRoots.add(root);
          }
        }
        if (otherDialog(initialRoots, request.root, ignoredRoots)) {
          throw new Error(msg("Google 页面有其他对话框，请处理该对话框后继续。", "Another dialog is open on Google Search Console. Dismiss it and resume."));
        }
      } else {
        let open;
        try {
          open = await waitFor(() => {
            const opener = control(document, labels.open);
            return canClick(opener) && opener;
          }, msg(
            "未找到可操作的「新要求」按钮。请确认当前为 Google 的「暂时移除」标签页，并检查是否有对话框遮挡。",
            "Could not find an active 'New request' button. Ensure you are on the Temporary removals tab with no blocking dialog.",
          ));
        } catch (error) {
          if (otherDialog(dialogRoots())) {
            throw new Error(msg("Google 页面有其他对话框，请处理该对话框后继续。", "Another dialog is open on Google Search Console. Dismiss it and resume."));
          }
          throw error;
        }
        assertContext();
        for (const root of dialogRoots()) ignoredRoots.add(root);
        open.click();
        request = await waitFor(() => requestForm(dialogRoots()), msg(
          "已点击「新要求」，但无法核对表单标题、操作标签、输入框和按钮。",
          "Clicked 'New request', but could not verify the form fields and buttons.",
        ));
        ignoredRoots.delete(request.root);
      }
      if (request.input.value) {
        throw new Error(msg("Google 的「新要求」已填有网址，请先处理原表单。", "Google 'New request' form already contains a URL. Clear or finish it first."));
      }
      const form = request.root;
      const tab = await waitFor(() => control(form, labels[action], tabRole), msg("未识别到 Google 的操作标签。", "Could not identify the Google action tab."));
      const actionSelected = () => tab.isConnected && tab.getAttribute("aria-selected") === "true";
      if (!actionSelected() && canClick(tab)) tab.click();
      await waitFor(actionSelected, msg("无法确认 Google 的操作类型。", "Could not confirm the selected Google action."));
      let scopeSelected = () => true;
      if (action === "remove") {
        let found = 0;
        const pair = await waitFor(() => {
          const match = scopeControls(form);
          found = match.found;
          return match.pair;
        }, () => msg(
          `无法唯一核对 Google 的单网址和前缀选项，已识别 ${found}/2 项选中状态。`,
          `Could not verify both Google URL scope radio options (matched ${found}/2).`,
        ));
        const otherScope = scope === 'exact' ? 'prefix' : 'exact';
        scopeSelected = () => {
          const current = scopeControls(form).pair;
          return current?.[scope].selected === true && current[otherScope].selected === false;
        };
        if (!scopeSelected()) {
          const target = pair[scope].target;
          if (!canClick(target)) throw new Error(msg('Google 的目标匹配范围选项不可操作。', 'Google target scope option is not clickable.'));
          target.click();
          await waitFor(scopeSelected, msg('Google 未确认所选匹配范围，已暂停。', 'Google did not confirm the selected scope. Paused.'));
        }
      }
      const input = await waitFor(() => urlField(form), msg("未识别到唯一的 Google URL 输入框。", "Could not find a unique Google URL input field."));
      assertContext();
      if (input.value || !canClick(input) || otherDialog(dialogRoots(), form, ignoredRoots)) {
        throw new Error(msg("Google 表单已填有网址或发生变化，请先检查原表单。", "Google form changed or already contains a URL. Check the page."));
      }
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, url);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const next = await waitFor(() => {
        const button = control(form, labels.next);
        return canClick(button) && button;
      }, msg("Google 的「下一页」按钮不可用。", "Google 'Next' button is not available."));
      assertContext();
      const roots = dialogRoots();
      if (!actionSelected() || !scopeSelected() || input.value !== url || !roots.includes(form) || otherDialog(roots, form, ignoredRoots)) {
        throw new Error(msg("Google 表单中的 URL 或操作与队列不一致。", "Google form URL or action no longer matches the queue."));
      }
      next.click();

      function response() {
        const messages = [...feedback()].filter(message => !originalFeedback.has(message));
        const limits = messages.filter(message => quotaPatterns.some(pattern => pattern.test(message)));
        if (limits.length) {
          const daily = limits.some(message => dailyLimits.some(pattern => pattern.test(message)));
          return { status: "blocked", message: msg("Google 提示已达配额或需要稍后重试。", "Google reported a quota limit or asked to try again later."),
            ...(daily && { retryAt: Date.now() + 24 * 60 * 60 * 1000 }) };
        }
        const duplicate = duplicateDialog(dialogRoots(), ignoredRoots);
        if (duplicate) return { duplicate };
        if (messages.some(message => rejectionPatterns.some(pattern => pattern.test(message)))) {
          return { status: "rejected", message: msg("Google 拒绝了此 URL，请检查站点属性、URL 或已有请求。", "Google rejected this URL. Check the property, URL, or existing requests.") };
        }
        return null;
      }

      async function finish(result) {
        if (result.duplicate) {
          if (receiptKey) {
            await chrome.storage.local.set({ [receiptKey]: { url, scope, action, property: context.property, status: 'duplicate' } });
          }
          await dismissDuplicate(result.duplicate, assertContext, ignoredRoots);
          return { status: 'duplicate', message: msg('Google 确认该网址已有一项有效请求。', 'Google confirmed an active request already exists for this URL.') };
        }
        if (result.status !== 'rejected' || !otherDialog(dialogRoots(), null, ignoredRoots)) return result;
        const dismiss = rejectionDismissal(dialogRoots(), url, originalFeedback, ignoredRoots);
        const message = msg('Google 拒绝了该网址，相关窗口仍需处理，请检查后继续。', 'Google rejected the URL and a dialog remains open. Check the page and resume.');
        if (!dismiss) return { status: 'blocked', message };
        assertContext();
        dismiss.click();
        try {
          await waitFor(() => {
            assertContext();
            return !otherDialog(dialogRoots(), null, ignoredRoots);
          }, message);
        } catch (error) {
          return { status: 'blocked', message: error.message };
        }
        return result;
      }
      const confirmation = await waitFor(() => {
        const result = response();
        if (result) return { result };
        return confirmationFor(url, dialogRoots(), ignoredRoots);
      }, msg("点击「下一页」后无法同时核对 Google 的目标网址和提交按钮，请检查 Google 确认窗口。", "Could not verify the target URL and submit button after clicking Next. Check the Google dialog."));
      if (confirmation.result) return await finish(confirmation.result);
      ignoredRoots.delete(confirmation.root);
      assertContext();
      success = watchSuccess();
      submitted = true;
      confirmation.confirm.click();

      const result = await waitFor(() => {
        assertContext();
        const result = response();
        if (result) return result;
        const currentRoots = dialogRoots();
        if ((currentRoots.includes(confirmation.root) && interactiveDialog(confirmation.root)) ||
            currentRoots.some(root => !ignoredRoots.has(root) && hasDialogText(root, submittingLabels))) return null;
        if (success.seen()) return { status: "submitted", message: msg("Google 显示已提交请求。", "Google confirmed request submitted.") };
        const after = history(url, scope, labels[action]);
        if (after.length <= before.length) return null;
        const newRows = after.filter(row => !before.some(old => old.signature === row.signature));
        if (newRows.length !== 1) return null;
        if (newRows[0].state === "rejected") {
          return { status: "rejected", message: msg("Google 的请求记录显示请求遭拒。", "Google request history shows the request was denied.") };
        }
        if (newRows[0].state) return { status: "submitted", message: msg("Google 已记录请求。", "Google recorded the request.") };
        return null;
      }, msg("已点击「提交请求」，但未能核实成功提示或新记录。请在 Google 页面核对后再继续。", "Clicked Submit request, but could not verify confirmation or history. Check Google Search Console."));
      return await finish(result);
    } catch (error) {
      return { status: submitted ? "uncertain" : "blocked", message: error.message };
    } finally {
      success?.stop();
    }
  }

  globalThis.webmasterRemovalAdapter = { getContext, submit, reconcile };
})();
