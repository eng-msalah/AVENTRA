import type { ReactNode } from 'react';
import type { AgencyInfo } from '@/shared/types';
import signatureImg from '@/shared/assets/brand/signature.png';
import '@/features/invoices/components/invoice.css';

/* ---------------------------------------------------------------------------
 * Aviora "illustrated travel" invoice theme
 * ---------------------------------------------------------------------------
 * Single source of truth for the visual skin shared by every document the
 * system generates (booking voucher, transfer receipt, trip voucher, client
 * statement). A future brand-colour tweak only needs to change the tokens
 * below (they mirror the `invoice.*` palette).
 * ------------------------------------------------------------------------- */

export const INVOICE_SKY = '#a9cbe9';
export const INVOICE_SKY_LIGHT = '#eef6fc';
export const INVOICE_MOUNTAIN_FAR = '#d6e5f2';
export const INVOICE_MOUNTAIN_MID = '#b4cde3';
export const INVOICE_MOUNTAIN_NEAR = '#8caac9';
export const INVOICE_NAVY = '#1f3449';
export const INVOICE_INK = '#33475c';
export const INVOICE_BLUE_SOFT = '#d7e7f5';
export const INVOICE_PANEL = '#ffffff';
export const INVOICE_PANEL_TINT = '#f6fafd';

const FONT_DISPLAY = 'var(--font-playfair-display)';
const FONT_BODY = 'var(--font-inter)';

/* ---------------------------------------------------------------------------
 * Shared print styles (injected alongside the base print styles so every
 * invoice document, however it is printed, carries the same brand skin).
 * ------------------------------------------------------------------------- */

