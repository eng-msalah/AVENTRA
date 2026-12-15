import { apiFetch } from '@/shared/api/client';
import { createElement, type ComponentType } from 'react';
import { API_URL } from '@/shared/config';
import { beginDownload } from '@/shared/utils/downloadProgress';

export interface PrintWindowProps {
  lang: 'ar' | 'en';
  referenceNumber?: string;
  clientName: string;
}

export const FOOTER_OVERRIDE_CSS = `.inv-shell { --inv-footer-h: 112px; } @page { margin-bottom: 0; }`;

export const PRINT_STYLES = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: var(--font-inter); color: #33475c; background: #eef5fb; }
@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; overflow: visible; } .print-toolbar { display: none !important; } }
/* Full-bleed A4 (no paper margin): the illustrated header sits flush at the
   top of page 1 and the document background fills every page. The fixed footer
   is pinned flush to the bottom of every page (bottom: 0 with @page margin 0).
   Content is kept clear of that strip on every page by the per-cell print
   bottom padding in INVOICE_SHELL_STYLES (&invoice.css), which repeats on each
   row/page; .inv-body's bottom padding clears the closing non-table content on
   the final page. */
@page { size: A4; margin: 0; }

/* On-screen toolbar inside the invoice window: lets the user trigger the
   print / save-as-PDF dialog manually if the auto-print is suppressed. */
