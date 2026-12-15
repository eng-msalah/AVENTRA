import { apiFetch } from '@/shared/api/client';
import type { ReportData } from '@/features/reports/components/ReportDocument';
import signatureUrl from '@/shared/assets/brand/signature.png?url';
import { resolveUploadUrl } from '@/shared/config';

/* ---------------------------------------------------------------------------
 * Report print styles (injected into the print window alongside the
 * component CSS, mirroring invoicePrint.ts).
 * ------------------------------------------------------------------------- */
const REPORT_PRINT_STYLES = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: var(--font-inter); color: #33475c; background: #eef5fb; }
@page { size: A4 landscape; margin: 8mm; }
@media print {
  html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; overflow: visible; }
  .print-toolbar { display: none !important; }
}
.print-toolbar { position: sticky; top: 0; z-index: 10; display: flex; justify-content: flex-end; gap: 10px; padding: 12px 16px; background: #1f3449; border-bottom: 1px solid #3f6386; }
.print-toolbar button { display: inline-flex; align-items: center; gap: 8px; border: 1px solid #a9cbe9; background: #eef5fb; color: #1f3449; font: 700 13px var(--font-inter); padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.print-toolbar button:hover { background: #d7e7f5; }
.print-toolbar .hint { font: 11px var(--font-inter); color: #b7cfe4; align-self: center; }
`;

/* CSS variables from the invoice design system */
const INVOICE_TOKENS = `
:root {
  --invoice-sky: #a9cbe9;
  --invoice-sky-light: #eef6fc;
  --invoice-mountain-far: #d6e5f2;
  --invoice-mountain-mid: #b4cde3;
  --invoice-mountain-near: #8caac9;
  --invoice-navy: #1f3449;
  --invoice-ink: #33475c;
  --invoice-blue-soft: #d7e7f5;
  --invoice-panel: #ffffff;
  --invoice-panel-tint: #f6fafd;
  --invoice-font-display: var(--font-playfair-display);
  --invoice-font-body: var(--font-inter);
}
`;

function toolbarLabel(lang: string) {
  return lang === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save as PDF';
}

function toolbarHint(lang: string) {
  return lang === 'ar' ? 'اضغط ثم اختر "حفظ كـ PDF" من النافذة' : 'then choose "Save as PDF" in the dialog';
}

/**
 * Open the print window for report data that has already been fetched —
 * lets callers (the Reports console) fetch once and reuse the payload
 * for other formats without a second request.
 */
export function printReportData(reportData: ReportData): void {
  /* Open popup window and write the rendered HTML */
  const win = window.open('', '_blank', 'width=920,height=760');
  if (!win) throw new Error('Pop-up blocked');

  const safeName = `${reportData.reportTitle}-${reportData.reportNo}`.replace(/[^\p{L}\p{N}\-]+/gu, '-');

  /* Pre-render the document HTML server-side using renderToString-like approach.
     Since we need React rendering in a static context, we build the HTML
     directly from the data (same pattern as invoicePrint). */
  const html = buildReportHTML(reportData, safeName);
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
}

/**
 * Fetch report data from the server and open a print window to render it.
 */
export async function printReport(params: {
  apiUrl: string;
  body: Record<string, unknown>;
}): Promise<ReportData> {
  const { apiUrl, body } = params;

  /* 1. Fetch report data from server */
  const res = await apiFetch(`${apiUrl}/reports/data`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Failed to fetch report data');

  const reportData: ReportData = json.data;

  printReportData(reportData);
  return reportData;
}

/* ---------------------------------------------------------------------------
 * Build a full HTML document string from report data.
 * Uses the same visual tokens as InvoiceShell for design consistency.
 * The QR code is rendered as an <img> with the data URL from qrcode npm.
 * ------------------------------------------------------------------------- */
function buildReportHTML(data: ReportData, title: string): string {
  const { lang, agency, reportNo, reportTitle, clientName, period, periodDetails,
    approvedBy, groups, totals, notesTitle, notes, footnote } = data;

  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  /* Grouped tables */
  const groupHTML = (groups || []).map(group => {

    const tableHeaders = group.headers.map((h: string, hi: number) => {
      const cls = group.alignEndColumns?.includes(hi) ? ' rpt-end' : '';
      return `<th class="${cls}">${escapeHTML(h)}</th>`;
    }).join('');

    const tableRows = group.rows.map((row: string[], ri: number) => {
      const cells = row.map((cell: string, ci: number) => {
        let cls = '';
        if (ci === 0) {
          cls = 'rpt-cell';
        } else if (group.alignEndColumns?.includes(ci)) {
          cls = 'rpt-cell rpt-end';
        } else {
          cls = 'rpt-cell--wrap';
        }
        const isRemaining = ci === group.alignEndColumns?.[group.alignEndColumns.length - 1];
        const unpaid = isRemaining && (group.remainingAmounts?.[ri] ?? 0) > 0;
        if (unpaid) cls += ' rpt-remaining--unpaid';
        return `<td class="${cls}" dir="ltr">${escapeHTML(cell)}</td>`;
      }).join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    return `
    <div class="rpt-group">
      <div class="rpt-group-header">
        <span class="rpt-group-header__title">${escapeHTML(group.label)}</span>
        <span class="rpt-group-header__count">${group.rows.length}</span>
      </div>
      <div class="rpt-table-wrap">
        <table class="rpt-table">
          <thead><tr>${tableHeaders}</tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </div>`;
  }).join('');

  /* Totals */
  const regularTotals = totals.filter(r => r.tone !== 'grand');
  const grandTotals = totals.filter(r => r.tone === 'grand');

  const totalRowsHTML = regularTotals.map((row: typeof totals[number]) => {
    const cls = row.tone === 'base' ? ' rpt-payrow--base' : row.tone === 'paid' ? ' rpt-payrow--paid' : row.tone === 'unpaid' ? ' rpt-payrow--unpaid' : '';
    return `<div class="rpt-payrow${cls}"><span class="rpt-payrow__k">${escapeHTML(row.label)}</span><span class="rpt-payrow__v" dir="ltr">${escapeHTML(row.value)}</span></div>`;
  }).join('');

  const grandRowHTML = grandTotals.map((row: typeof totals[number]) =>
    `<div class="rpt-payrow rpt-payrow--grand"><span class="rpt-payrow__k">${escapeHTML(row.label)}</span><span class="rpt-payrow__v" dir="ltr">${escapeHTML(row.value)}</span></div>`
  ).join('');

  const notesHTML = notes ? `
    <div class="rpt-notes">
      <span class="rpt-notes__title">${escapeHTML(notesTitle || (lang === 'ar' ? 'ملاحظات' : 'Notes'))}</span>
      <div class="rpt-notes__body">${escapeHTML(notes)}</div>
    </div>` : '';

  const signHTML = approvedBy ? `
    <div class="rpt-sign">
      <div class="rpt-sign__box">
        <span class="rpt-sign__label">${lang === 'ar' ? 'تمت الموافقة بواسطة' : 'Approved By'}</span>
        <img src="${signatureUrl}" alt="" aria-hidden="true" class="rpt-sign__img" />
        <div class="rpt-sign__line"></div>
        <span class="rpt-sign__name">${escapeHTML(approvedBy)}</span>
      </div>
    </div>` : '';

  /* QR: generate synchronously with a placeholder then replace.
     We'll use a server-side renderable approach: generate QR in a <script> tag. */
  const qrPlaceholder = '<div class="rpt-header__qr" id="rpt-qr"></div>';

  const reportTitleText = reportTitle;
  const taglineText = lang === 'ar' ? 'السياحة والسفر' : 'Travel & Tourism';
  const forLabel = lang === 'ar' ? 'لـ' : 'For';
  const periodLabel = lang === 'ar' ? 'الفترة' : 'Period';
  const reportNoLabel = lang === 'ar' ? 'رقم التقرير' : 'Report #';
  const recordsLabel = lang === 'ar' ? 'السجلات' : 'Records';
  const totalLabel = lang === 'ar' ? 'الإجمالي' : 'TOTAL SUMMARY';
  const thanksText = lang === 'ar' ? 'شكراً لثقتكم بنا' : 'Thank you for your trust';
  const thanksSub = `${agency.name} · ${period}`;

  /* Load report.css content inline */
  const reportCSS = getReportCSSInline();

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHTML(title)}</title>
<link rel="stylesheet" href="/fonts/fonts.css" />
<style>${INVOICE_TOKENS}${REPORT_PRINT_STYLES}${reportCSS}</style>
</head>
<body>
<div class="print-toolbar">
  <span class="hint">${toolbarHint(lang)}</span>
  <button type="button" onclick="window.focus(); window.print();">${toolbarLabel(lang)}</button>
</div>

<div class="rpt-shell" dir="${dir}" lang="${lang}">
  <header class="rpt-header">
    <div class="rpt-header__left">
      <div class="rpt-header__brand">
        ${agency.logoUrl
          ? `<img src="${escapeHTML(resolveUploadUrl(agency.logoUrl))}" alt="" aria-hidden="true" class="rpt-header__logo" />`
          : `<span class="rpt-header__logo rpt-header__logo--text">${escapeHTML((agency.logoText || agency.name || '??').slice(0, 2).toUpperCase())}</span>`}
        <div>
          <h1 class="rpt-header__title">${escapeHTML(reportTitleText)}</h1>
          <div class="rpt-header__rule"></div>
          <p class="rpt-header__agency">${escapeHTML(agency.name || '')}</p>
          <p class="rpt-header__tagline">${taglineText}</p>
        </div>
      </div>
    </div>
    ${qrPlaceholder}
  </header>

  <div class="rpt-info">
    <div class="rpt-info__cell">
      <span class="rpt-info__label">${reportNoLabel}</span>
      <span class="rpt-info__value">${escapeHTML(reportNo)}</span>
    </div>
    <div class="rpt-info__cell">
      <span class="rpt-info__label">${forLabel}</span>
      <span class="rpt-info__value">${escapeHTML(clientName)}</span>
    </div>
    <div class="rpt-info__cell">
      <span class="rpt-info__label">${periodLabel}</span>
      <span class="rpt-info__value">${escapeHTML(period)}</span>
    </div>
  </div>

  <div class="rpt-body">
    <div class="rpt-highlight">
      <div class="rpt-seg">
        <span class="rpt-seg__label">${recordsLabel}</span>
        <span class="rpt-seg__value">${escapeHTML(periodDetails)}</span>
      </div>
      <div class="rpt-seg">
        <span class="rpt-seg__label">${periodLabel}</span>
        <span class="rpt-seg__value">${escapeHTML(period)}</span>
      </div>
    </div>

    ${groupHTML}

    ${totals.length > 0 ? `
    <div class="rpt-summary">
      <div class="rpt-paybox">
        <p class="rpt-paybox__heading">${totalLabel}</p>
        ${totalRowsHTML}
        ${grandRowHTML}
      </div>
    </div>` : ''}

    ${notesHTML}
    ${signHTML}

    <div class="rpt-thanks">
      <p class="rpt-thanks__script">${thanksText}</p>
      <p class="rpt-thanks__sub">${escapeHTML(thanksSub)}</p>
    </div>
  </div>

  <footer class="rpt-footer">
    <p class="rpt-footer__note">${escapeHTML(footnote)}</p>
  </footer>
</div>

<script src="https://cdn.jsdelivr.net/npm/qrcode@1/build/qrcode.min.js"></script>
<script>
(function() {
  var el = document.getElementById('rpt-qr');
  if (!el || typeof QRCode === 'undefined') return;
  QRCode.toCanvas(document.createElement('canvas'), ${JSON.stringify(reportNo)}, {
    color: { dark: '#1f3449', light: '#ffffff' },
    width: 64,
    margin: 1
  }, function(err, canvas) {
    if (err || !canvas) return;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.borderRadius = '6px';
    el.appendChild(canvas);
  });
})();
</script>
<script>
(function() {
  var printed = false;
  function doPrint() {
    if (printed) return;
    printed = true;
    try { window.focus(); window.print(); } catch (e) {}
  }
  var loaded = false;
  window.addEventListener('load', function() {
    loaded = true;
    setTimeout(doPrint, 400);
  });
  setTimeout(function() { if (!loaded) doPrint(); }, 1500);
})();
</script>
</body>
</html>`;
}

function escapeHTML(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------------------------------------------------------------------------
 * Inline report.css content for the print window (avoids needing a bundler
 * in the popup).
 * ------------------------------------------------------------------------- */
function getReportCSSInline(): string {
  return `
.rpt-shell{font-family: var(--invoice-font-body);background:var(--invoice-panel);color:var(--invoice-ink);width:100%;max-width:none;margin:0;overflow:hidden}
.rpt-shell*{box-sizing:border-box}
.rpt-header{background:var(--invoice-navy);padding:28px 40px 24px;display:flex;align-items:flex-start;justify-content:space-between;gap:20px}
.rpt-header__left{flex:1;min-width:0}
.rpt-header__brand{display:flex;align-items:flex-start;gap:16px}
.rpt-header__logo{width:72px;height:72px;object-fit:contain;flex-shrink:0;border-radius:10px;background:var(--invoice-panel);padding:4px}
.rpt-header__logo--text{display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:#1f3449;padding:0;object-fit:unset}
.rpt-header__title{font-family: var(--invoice-font-display);font-size:28px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;color:var(--invoice-panel);line-height:1.1}
.rpt-header__rule{margin-top:10px;height:3px;width:80px;background:var(--invoice-blue-soft);opacity:0.7;border-radius:3px}
.rpt-header__agency{margin-top:10px;font-size:12px;font-weight:700;color:#a9cbe9}
.rpt-header__tagline{margin-top:3px;font-size:10px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:#7b97b3}
.rpt-header__qr{width:72px;height:72px;background:var(--invoice-panel);border:1px solid #cfe2f1;border-radius:10px;padding:4px;flex-shrink:0}
.rpt-header__qr img{width:100%;height:100%;display:block}
html[dir="rtl"] .rpt-header__title{letter-spacing:0.02em;font-size:26px}
html[dir="rtl"] .rpt-header__tagline{letter-spacing:0.03em}
.rpt-info{display:flex;align-items:stretch;gap:0;margin:20px 40px 0;background:var(--invoice-panel-tint);border:1px solid #dceaf6;border-radius:12px;overflow:hidden}
.rpt-info__cell{flex:1 1 0;min-width:0;padding:14px 18px}
.rpt-info__cell+.rpt-info__cell{border-inline-start:1px solid #e2eefa}
.rpt-info__label{display:block;font-size:9px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#5b84a6;margin-bottom:4px}
html[dir="rtl"] .rpt-info__label{letter-spacing:0.02em}
.rpt-info__value{font-weight:700;font-size:13px;color:var(--invoice-navy);word-break:break-word}
.rpt-body{padding:20px 40px 0;overflow:hidden}
.rpt-highlight{display:flex;margin-top:20px;border:1px solid #cfe2f1;border-radius:12px;overflow:hidden;page-break-inside:avoid}
.rpt-seg{flex:1 1 0;min-width:0;background:var(--invoice-blue-soft);padding:11px 16px}
.rpt-seg+.rpt-seg{border-inline-start:1px solid #c9def0}
.rpt-seg__label{display:block;font-size:9px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#5b84a6}
html[dir="rtl"] .rpt-seg__label{letter-spacing:0.02em}
.rpt-seg__value{display:block;margin-top:3px;font-weight:800;font-size:13.5px;color:var(--invoice-navy);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rpt-table-wrap{margin-top:16px;border:1px solid #dbe9f6;border-radius:12px;overflow:hidden;max-width:100%}
.rpt-group{margin-top:20px}
.rpt-group-header{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding:10px 16px;background:var(--invoice-navy);border-radius:8px 8px 0 0;page-break-after:avoid}
.rpt-group-header__title{font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--invoice-panel);margin:0}
html[dir="rtl"] .rpt-group-header__title{letter-spacing:0.02em}
.rpt-group-header__count{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;background:rgba(255,255,255,0.18);border-radius:11px;font-size:10px;font-weight:800;color:#a9cbe9}
.rpt-group .rpt-table-wrap{border-radius:0 0 12px 12px;margin-top:0}
.rpt-remaining--unpaid{color:#d32f2f !important;font-weight:700}
.rpt-table{width:100%;table-layout:fixed;border-collapse:collapse}
.rpt-table thead th{background:#eef5fc;color:#3f6386;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;text-align:start;padding:11px 14px;border-bottom:2px solid #d4e5f4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html[dir="rtl"] .rpt-table thead th{letter-spacing:0.02em}
.rpt-table thead th:last-child{text-align:end}
.rpt-table tbody td{padding:10px 14px;border-bottom:1px solid #eef4fa;color:var(--invoice-ink);font-size:12px}
.rpt-table tbody tr:nth-child(even) td{background:#fbfdff}
.rpt-table tbody tr:last-child td{border-bottom:none}
.rpt-end{text-align:end}
.rpt-cell{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:0}
.rpt-cell--wrap{white-space:normal;overflow-wrap:break-word;word-break:normal;overflow:hidden;max-width:0}
.rpt-summary{display:flex;justify-content:flex-end;margin-top:24px;page-break-inside:avoid}
.rpt-paybox{width:320px;max-width:100%;background:var(--invoice-panel);border:1px solid #d7e6f4;border-radius:14px;padding:18px 22px 16px;box-shadow:0 2px 10px rgba(31,52,73,0.06)}
.rpt-paybox__heading{font-size:11px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#5f7b99}
html[dir="rtl"] .rpt-paybox__heading{letter-spacing:0.02em}
.rpt-payrow{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:7px 0;font-size:12px}
.rpt-payrow__k{color:#6b829a}
.rpt-payrow__v{color:var(--invoice-navy);font-weight:700}
.rpt-payrow--base .rpt-payrow__k,.rpt-payrow--base .rpt-payrow__v{font-size:10.5px;color:#8ba2b8;font-weight:600}
.rpt-payrow--paid .rpt-payrow__v{color:#2e7d59}
.rpt-payrow--unpaid .rpt-payrow__v{color:#b04a57}
.rpt-payrow--grand{margin-top:12px;padding-top:14px;border-top:2px solid #3f6386}
.rpt-payrow--grand .rpt-payrow__k{font-size:10px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#3f6386}
html[dir="rtl"] .rpt-payrow--grand .rpt-payrow__k{letter-spacing:0.02em}
.rpt-payrow--grand .rpt-payrow__v{font-size:20px;font-weight:900;color:var(--invoice-navy)}
.rpt-notes{margin-top:24px;border-top:1px dashed #c7dced;padding-top:14px}
.rpt-notes__title{display:block;font-size:10.5px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:#6f90ae;margin-bottom:8px}
.rpt-notes__body{font-size:12px;line-height:1.65;color:#44586e;white-space:pre-wrap}
.rpt-sign{display:flex;justify-content:flex-end;margin-top:40px;page-break-inside:avoid}
.rpt-sign__box{width:280px;max-width:100%;text-align:center}
.rpt-sign__label{display:block;font-size:10px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#6f90ae;margin-bottom:4px}
.rpt-sign__img{display:block;width:250px;max-width:100%;height:auto;margin:4px auto -28px;object-fit:contain;position:relative;z-index:1}
.rpt-sign__line{border-top:1.5px solid var(--invoice-navy);opacity:0.55;margin-top:30px}
.rpt-sign__name{display:block;margin-top:8px;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#4a6a88}
.rpt-thanks{margin-top:28px;text-align:center;padding:0 20px}
.rpt-thanks__script{font-family: var(--invoice-font-display);font-style:italic;font-weight:700;font-size:20px;color:#3f6386;line-height:1.2}
.rpt-thanks__sub{font-size:9.5px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:#7b97b3;margin-top:6px}
html[dir="rtl"] .rpt-thanks__sub{letter-spacing:0.03em}
.rpt-footer{margin-top:28px;border-top:1px solid #d6e5f3;padding:14px 40px 16px;text-align:center;background:#f2f8fd}
.rpt-footer__note{font-size:10px;color:#7b97b3}
@media screen and (max-width:720px){
  .rpt-header{padding:18px 16px 16px;gap:12px}
  .rpt-header__title{font-size:20px}
  .rpt-header__logo,.rpt-header__qr{width:56px;height:56px}
  .rpt-info{margin:16px 16px 0;flex-wrap:wrap}
  .rpt-info__cell{flex:1 1 100%;padding:10px 14px}
  .rpt-info__cell+.rpt-info__cell{border-inline-start:none;border-top:1px solid #e2eefa}
  .rpt-body{padding:16px 16px 0}
  .rpt-highlight{flex-direction:column}
  .rpt-seg+.rpt-seg{border-inline-start:none;border-top:1px solid #c9def0}
  .rpt-table-wrap{overflow-x:auto}
  .rpt-footer{padding:10px 16px 14px}
}
@media print{
  .rpt-shell{overflow:visible;font-size:9pt;line-height:1.35}
  .rpt-header__title{font-size:19pt}
  .rpt-header__agency{font-size:8.5pt}
  .rpt-header__tagline{font-size:7pt}
  .rpt-header__logo--text{font-size:17pt}
  .rpt-info__label,.rpt-seg__label{font-size:6.5pt}
  .rpt-info__value{font-size:9pt}
  .rpt-seg__value{font-size:9.5pt}
  .rpt-table thead th{font-size:7.5pt}
  .rpt-table tbody td{font-size:8pt}
  .rpt-payrow{font-size:8.5pt}
  .rpt-payrow--base .rpt-payrow__k,.rpt-payrow--base .rpt-payrow__v{font-size:7.5pt}
  .rpt-payrow--grand .rpt-payrow__v{font-size:14pt}
  .rpt-notes__title{font-size:7.5pt}
  .rpt-notes__body{font-size:8.5pt}
  .rpt-thanks__script{font-size:13pt}
  .rpt-thanks__sub{font-size:7pt}
  .rpt-footer__note{font-size:7.5pt}
  .rpt-table-wrap{overflow:hidden}
  .rpt-table thead{display:table-header-group}
  .rpt-table tfoot{display:table-footer-group}
  .rpt-table tbody tr{break-inside:avoid;page-break-inside:avoid}
  .rpt-group-header{break-after:avoid;page-break-after:avoid}
  .rpt-highlight,.rpt-summary,.rpt-notes,.rpt-sign,.rpt-footer{break-inside:avoid;page-break-inside:avoid}
}
`;
}