export const INVOICE_SHELL_STYLES = `
:root {
  --invoice-sky: ${INVOICE_SKY};
  --invoice-sky-light: ${INVOICE_SKY_LIGHT};
  --invoice-mountain-far: ${INVOICE_MOUNTAIN_FAR};
  --invoice-mountain-mid: ${INVOICE_MOUNTAIN_MID};
  --invoice-mountain-near: ${INVOICE_MOUNTAIN_NEAR};
  --invoice-navy: ${INVOICE_NAVY};
  --invoice-ink: ${INVOICE_INK};
  --invoice-blue-soft: ${INVOICE_BLUE_SOFT};
  --invoice-panel: ${INVOICE_PANEL};
  --invoice-panel-tint: ${INVOICE_PANEL_TINT};
  --invoice-font-display: ${FONT_DISPLAY};
  --invoice-font-body: ${FONT_BODY};
  /* Height of the fixed footer row. Mirrored into .inv-body's bottom padding so
     the last content never slides underneath the footer. */
  --inv-footer-h: 150px;
}
.inv-shell { font-family: var(--invoice-font-body); background: linear-gradient(180deg, #e7f1fa 0%, #f5fafd 55%, #fbfcfe 100%); color: var(--invoice-ink); width: 100%; max-width: none; margin: 0; }
@media screen { .inv-shell { overflow: hidden; } }
.inv-shell * { box-sizing: border-box; }

/* ---------- Illustrated header banner ---------- */
/* Full-bleed at the top of page 1: the page has no paper margin, so the banner
   starts flush at the top edge and is never clipped. It is in normal flow;
   subsequent content (and page 2) sit directly beneath it. The header height
   fits its content — the title block provides the vertical space and the sky
   fills whatever height that produces. */
.inv-header { position: relative; }
.inv-sky { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.inv-title-block { position: relative; z-index: 1; max-width: 64%; padding: 34px 44px 42px 46px; }
.inv-doc-title { font-family: var(--invoice-font-display); font-size: 34px; font-weight: 900; letter-spacing: 0.03em; text-transform: uppercase; color: var(--invoice-navy); line-height: 1.08; word-break: break-word; }
.inv-title-rule { margin-top: 12px; height: 3px; width: 118px; background: var(--invoice-navy); opacity: 0.8; border-radius: 3px; }
.inv-subtitle { margin-top: 13px; font-size: 15px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: var(--invoice-navy); }
.inv-subtitle-tag { margin-top: 4px; font-size: 9.5px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #54708e; }
html[dir='rtl'] .inv-doc-title { letter-spacing: 0.01em; font-size: 30px; }
html[dir='rtl'] .inv-subtitle, html[dir='rtl'] .inv-subtitle-tag { letter-spacing: 0.04em; }

/* ---------- Body ---------- */
/* Full-bleed page (no paper margin), so horizontal padding here provides the
   page's breathing room. On screen the footer flows after the content (so it
   never floats over it); at print time a fixed footer is pinned to the bottom
   of every page and .inv-body's bottom padding keeps content clear of it. */
.inv-body { padding: 16px 44px 28px; }

/* Shared small-caps section label */
.inv-label { display: block; font-size: 10.5px; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: #6f90ae; }

/* ---------- Single landscape strip: company (left) + document rows + QR (right) ---------- */
.inv-split { display: flex; align-items: stretch; gap: 26px; margin-top: 18px; background: var(--invoice-panel); border: 1px solid #dceaf6; border-radius: 14px; padding: 16px 22px; break-inside: avoid; page-break-inside: avoid; }
.inv-company { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; flex-shrink: 0; }
.inv-ccontact { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; color: #41586f; white-space: nowrap; }
.inv-ccontact svg { width: 12px; height: 12px; color: #6f90ae; flex-shrink: 0; }
.inv-ccontact span { word-break: break-word; }

.inv-meta { flex: 1; min-width: 0; display: flex; align-items: center; gap: 16px; }
.inv-meta-rows { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(2, auto); gap: 4px 28px; }
.inv-meta-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; min-width: 0; }
.inv-meta-row .inv-k { color: #5b7389; font-size: 10px; font-weight: 700; flex-shrink: 0; }
.inv-meta-row .inv-v { font-weight: 700; color: var(--invoice-navy); font-size: 12.5px; text-align: end; word-break: break-word; }

/* ---------- Grouped booking-voucher strip (badges / dates / reference+QR) ---------- */
.inv-strip-groups { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.inv-badges-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; background: var(--invoice-panel-tint); border: 1px solid #e2eefa; border-radius: 10px; padding: 10px 14px; }
.inv-dates-row { display: flex; gap: 14px; }
.inv-stat { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 12px; background: #fbfdff; border: 1px solid #e2eefa; border-radius: 10px; padding: 11px 16px; }
.inv-stat-icon { width: 36px; height: 36px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--invoice-blue-soft); color: var(--invoice-navy); }
.inv-stat-icon svg { width: 18px; height: 18px; }
.inv-stat-text { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.inv-stat-label { font-size: 9px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #5b84a6; }
.inv-stat-date { font-size: 15px; font-weight: 800; color: var(--invoice-navy); white-space: nowrap; }
.inv-stat-time { font-size: 11px; color: #5b7389; }
.inv-ref-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; background: #fbfdff; border: 1px solid #e2eefa; border-radius: 10px; padding: 10px 16px; }
.inv-ref { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.inv-ref-label { font-size: 9px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #5b84a6; }
.inv-ref-value { font-size: 19px; font-weight: 900; color: var(--invoice-navy); letter-spacing: 0.02em; word-break: break-word; }
html[dir='rtl'] .inv-stat-label, html[dir='rtl'] .inv-ref-label { letter-spacing: 0.02em; }
.inv-details-side { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
.inv-chip-confirmed { display: inline-flex; align-items: center; gap: 6px; background: #eaf4fc; color: #2b6f9e; border: 1px solid #bcd9ee; border-radius: 999px; padding: 6px 12px; font-size: 11.5px; font-weight: 800; white-space: nowrap; }
.inv-chip-confirmed svg { width: 14px; height: 14px; }
.inv-chip-free { display: inline-flex; align-items: center; background: #e7f4ed; color: #2e7d59; border: 1px solid #bfe0cd; border-radius: 999px; padding: 6px 12px; font-size: 11px; font-weight: 800; white-space: nowrap; }
.inv-qr { width: 68px; height: 68px; background: #fff; border: 1px solid #cfe2f1; border-radius: 10px; padding: 4px; flex-shrink: 0; margin-inline-start: auto; }
.inv-qr svg { width: 100%; height: 100%; display: block; }

/* ---------- Quick-glance highlight bar ---------- */
.inv-highlight { display: flex; margin-top: 18px; border: 1px solid #cfe2f1; border-radius: 12px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
.inv-seg { flex: 1 1 0; min-width: 0; background: var(--invoice-blue-soft); padding: 11px 16px; }
.inv-seg + .inv-seg { border-inline-start: 1px solid #c9def0; }
.inv-seg-label { display: block; font-size: 9px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: #5b84a6; }
.inv-seg-value { display: block; margin-top: 3px; font-weight: 800; font-size: 13.5px; color: var(--invoice-navy); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
html[dir='rtl'] .inv-seg-label { letter-spacing: 0.03em; }

/* ---------- Details grid ---------- */
.inv-section { margin-top: 24px; }
.inv-section-title { font-size: 11px; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: #6f90ae; }
.inv-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 28px; margin-top: 12px; }
.inv-detail-item { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 12px; padding: 2px 0; break-inside: avoid; page-break-inside: avoid; }
.inv-detail-item .inv-k { color: #6b829a; flex-shrink: 0; }
.inv-detail-item .inv-v { font-weight: 700; color: var(--invoice-navy); text-align: end; word-break: break-word; unicode-bidi: isolate; }

/* ---------- Services / line-items table ---------- */
.inv-table-wrap { margin-top: 12px; border: 1px solid #dbe9f6; border-radius: 12px; overflow: hidden; }
.inv-table { width: 100%; border-collapse: collapse; }
.inv-table tbody tr { break-inside: avoid; page-break-inside: avoid; }
.inv-table thead th { background: #eef5fc; color: #3f6386; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; text-align: start; padding: 11px 15px; border-bottom: 2px solid #d4e5f4; }
.inv-table thead th:last-child { text-align: end; }
.inv-table tbody td { padding: 12px 15px; border-bottom: 1px solid #eef4fa; color: var(--invoice-ink); font-size: 12.5px; }
.inv-table tbody tr:nth-child(even) td { background: #fbfdff; }
.inv-table tbody tr:last-child td { border-bottom: none; }
.inv-table .inv-num { color: #7b97b3; font-weight: 800; width: 34px; }
.inv-table .inv-end { text-align: end; }
.inv-table .inv-sub { display: block; font-size: 10.5px; color: #7b8fa4; font-weight: 500; margin-top: 3px; }

/* ---------- Total summary ---------- */
.inv-summary { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; margin-top: 24px; break-inside: avoid; page-break-inside: avoid; }
.inv-payinfo { min-width: 0; display: flex; }
.inv-status-chip { display: inline-flex; align-items: center; gap: 10px; padding: 7px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 800; border: 1.5px solid; }
.inv-status-chip .inv-status-chip-label { display: block; font-size: 9px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; opacity: 0.75; }
.inv-status-chip.inv-status-paid { background: #e7f4ed; color: #2e7d59; border-color: #bfe0cd; }
.inv-status-chip.inv-status-partial { background: #fbf2de; color: #9c7320; border-color: #ecd7a5; }
.inv-status-chip.inv-status-unpaid { background: #fbe9ec; color: #b04a57; border-color: #efc2c8; }
.inv-paybox { width: 340px; max-width: 100%; background: var(--invoice-panel); border: 1px solid #d7e6f4; border-radius: 16px; padding: 2px 22px; }
.inv-payrow { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 11px 0; font-size: 12.5px; break-inside: avoid; page-break-inside: avoid; }
.inv-payrow + .inv-payrow { border-top: 1px solid #eef4fa; }
.inv-payrow-k { color: #6b829a; }
.inv-payrow-v { color: var(--invoice-navy); font-weight: 700; }
.inv-payrow.inv-payrow-base .inv-payrow-k, .inv-payrow.inv-payrow-base .inv-payrow-v { font-size: 10.5px; color: #8ba2b8; font-weight: 600; }
.inv-payrow.inv-payrow-tone-paid .inv-payrow-v { color: #2e7d59; }
.inv-payrow.inv-payrow-tone-unpaid .inv-payrow-v { color: #b04a57; }
.inv-payrow-hero { flex-direction: column; align-items: stretch; gap: 4px; padding: 16px 0 14px; }
.inv-payrow-hero .inv-payrow-k { font-size: 9.5px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: #5f7b99; }
.inv-payrow-hero .inv-payrow-v { font-size: 23px; font-weight: 900; color: var(--invoice-navy); }
html[dir='rtl'] .inv-payrow-hero .inv-payrow-k { letter-spacing: 0.02em; }

/* ---------- Notes & terms ---------- */
.inv-notes { margin-top: 24px; border-top: 1px dashed #c7dced; padding-top: 14px; break-inside: avoid; page-break-inside: avoid; }
.inv-notes-body { margin-top: 8px; font-size: 12px; line-height: 1.65; color: #44586e; white-space: pre-wrap; }
.inv-terms { margin-top: 24px; background: transparent; border: 1px solid #dceaf6; border-radius: 14px; padding: 14px 18px 12px; break-inside: avoid; page-break-inside: avoid; }
.inv-terms-block { font-size: 10px; line-height: 1.55; color: #44586e; white-space: pre-wrap; break-inside: avoid; page-break-inside: avoid; }
.inv-terms-block + .inv-terms-block { margin-top: 8px; padding-top: 8px; border-top: 1px dashed #dfeaf4; }
.inv-terms-block[dir='rtl'] { font-family: var(--font-arabic-ui); }

/* ---------- Thank-you caption ---------- */
.inv-thanks { margin-top: 6px; text-align: center; padding: 0 20px; }
.inv-thanks-script { font-family: var(--invoice-font-display); font-style: italic; font-weight: 700; font-size: 16px; color: var(--invoice-navy); line-height: 1.2; }
.inv-thanks-sub { font-size: 8.5px; font-weight: 800; letter-spacing: 0.28em; text-transform: uppercase; color: #7b97b3; margin-top: 3px; }
html[dir='rtl'] .inv-thanks-sub { letter-spacing: 0.03em; }

/* ---------- Company signature ---------- */
.inv-sign { display: flex; justify-content: flex-end; margin-top: 26px; break-inside: avoid; page-break-inside: avoid; background: transparent; }
.inv-sign__box { width: 310px; max-width: 100%; text-align: center; background: transparent; }
.inv-sign__img { display: block; width: 250px; max-width: 100%; height: auto; margin: 4px auto 6px; object-fit: contain; position: relative; z-index: 1; background: transparent; }
.inv-sign__line { margin-top: 0; border-top: 1.5px solid var(--invoice-navy); opacity: 0.55; }
.inv-sign__name { display: block; margin-top: 7px; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #4a6a88; }

/* ---------- Footer ---------- */
/* A repeated strip at the bottom of every printed page: position:fixed makes
   Chromium reproduce this footer flush at the bottom edge of each A4 page of
   the PDF. The page has NO bottom margin (full bleed, @page { margin: 0 }), so
   the strip is pinned to the physical bottom of every page.
   IMPORTANT (verified in headless Chromium): a position:fixed footer only
   stays clear of tall tables if it is COMPACT - that is, its internal text is
   bottom-anchored and single-line, and its fixed height is small. When the
   footer is tall its text renders high up the page and long tables slide
   underneath it. So the shell renders the full illustrated footer on screen,
   but @media print swaps it for a slim single-line strip pinned to the bottom.
   Keeping content clear of that strip on EVERY page cannot be done with a
   content bottom-padding or an @page bottom-margin - both only reserve the band
   on the final page fragment, so on intermediate (full) pages of a table the
   footer still slides over the last row. Instead the PRINT rules give every
   table cell a bottom padding of var(--inv-footer-h): the reserve then repeats
   with each row/page, so whichever row lands as the last on a page, its own
   bottom padding holds it clear of the strip. .inv-body's bottom padding keeps
   the closing non-table content clear on the final page. */
.inv-footer { position: relative; width: 100%; overflow: hidden; margin-top: 30px; background: linear-gradient(180deg, #f3f8fc 0%, #ddecf8 100%); break-inside: avoid; page-break-inside: avoid; }
.inv-footer-art { position: absolute; inset-inline: 0; bottom: 0; width: 100%; height: 92px; display: block; }
.inv-footer-inner { position: relative; max-width: 720px; margin: 0 auto; padding: 18px 32px 112px; text-align: center; }
.inv-footer-name { display: block; font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: var(--invoice-navy); }
.inv-footer-phones { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px 18px; margin-top: 10px; }
.inv-footer-loc { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px 18px; margin-top: 6px; }
.inv-footer-loc .inv-footer-contact { font-size: 11px; }
.inv-footer-contact { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; color: #41586f; }
.inv-footer-contact svg { width: 12px; height: 12px; color: #6f90ae; flex-shrink: 0; }
.inv-footer-contact span { word-break: break-word; unicode-bidi: isolate; }
.inv-footer-note { margin-top: 8px; font-size: 10px; color: #54708e; }

@media (max-width: 640px) {
  :root { --inv-footer-h: 210px; }
  .inv-title-block { max-width: 70%; padding: 24px 16px 36px 24px; }
  .inv-doc-title { font-size: 30px; }
  .inv-body { padding: 12px 16px var(--inv-footer-h); }
  .inv-split { flex-direction: column; gap: 14px; padding: 16px; }
  .inv-meta { flex-direction: column; align-items: stretch; }
  .inv-meta-rows { grid-template-columns: 1fr; }
  .inv-dates-row { flex-direction: column; }
  .inv-highlight { flex-direction: column; }
  .inv-seg + .inv-seg { border-inline-start: none; border-top: 1px solid #c9def0; }
  .inv-detail-grid { grid-template-columns: 1fr; }
  .inv-summary { gap: 16px; }
  .inv-paybox { width: 100%; }
  .inv-footer-inner { padding: 14px 20px 112px; }
  .inv-footer-phones { justify-content: center; }
}
@media print { body { padding: 0; overflow: visible; } .inv-shell { width: 100%; max-width: none; overflow: visible; } .inv-table-wrap { overflow: visible; } .inv-table { table-layout: auto; } .inv-body { padding-bottom: var(--inv-footer-h); } /* --- The fixed footer strip below is FIXED, pinned to the bottom, stacked in three lines - agency name, phones, then address - and its height matches --inv-footer-h. .inv-body's bottom padding keeps the final page of content clear of the strip; the detail table itself keeps its natural row height so it fits its content. --- */
 .inv-footer { position: fixed; left: 0; right: 0; bottom: 0; height: var(--inv-footer-h); margin-top: 0; display: flex; align-items: stretch; justify-content: center; background: linear-gradient(180deg, #f1f7fc 0%, #eaf2fa 9%, #e2edf8 25%, #ddecf8 50%, #d6e6f4 82%, #cfe0f0 100%); }
 .inv-footer-art { display: none; }
 .inv-footer-inner { position: static; max-width: none; margin: 0; padding: 8px 24px 10px; width: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 4px; }
 .inv-footer-name { white-space: nowrap; font-size: 10.5px; }
 .inv-footer-phones { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 16px; font-size: 9.5px; }
 .inv-footer-loc { display: flex; justify-content: center; align-items: center; gap: 4px; max-width: 100%; }
 .inv-footer-loc .inv-footer-contact { font-size: 9.5px; }
 .inv-footer-contact { font-size: 9.5px; }
 .inv-footer-note { margin-top: 2px; font-size: 8.5px; }
 .inv-thanks, .inv-thanks-script, .inv-thanks-sub { display: none; } .inv-summary { break-before: page; page-break-before: always; padding-top: 28px; } /* The fixed footer is pinned flush to the physical bottom of EVERY page (no bottom margin). The per-cell print padding-bottom (var(--inv-footer-h)) reserves its band on every page fragment, and .inv-body's bottom padding clears the closing non-table content on the final page. --inv-footer-h is supplied as a literal px by FOOTER_OVERRIDE_CSS so it matches the strip height here. */ @page { size: A4; margin: 0; } .inv-section, .inv-detail-item, .inv-payrow, .inv-sign__box, .inv-meta-row, .inv-stat, .inv-ref-row, .inv-badges-row { break-inside: avoid; page-break-inside: avoid; } }
`;

