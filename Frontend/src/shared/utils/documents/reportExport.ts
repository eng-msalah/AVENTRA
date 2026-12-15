import { apiFetch } from '@/shared/api/client';
import type { ReportData } from '@/features/reports/components/ReportDocument';

/* ── Formats supported by the Reports console ─────────────────────
 * The backend only produces structured JSON (POST /reports/data);
 * every concrete format is materialised client-side from that JSON:
 *   pdf  → print window (reportPrint.renderReportWindow)
 *   csv  → UTF-8 BOM text blob
 *   json → pretty-printed blob
 *   xlsx → SheetJS workbook (dynamic import, keeps the main bundle lean)
 */
export type ReportFormat = 'pdf' | 'xlsx' | 'csv' | 'json';

export const REPORT_FORMATS: ReportFormat[] = ['pdf', 'xlsx', 'csv', 'json'];

/* ── Local export history (the "Generated Queue" panel) ────────── */

export interface ReportHistoryEntry {
  id: string;
  /** Generated file name including extension, e.g. Report-RPT-1712… .pdf */
  name: string;
  /** ISO timestamp of the run. */
  at: string;
  format: ReportFormat;
  approvedBy: string;
  /** Human-readable period label resolved by the server. */
  period: string;
  /** Exact request body so the run can be reproduced from the queue. */
  body: Record<string, unknown>;
}

const HISTORY_KEY = 'aviora.reportHistory.v1';
const HISTORY_CAP = 16;

export function loadReportHistory(): ReportHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is ReportHistoryEntry =>
        !!e && typeof e === 'object' && typeof (e as ReportHistoryEntry).name === 'string',
    );
  } catch {
    return [];
  }
}

export function pushReportHistory(entry: ReportHistoryEntry): ReportHistoryEntry[] {
  const next = [entry, ...loadReportHistory().filter((e) => e.id !== entry.id)].slice(0, HISTORY_CAP);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // localStorage quota — the queue just won't persist this run.
  }
  return next;
}

/* ── Fetch ──────────────────────────────────────────────────────── */

export async function fetchReportData(
  apiUrl: string,
  body: Record<string, unknown>,
): Promise<ReportData> {
  const res = await apiFetch(`${apiUrl}/reports/data`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const json: { error?: string } = await res.json().catch(() => ({}));
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  const json: { ok?: boolean; error?: string; data?: ReportData } = await res.json();
  if (!json.ok || !json.data) throw new Error(json.error || 'Failed to fetch report data');
  return json.data;
}

/** `Report Title-RPT-17123456.pdf` — same sanitising as the print window. */
export function reportFilename(data: ReportData, ext: string): string {
  const base = `${data.reportTitle}-${data.reportNo}`.replace(/[^\p{L}\p{N}\-]+/gu, '-');
  return `${base}.${ext}`;
}

/* ── Downloads ──────────────────────────────────────────────────── */

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const csvCell = (v: unknown): string => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Flat CSV with one section per service group, plus the totals block. */
export function reportToCSV(data: ReportData): string {
  const lines: string[] = [];
  lines.push([data.reportTitle, data.reportNo, data.period].map(csvCell).join(','));
  if (data.baseCurrency) lines.push([data.lang === 'ar' ? 'العملة' : 'Currency', data.baseCurrency].map(csvCell).join(','));
  lines.push('');
  for (const g of data.groups) {
    lines.push(csvCell(g.label));
    lines.push(g.headers.map(csvCell).join(','));
    for (const row of g.rows) lines.push(row.map(csvCell).join(','));
    lines.push('');
  }
  if (data.totals.length) {
    lines.push(csvCell(data.lang === 'ar' ? 'الإجماليات' : 'Totals'));
    for (const row of data.totals) lines.push([csvCell(row.label), csvCell(row.value)].join(','));
  }
  // BOM keeps Excel happy with Arabic text.
  return `\ufeff${lines.join('\r\n')}`;
}

export function exportReportCSV(data: ReportData): void {
  downloadBlob(new Blob([reportToCSV(data)], { type: 'text/csv;charset=utf-8' }), reportFilename(data, 'csv'));
}

export function exportReportJSON(data: ReportData): void {
  downloadBlob(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
    reportFilename(data, 'json'),
  );
}

export async function exportReportXLSX(data: ReportData): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const used = new Set<string>(['Summary']);
  const sheetName = (raw: string): string => {
    const clean = raw.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 30) || 'Sheet';
    let name = clean;
    let i = 2;
    while (used.has(name)) name = `${clean.slice(0, 27)} ${i++}`;
    used.add(name);
    return name;
  };

  // Overview sheet — report header + totals.
  const overview: (string | number)[][] = [
    [data.reportTitle],
    [data.reportNo],
    [data.period],
    ...(data.baseCurrency ? [[data.lang === 'ar' ? 'العملة' : 'Currency', data.baseCurrency] as (string | number)[]] : []),
    [data.lang === 'ar' ? 'معتمد بواسطة' : 'Approved By', data.approvedBy],
    [],
  ];
  if (data.totals.length) {
    overview.push([data.lang === 'ar' ? 'البند' : 'Item', data.lang === 'ar' ? 'القيمة' : 'Value']);
    for (const row of data.totals) overview.push([row.label, row.value]);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(overview), 'Summary');

  for (const g of data.groups) {
    const aoa: (string | number)[][] = [g.headers, ...g.rows.map((r) => [...r])];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), sheetName(g.label));
  }

  XLSX.writeFile(wb, reportFilename(data, 'xlsx'), { compression: true });
}