.print-toolbar { position: sticky; top: 0; z-index: 10; display: flex; justify-content: flex-end; gap: 10px; padding: 12px 16px; background: #1f3449; border-bottom: 1px solid #3f6386; }
.print-toolbar button { display: inline-flex; align-items: center; gap: 8px; border: 1px solid #a9cbe9; background: #eef5fb; color: #1f3449; font: 700 13px var(--font-inter); padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.print-toolbar button:hover { background: #d7e7f5; }
.print-toolbar .hint { font: 11px var(--font-inter); color: #b7cfe4; align-self: center; }
`;

function toolbarButtonLabel(lang: string): string {
  return lang === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save as PDF';
}

function toolbarHint(lang: string): string {
  return lang === 'ar' ? 'اضغط ثم اختر "حفظ كـ PDF" من النافذة' : 'then choose "Save as PDF" in the dialog';
}

/** Which invoice template to render. */
export type InvoiceKind = 'invoice' | 'booking-voucher';

/** Replace every relative/asset <img src> in the markup with an embedded
 *  base64 data URI. The markup is rasterized server-side by headless Chromium
 *  (which has no access to this app's asset server), so any <img> pointing at
 *  a Vite asset path (e.g. /assets/signature-xxx.png) would fail to load and
 *  render as a broken/oversized image. Fetching it here — in the browser, on
 *  the same origin — and inlining it makes the HTML fully self-contained. */
async function inlineLocalImages(markup: string): Promise<string> {
  const imgs = markup.match(/<img[^>]*\bsrc="([^"]+)"[^>]*>/g);
  if (!imgs) return markup;

  let out = markup;
  for (const tag of imgs) {
    const srcMatch = tag.match(/\bsrc="([^"]+)"/);
    const src = srcMatch?.[1];
    if (!src) continue;
    // Skip already-embedded or absolute remote images.
    if (/^(data:|http:|https:|blob:)/.test(src)) continue;
    try {
      const res = await fetch(src);
      if (!res.ok) continue;
      const blob = await res.blob();
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      out = out.replace(tag, tag.replace(`src="${src}"`, `src="${dataUri}"`));
    } catch {
      /* keep original src on failure */
    }
  }
  return out;
}

/* ---------------------------------------------------------------------------
 * Shared: render the voucher/invoice React component into a full HTML string.
 * Used both by the legacy print-window flow and by the server-side PDF
 * download (the markup is POSTed to the backend, which rasterizes it).
 * ------------------------------------------------------------------------- */
export async function buildInvoiceHtml(
  props: PrintWindowProps,
  options?: { kind?: InvoiceKind; extraStyles?: string; withToolbar?: boolean },
): Promise<{ html: string; title: string }> {
  const kind = options?.kind ?? 'invoice';
  const extraStyles = options?.extraStyles ?? '';
  const withToolbar = options?.withToolbar ?? true;

  const [reactDomServer, shell, doc] = await Promise.all([
    import('react-dom/server.browser'),
    import('@/features/invoices/components/InvoiceShell'),
    kind === 'booking-voucher'
      ? import('@/features/invoices/components/BookingVoucherDocument')
      : import('@/features/invoices/components/InvoiceDocument'),
  ]);

  const { renderToStaticMarkup } = reactDomServer;
  const { INVOICE_SHELL_STYLES } = shell;
  const component = (
    kind === 'booking-voucher'
      ? (doc as typeof import('@/features/invoices/components/BookingVoucherDocument')).BookingVoucherDocument
      : (doc as typeof import('@/features/invoices/components/InvoiceDocument')).InvoiceDocument
  ) as ComponentType<PrintWindowProps>;

  const safeName = `${props.clientName}`.replace(/[^\p{L}\p{N}\-_]+/gu, '-').replace(/-+/g, '-');
  const title = `Invoice-${props.referenceNumber ?? 'doc'}-${safeName}`;

  let markup = renderToStaticMarkup(createElement(component, props));
  // Inline any relative asset <img> (the signature) so it loads in the
  // server-side render, not just in this browser window.
  markup = await inlineLocalImages(markup);
  // The printed footer is a FIXED 3-line strip (agency name / phones / address;
  // see INVOICE_SHELL_STYLES @media print), so --inv-footer-h mirrors its height
  // and must match the print `.inv-footer` height exactly. --inv-footer-h is used
  // by .inv-body's bottom padding to keep the final page of content clear of the
  // strip. It must stay a plain px value matching InvoiceShell.tsx / invoice.css.
  const footerOverride = FOOTER_OVERRIDE_CSS;
  const toolbar = withToolbar
    ? `<div class="print-toolbar">
  <span class="hint">${toolbarHint(props.lang)}</span>
  <button type="button" onclick="window.focus(); window.print();">${toolbarButtonLabel(props.lang)}</button>
</div>`
    : '';

  const html = `<!doctype html>
<html lang="${props.lang}" dir="${props.lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<link rel="stylesheet" href="/fonts/fonts.css" />
<style>${PRINT_STYLES}${INVOICE_SHELL_STYLES}${extraStyles}${footerOverride}</style>
</head>
<body>
${toolbar}
${markup}
</body>
</html>`;

  return { html, title };
}

/** Sanitize a client/reference name into a safe PDF filename (keeps .pdf). */
export function invoicePdfFilename(props: PrintWindowProps, kind?: InvoiceKind): string {
  const kindTag =
    kind === 'booking-voucher'
      ? 'Booking-Voucher'
      : kind === 'invoice'
        ? 'Invoice'
        : 'Invoice';
  const client = `${props.clientName}`.replace(/[^\p{L}\p{N}\-_ ]+/gu, '-').replace(/\s+/g, '-').replace(/-+/g, '-');
  return `${kindTag}-${props.referenceNumber ?? 'doc'}-${client || 'Document'}.pdf`;
}

/**
 * Download the voucher/invoice as a real A4 PDF generated server-side.
 *
 * The React component is rendered to static markup in the browser, wrapped in
 * the shared HTML shell, then POSTed to the backend. The server rasterizes it
 * with headless Chromium and streams back a .pdf file, which we save to disk.
 */
export async function downloadInvoicePdf(
  props: PrintWindowProps,
  options?: { kind?: InvoiceKind; extraStyles?: string },
): Promise<void> {
  const kind = options?.kind ?? 'invoice';
  const extraStyles = options?.extraStyles ?? '';

  const done = beginDownload(kind === 'booking-voucher' ? 'voucher' : 'pdf');
  try {
    const { html } = await buildInvoiceHtml(props, { kind, extraStyles, withToolbar: false });
    const filename = invoicePdfFilename(props, kind);

    const res = await apiFetch(`${API_URL}/reports/voucher/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
      body: JSON.stringify({ html, filename }),
    });

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const json = await res.json();
        if (json?.error) msg = json.error;
      } catch {
        /* ignore */
      }
      throw new Error(msg);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } finally {
    done();
  }
}
