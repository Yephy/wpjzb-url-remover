export const resultStatuses = {
  submitted: "已提交",
  inspected: "已检查",
  duplicate: "重复跳过",
  rejected: "平台拒绝",
  uncertain: "待确认",
};

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\t\r\n]|^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function reportCsv(job) {
  const rows = [["URL", "状态", "详情"], ...job.results.map(({ url, status, message }) => [url, resultStatuses[status], message])];
  return `\uFEFF${rows.map(row => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function reportFilename(job) {
  return `网址提交-${job.context.platform}-${new Date().toISOString().slice(0, 10)}.csv`;
}
