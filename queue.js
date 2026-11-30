const googleRemovalsPath = /^(?:\/u\/\d+)?\/search-console\/removals\/?$/u;
const googleInspectPath = /^(?:\/u\/\d+)?\/search-console\/inspect\/?$/u;
const bingOrigins = new Set(['https://www.bing.com', 'https://bing.com', 'https://cn.bing.com']);

const pacing = {
  safe: { delay: 3500, batchSize: 100 },
  standard: { delay: 1600, batchSize: 1000 },
  fast: { delay: 650, batchSize: 10000 },
};

export const indexNowEndpoint = 'https://api.indexnow.org/indexnow';

export function batching(speed) {
  if (!Object.hasOwn(pacing, speed)) throw new Error('请选择安全、标准或快速模式。');
  return pacing[speed];
}

export function isGoogleInspectUrl(tabUrl) {
  const url = new URL(tabUrl);
  return url.origin === 'https://search.google.com' && googleInspectPath.test(url.pathname);
}

export function platformFor(tabUrl) {
  if (!tabUrl) throw new Error('请在站长后台页面点击扩展图标，授权访问当前标签页。');
  const url = new URL(tabUrl);
  if (url.origin === 'https://search.google.com' &&
      (googleRemovalsPath.test(url.pathname) || googleInspectPath.test(url.pathname))) {
    return 'google';
  }
  if (bingOrigins.has(url.origin) && url.pathname.replace(/\/$/, '').toLowerCase() === '/webmasters/searchconfig/blockurl') {
    return 'bing';
  }
  throw new Error('请打开 Google Removals 或 Bing Block URLs，再点击扩展图标。');
}

export function sameContext(first, second) {
  return !!first && !!second && first.platform === second.platform &&
    first.property === second.property && first.page === second.page;
}

function parseUrl(value) {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/u.test(value)) {
    throw new Error('请输入完整的 HTTP 或 HTTPS URL。');
  }
  const url = new URL(value);
  if (url.username || url.password) throw new Error('URL 不可包含用户名或密码。');
  return url;
}

function propertyMatcher(context) {
  if (context.platform === 'google' && context.property.startsWith('sc-domain:')) {
    const domain = context.property.slice('sc-domain:'.length);
    if (!domain || /[\/:@?#\\\s]/u.test(domain)) throw new Error('无法识别 Google 网域资源。');
    const hostname = new URL(`https://${domain}`).hostname;
    return (url) => url.hostname === hostname || url.hostname.endsWith(`.${hostname}`);
  }
  const base = parseUrl(context.property);
  if (base.search || base.hash) throw new Error('无法识别站点资源的 URL 前缀。');
  return (url) => url.origin === base.origin && url.href.startsWith(base.href);
}

function parseRows(text, validate) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('请先输入 URL，每行一条。');
  const urls = new Set();
  const rejected = [];
  let duplicates = 0;
  for (const [index, line] of text.split(/\r\n?|\n/u).entries()) {
    const value = line.trim();
    if (!value) continue;
    try {
      const url = parseUrl(value);
      if (url.hash || value.includes('#')) throw new Error('请删除 URL 片段（# 及后续部分）。');
      validate(url);
      if (urls.has(url.href)) duplicates += 1;
      urls.add(url.href);
    } catch (error) {
      rejected.push({ line: index + 1, value, reason: error.message });
    }
  }
  return { urls: [...urls], duplicates, rejected };
}

export function prepareQueue({ context, text, scope, action, speed }) {
  batching(speed);
  const inspecting = context.platform === 'google' && ['inspect', 'index'].includes(action);
  if (!['exact', 'prefix'].includes(scope) || (!['remove', 'cache'].includes(action) && !inspecting)) {
    throw new Error('请选择有效的操作和范围。');
  }
  if (context.platform === 'google' && (action === 'cache' || inspecting) && scope === 'prefix') {
    throw new Error('Google 清除摘要和网址检查仅支持单个 URL。');
  }
  const belongsToProperty = propertyMatcher(context);
  const rows = parseRows(text, (url) => {
    if (!belongsToProperty(url)) throw new Error('不属于当前站点资源。');
    if (context.platform === 'bing' && scope === 'prefix' && (!url.pathname.endsWith('/') || url.href.includes('?'))) {
      throw new Error('Bing 目录需要以 / 结尾，且不可包含查询参数。');
    }
  });
  return { context, scope, action, speed, ...rows };
}

export function prepareIndexNow({ text, key, keyLocation, speed }) {
  batching(speed);
  if (typeof key !== 'string' || !/^[a-zA-Z0-9-]{8,128}$/u.test(key.trim())) {
    throw new Error('请输入有效的 IndexNow 密钥，长度为 8 至 128 个字符，只能包含字母、数字或连字符。');
  }
  keyLocation = typeof keyLocation === 'string' ? keyLocation.trim() : '';
  const keyFile = keyLocation ? parseUrl(keyLocation) : null;
  if (keyFile && (keyLocation.includes('#') || keyFile.pathname.endsWith('/'))) {
    throw new Error('密钥文件地址应指向实际文件，且不能包含 URL 片段。');
  }
  const directory = keyFile ? keyFile.pathname.slice(0, keyFile.pathname.lastIndexOf('/') + 1) : '/';
  let hostname = keyFile?.hostname;
  const rows = parseRows(text, (url) => {
    if (hostname && url.hostname !== hostname) throw new Error('每批 IndexNow 推送只能发送同一主机名的网址。');
    if (!url.pathname.startsWith(directory)) throw new Error('网址超出密钥文件所在的目录范围。');
    hostname ??= url.hostname;
  });
  const context = { platform: 'indexnow', property: hostname ?? '', page: indexNowEndpoint };
  return {
    preview: { context, scope: 'exact', action: 'push', speed, ...rows },
    indexNow: { key: key.trim(), ...(keyFile && { keyLocation: keyFile.href }) },
  };
}
