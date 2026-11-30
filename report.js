import { resultStatusLabels, t } from "./i18n.js";

export const resultStatuses = resultStatusLabels;

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\t\r\n]|^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function reportCsv(job) {
  const rows = [
    ["URL", t("状态", "Status"), t("详情", "Details")],
    ...job.results.map(({ url, status, message }) => [url, resultStatuses[status], message]),
  ];
  return `\uFEFF${rows.map(row => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function reportFilename(job) {
  return `${t("网址提交", "url-submit")}-${job.context.platform}-${new Date().toISOString().slice(0, 10)}.csv`;
}
