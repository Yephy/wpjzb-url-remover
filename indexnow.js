import { indexNowEndpoint } from './queue.js';

export async function pushIndexNow(host, settings, urlList) {
  try {
    const response = await fetch(indexNowEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, ...settings, urlList }),
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(18000),
    });
    if (response.status === 200) return { status: 'submitted', message: 'IndexNow 已收到网址。' };
    if (response.status === 202) return { status: 'submitted', message: 'IndexNow 已收到网址，密钥待验证。' };
    if (response.status === 429) return { status: 'blocked', message: 'IndexNow 限流（429）。请稍后继续。' };
    if (response.status === 403) return { status: 'blocked', message: 'IndexNow 密钥验证失败（403）。请检查站点上的密钥文件，修复后继续。' };
    if (response.status === 400 || response.status === 422) {
      return { status: 'blocked', message: `IndexNow 拒绝了批次（${response.status}）。请核对网站、密钥和 URL。` };
    }
    return { status: 'uncertain', message: `IndexNow 返回 ${response.status}。请核对平台记录。` };
  } catch {
    return { status: 'uncertain', message: 'IndexNow 响应超时或连接中断。请核对平台记录。' };
  }
}