/* ---------------------------------------------------------------------------
 * Illustrated sky scene: gradient sky, sun behind mountains, layered mountain
 * silhouettes, a striped hot-air balloon and a small vintage airplane. Flat
 * vector shapes so it scales/crops cleanly and stays print-safe.
 * ------------------------------------------------------------------------- */

export function SkyIllustration() {
  return (
    <svg className="inv-sky" viewBox="0 0 1000 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={INVOICE_SKY} />
          <stop offset="55%" stopColor="#d7e8f6" />
          {/* ends exactly on the page background tone so the header melts
              into the page with no visible seam */}
          <stop offset="100%" stopColor="#e7f1fa" />
        </linearGradient>
        <linearGradient id="st-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={INVOICE_MOUNTAIN_FAR} />
          <stop offset="70%" stopColor={INVOICE_MOUNTAIN_FAR} />
          <stop offset="100%" stopColor={INVOICE_MOUNTAIN_FAR} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="st-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={INVOICE_MOUNTAIN_MID} />
          <stop offset="72%" stopColor={INVOICE_MOUNTAIN_MID} />
          <stop offset="100%" stopColor={INVOICE_MOUNTAIN_MID} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="st-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={INVOICE_MOUNTAIN_NEAR} />
          <stop offset="70%" stopColor={INVOICE_MOUNTAIN_NEAR} />
          <stop offset="100%" stopColor={INVOICE_MOUNTAIN_NEAR} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="st-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff3d6" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#f7e7bb" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#f7e7bb" stopOpacity="0" />
        </radialGradient>
        <clipPath id="st-balloon">
          <path d="M0 -46 C 24 -46 32 -20 32 2 C 32 24 17 38 0 44 C -17 38 -32 24 -32 2 C -32 -20 -24 -46 0 -46 Z" />
        </clipPath>
      </defs>

      <rect width="1000" height="260" fill="url(#st-sky)" />

      {/* sun behind the mountains */}
      <circle cx="500" cy="150" r="80" fill="url(#st-glow)" />
      <circle cx="500" cy="150" r="28" fill="#f4e3b2" />

      {/* layered mountain silhouettes (each dissolves into the page bottom) */}
      <path
        d="M0 260 L0 214 L90 168 L170 220 L250 160 L340 218 L420 176 L520 162 L610 210 L700 180 L800 232 L880 200 L1000 232 L1000 260 Z"
        fill="url(#st-far)"
      />
      <path
        d="M0 260 L0 246 L120 198 L238 250 L330 210 L440 256 L530 208 L640 254 L760 222 L860 258 L950 238 L1000 252 L1000 260 Z"
        fill="url(#st-mid)"
      />
      <path
        d="M0 260 L0 258 L160 228 L320 260 L480 240 L620 260 L760 248 L880 260 L1000 254 L1000 260 Z"
        fill="url(#st-near)"
      />

      {/* striped hot-air balloon */}
      <g transform="translate(236 96)">
        <g clipPath="url(#st-balloon)">
          <rect x="-34" y="-48" width="23" height="96" fill="#e8a98d" />
          <rect x="-11" y="-48" width="23" height="96" fill="#a8cdc6" />
          <rect x="12" y="-48" width="23" height="96" fill="#edd28c" />
        </g>
        <path
          d="M0 -46 C 24 -46 32 -20 32 2 C 32 24 17 38 0 44 C -17 38 -32 24 -32 2 C -32 -20 -24 -46 0 -46 Z"
          fill="none"
          stroke="#7c9dbb"
          strokeWidth="1.6"
        />
        <path d="M-6 46 L-7 56 Q0 58 7 56 L6 46 Z" fill="#b07c52" />
        <path d="M-5 44 L-3 47 M0 44 L0 47 M5 44 L3 47" stroke="#b07c52" strokeWidth="1.2" />
      </g>

      {/* vintage propeller airplane */}
      <g transform="translate(700 48)">
        <path d="M-22 8 L-42 8" stroke="#7b97b3" strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
        <circle cx="34" cy="6" r="3.2" fill="#2b4a63" />
        <path d="M-4 6 C 6 2 20 2 30 5 L 46 10 L 46 13 L 30 14 C 18 16 6 15 -4 11 Z" fill="#2b4a63" />
        <path d="M6 5 L -4 -8 L 4 -8 L 16 4 Z" fill="#2b4a63" />
        <path d="M16 9 L 8 20 L 16 20 L 24 9 Z" fill="#2b4a63" />
        <path d="M-4 9 L -12 3 L -4 5 Z" fill="#2b4a63" />
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------------------
 * Illustrated footer scenery: a soft, shallow sky panel with layered mountain
 * silhouettes anchored to the bottom of the footer. Uses the same illustrated
 * travel palette as the header banner, muted so the footer text stays legible.
 * ------------------------------------------------------------------------- */

export function FooterIllustration() {
  return (
    <svg
      className="inv-footer-art"
      viewBox="0 0 1000 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ft-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d7e8f6" stopOpacity="0" />
          <stop offset="70%" stopColor="#d7e8f6" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#c3d8eb" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="ft-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b4cde3" stopOpacity="0" />
          <stop offset="55%" stopColor="#b4cde3" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#b4cde3" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="ft-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8caac9" stopOpacity="0" />
          <stop offset="60%" stopColor="#8caac9" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#8caac9" stopOpacity="0.5" />
        </linearGradient>
      </defs>

      {/* soft sky panel */}
      <rect width="1000" height="120" fill="url(#ft-sky)" />

      {/* layered mountain silhouettes anchored at the bottom */}
      <path
        d="M0 120 L0 88 L120 52 L230 84 L340 44 L470 80 L590 50 L720 86 L840 58 L1000 96 L1000 120 Z"
        fill="url(#ft-far)"
      />
      <path
        d="M0 120 L0 104 L160 78 L300 104 L430 72 L560 106 L700 82 L830 106 L1000 90 L1000 120 Z"
        fill="url(#ft-mid)"
      />
    </svg>
  );
}

/* ---------------------------------------------------------------------------
 * Icons (inherit currentColor) used on the company panel / chips.
 * ------------------------------------------------------------------------- */

function InvSvg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const PhoneIcon = () => (
  <InvSvg>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
  </InvSvg>
);

const EmailIcon = () => (
  <InvSvg>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </InvSvg>
);

const GlobeIcon = () => (
  <InvSvg>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </InvSvg>
);

const PinIcon = () => (
  <InvSvg>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </InvSvg>
);

const WhatsIcon = () => (
  <InvSvg>
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </InvSvg>
);

const CheckIcon = () => (
  <InvSvg>
    <path d="M20 6 9 17l-5-5" />
  </InvSvg>
);

const ArrivalIcon = () => (
  <InvSvg>
    <path d="M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4" />
    <path d="M10 17 5 12l5-5" />
    <path d="M5 12h12" />
  </InvSvg>
);

const DepartureIcon = () => (
  <InvSvg>
    <path d="M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </InvSvg>
);

export const InvoiceIcons = {
  Phone: PhoneIcon,
  Email: EmailIcon,
  Globe: GlobeIcon,
  Pin: PinIcon,
  Whats: WhatsIcon,
  Check: CheckIcon,
  Arrival: ArrivalIcon,
  Departure: DepartureIcon,
};

/* ---------------------------------------------------------------------------
 * Shared document shell: illustrated sky header (title + agency subtitle),
 * company/details split panel, quick-glance highlight bar, body slot,
 * thank-you caption and a light footer.
 * ------------------------------------------------------------------------- */

export interface InvoiceContact {
  icon: 'phone' | 'whatsapp' | 'email' | 'website' | 'pin';
  text: string;
}

export interface InvoiceShellProps {
  lang: 'ar' | 'en';
  agency: AgencyInfo;
  documentTitle: string;
  metaRows: { label: string; value: string }[];
  tagline: string;
  highlight: { label: string; value: string }[];
  thankYou: string;
  thankYouSub: string;
  contacts: InvoiceContact[];
  footnote?: string;
  /** Label above the company signature line. Defaults to a localized string. */
  signatureTitle?: string;
  /** Extra block rendered inside the right (details) column, e.g. QR + chips. */
  detailsSide?: ReactNode;
  /** Optional full replacement for the strip's details area. When provided it
   *  renders instead of the default meta-rows grid + detailsSide, letting a
   *  document supply its own grouped layout (e.g. the booking voucher). */
  stripContent?: ReactNode;
  children: ReactNode;
}

export function InvoiceShell({
  agency,
  lang,
  documentTitle,
  metaRows,
  tagline,
  highlight,
  thankYou,
  thankYouSub,
  contacts,
  footnote,
  signatureTitle,
  detailsSide,
  stripContent,
  children,
}: InvoiceShellProps) {
  // Header layout:
  //   big serif title = the document type (e.g. "Booking Voucher")
  //   subtitle       = the agency name (from agency settings)
  //   tagline        = the manually-set brand label (agency.subtitle), falling
  //                    back to the static tagline (e.g. "Travel & Excursions Co").
  const label =
    agency.subtitle?.trim() || tagline;
  const showTagline = !!label;
  return (
    <div className="inv-shell">
      <header className="inv-header">
        <SkyIllustration />
        <div className="inv-title-block">
          <h1 className="inv-doc-title">{documentTitle}</h1>
          <div className="inv-title-rule" />
          <p className="inv-subtitle">{agency.name}</p>
          {showTagline && <p className="inv-subtitle-tag">{label}</p>}
        </div>
      </header>

      <div className="inv-body">
        {/* Single landscape strip: document rows + QR */}
        <div className="inv-split">
          {contacts.length > 0 && (
            <div className="inv-company">
              {contacts.map((c, i) => (
                <span className="inv-ccontact" key={i}>
                  {c.icon === 'phone' && <PhoneIcon />}
                  {c.icon === 'whatsapp' && <WhatsIcon />}
                  {c.icon === 'email' && <EmailIcon />}
                  {c.icon === 'website' && <GlobeIcon />}
                  {c.icon === 'pin' && <PinIcon />}
                  <span>{c.text}</span>
                </span>
              ))}
            </div>
          )}

          {stripContent ? (
            stripContent
          ) : (
            <div className="inv-meta">
              <div className="inv-meta-rows">
                {metaRows.map((row, i) => (
                  <div className="inv-meta-row" key={i}>
                    <span className="inv-k">{row.label}</span>
                    <span className="inv-v">{row.value}</span>
                  </div>
                ))}
              </div>
              {detailsSide}
            </div>
          )}
        </div>

        {/* Quick-glance highlight bar */}
        <div className="inv-highlight">
          {highlight.map((seg, i) => (
            <div className="inv-seg" key={i}>
              <span className="inv-seg-label">{seg.label}</span>
              <span className="inv-seg-value">{seg.value}</span>
            </div>
          ))}
        </div>

        {children}

        {/* Company signature */}
        <div className="inv-sign">
          <div className="inv-sign__box">
            <span className="inv-label">
              {signatureTitle ?? (lang === 'ar' ? 'توقيع الشركة' : 'Company Signature')}
            </span>
            <img src={signatureImg} alt="" aria-hidden="true" className="inv-sign__img" />
            <div className="inv-sign__line" />
            <span className="inv-sign__name">{agency.name}</span>
          </div>
        </div>

      </div>

      <footer className="inv-footer">
        <FooterIllustration />
        <div className="inv-footer-inner">
          {agency.name && <div className="inv-footer-name">{agency.name}</div>}
          <div className="inv-footer-phones">
            {agency.phone && (
              <span className="inv-footer-contact">
                <PhoneIcon />
                <span>{agency.phone}</span>
              </span>
            )}
            {agency.whatsapp && (
              <span className="inv-footer-contact">
                <WhatsIcon />
                <span>{agency.whatsapp}</span>
              </span>
            )}
            {agency.email && (
              <span className="inv-footer-contact">
                <EmailIcon />
                <span>{agency.email}</span>
              </span>
            )}
          </div>
          {(agency.address || agency.website) && (
            <div className="inv-footer-loc">
              {agency.address && (
                <span className="inv-footer-contact">
                  <PinIcon />
                  <span>{agency.address}</span>
                </span>
              )}
              {agency.website && (
                <span className="inv-footer-contact">
                  <GlobeIcon />
                  <span>{agency.website}</span>
                </span>
              )}
            </div>
          )}
          {footnote && <p className="inv-footer-note">{footnote}</p>}
          <div className="inv-thanks">
            <p className="inv-thanks-script">{thankYou}</p>
            <p className="inv-thanks-sub">{thankYouSub}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Shared line-items table (with automatic row numbers).
 * ------------------------------------------------------------------------- */

export interface InvoiceTableProps {
  title?: string;
  headers: string[];
  rows: string[][];
  /** Original column indexes whose cells align to the end (money columns). */
  alignEndColumns?: number[];
}

export function InvoiceTable({ title, headers, rows, alignEndColumns }: InvoiceTableProps) {
  if (rows.length === 0) return null;
  return (
    <section className="inv-section">
      {title && <span className="inv-section-title">{title}</span>}
      <div className="inv-table-wrap">
        <table className="inv-table">
          <thead>
            <tr>
              <th>#</th>
              {headers.map((h, hi) => (
                <th key={hi} className={alignEndColumns?.includes(hi) ? 'inv-end' : ''}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                <td className="inv-num">{ri + 1}</td>
                {row.map((cell, ci) => (
                  <td key={ci} className={alignEndColumns?.includes(ci) ? 'inv-end' : ''}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Total summary: muted payment-status chip on the left, "TOTAL AMOUNT DUE"
 * box on the right (Paid / Remaining lines above a prominent total).
 * ------------------------------------------------------------------------- */

export interface InvoiceSummaryRow {
  label: string;
  value: string;
  /** base = muted small line; paid/unpaid = toned value; grand = TOTAL bar. */
  tone?: 'neutral' | 'paid' | 'unpaid' | 'grand' | 'base';
}

export interface InvoiceSummaryProps {
  totalDueTitle: string;
  status?: { label: string; text: string; tone: 'paid' | 'partial' | 'unpaid' };
  rows: InvoiceSummaryRow[];
}

export function InvoiceSummary({ totalDueTitle, status, rows }: InvoiceSummaryProps) {
  return (
    <div className="inv-summary">
      <div className="inv-payinfo">
        {status && (
          <span className={`inv-status-chip inv-status-${status.tone}`}>
            <span className="inv-status-chip-label">{status.label}</span>
            <strong>{status.text}</strong>
          </span>
        )}
      </div>
      <div className="inv-paybox" role="region" aria-label={totalDueTitle}>
        {rows.map((row, i) => (
          <div
            key={`r-${i}`}
            className={[
              'inv-payrow',
              row.tone === 'grand' ? 'inv-payrow-hero' : '',
              row.tone === 'paid' ? 'inv-payrow-tone-paid' : '',
              row.tone === 'unpaid' ? 'inv-payrow-tone-unpaid' : '',
              row.tone === 'base' ? 'inv-payrow-base' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className="inv-payrow-k">{row.label}</span>
            <span className="inv-payrow-v" dir="ltr">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Notes & Terms blocks (soft-blue label, tinted card).
 * ------------------------------------------------------------------------- */

export function InvoiceNotes({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="inv-notes">
      <span className="inv-label">{title}</span>
      <div className="inv-notes-body">{children}</div>
    </div>
  );
}

export function InvoiceTerms({
  title,
  ar,
  en,
}: {
  title: string;
  ar?: string;
  en?: string;
}) {
  if (!ar && !en) return null;
  return (
    <section className="inv-terms">
      <span className="inv-label">{title}</span>
      {ar && (
        <div className="inv-terms-block" dir="rtl" lang="ar">
          {ar}
        </div>
      )}
      {en && (
        <div className="inv-terms-block" dir="ltr" lang="en">
          {en}
        </div>
      )}
    </section>
  );
}
