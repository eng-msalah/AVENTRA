import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, selectors as _selectors } from 'playwright-core';
import { env } from '../../../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ---------------------------------------------------------------------------
 * Server-side HTML -> A4 PDF conversion used by the booking voucher and all
 * invoice/statement downloads.
 *
 * The web app already renders the exact illustrated document (the React
 * voucher components + InvoiceShell styles) into a full HTML string. This
 * service hands that HTML to a headless Chromium and returns a crisp A4 PDF,
 * so the downloadable file matches the current printed design pixel-for-pixel
 * (margins, fonts, QR, footer illustration, RTL layout).
 *
 * SEC-003: the client-supplied HTML is treated as untrusted. The renderer runs
 * with a locked-down context that (a) disables page JavaScript so no
 * script-driven egress (fetch/XHR/WebSocket/sendBeacon) can run, (b) fails
 * closed on every subresource request except inline data:/about: URLs and the
 * two fixed Google Fonts hosts, (c) rejects oversized payloads before a browser
 * is ever launched, and (d) bounds each render with a timeout and a process-wide
 * concurrency limit. See isAllowedRequestUrl() and htmlToPdfBuffer().
 *
 * We use the Playwright Chromium that is already installed on this machine
 * (ms-playwright) via an explicit executablePath, so no extra browser bundle
 * is downloaded at deploy time.
 * ------------------------------------------------------------------------- */

const DEFAULT_CHROMIUM_PATHS = [
  // Playwright-managed browsers (ms-playwright cache).
  path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright'),
  env.pdf.playwrightBrowsersPath(),
  '/ms-playwright',
].filter(Boolean);

function findChromeExecutable() {
  const candidates = [
    env.pdf.chromePath(),
    // Look inside the ms-playwright cache for a chromium build.
    ...(DEFAULT_CHROMIUM_PATHS.length
      ? DEFAULT_CHROMIUM_PATHS.flatMap((root) => {
          if (!root || !fs.existsSync(root)) return [];
          const out = [];
          try {
            for (const entry of fs.readdirSync(root)) {
              if (!/^chromium/i.test(entry)) continue;
              for (const win of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
                const p = path.join(root, entry, win);
                if (fs.existsSync(p)) out.push(p);
              }
            }
          } catch {
            /* ignore */
          }
          return out;
        })
      : []),
    // Common system installs.
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];

  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

/* ---------------------------------------------------------------------------
 * SEC-003 lockdown limits (overridable via env; tests may override per call).
 * ------------------------------------------------------------------------- */

function toPositiveInt(raw, fallback) {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// Hard cap on the client-supplied HTML (bytes, UTF-8). The Express JSON body
// limit still applies on top of this; this is the tighter renderer-specific cap.
const MAX_HTML_BYTES = env.pdf.htmlMaxBytes();
// Upper bound for a single render (launch + navigation + font settle + PDF).
const RENDER_TIMEOUT_MS = env.pdf.renderTimeoutMs();
// Concurrent Chromium renders per process; further requests queue, up to the
// queue cap, after which they are rejected (fail fast instead of piling up).
const MAX_CONCURRENT_RENDERS = env.pdf.maxConcurrentRenders();
const MAX_QUEUED_RENDERS = env.pdf.maxQueuedRenders();

// The only hosts the rendered document may fetch over the network. The voucher
// HTML references Google Fonts, so those two fixed, public hosts stay allowed
// to keep the printed PDFs pixel-identical; every other host — including any
// internal address an attacker might target (169.254.169.254, 127.0.0.1, ...)
// — is aborted. See SEC-003.
const ALLOWED_REQUEST_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

/** Error carrying an HTTP status so routes can respond precisely. */
export class PdfRenderError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'PdfRenderError';
    this.status = status;
  }
}

/**
 * Decide whether the renderer may load a subresource URL. Fails closed: only
 * inline data:/about:/blob: URLs and the fixed Google Fonts hosts are allowed;
 * http(s) to any other host, file:, ftp:, ws(s):, protocol-relative and bare
 * absolute paths are all rejected.
 *
 * Exported for unit testing.
 */
export function isAllowedRequestUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl));
  } catch {
    return false;
  }
  if (url.protocol === 'data:' || url.protocol === 'about:' || url.protocol === 'blob:') {
    return true;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (!ALLOWED_REQUEST_HOSTS.has(url.hostname.toLowerCase())) return false;
  const defaultPort = url.protocol === 'https:' ? '443' : '80';
  return url.port === '' || url.port === defaultPort;
}

function isTimeoutError(err) {
  return (
    err?.name === 'TimeoutError' ||
    /Timeout \d+ms exceeded/i.test(err?.message || '')
  );
}

/* ---------------------------------------------------------------------------
 * Bounded concurrency: at most MAX_CONCURRENT_RENDERS Chromium instances run at
 * once; extra callers wait in a queue. releaseRenderSlot() hands the slot
 * straight to the next waiter so the active count stays constant.
 * ------------------------------------------------------------------------- */

let activeRenders = 0;
const renderQueue = [];

function acquireRenderSlot() {
  if (activeRenders < MAX_CONCURRENT_RENDERS) {
    activeRenders += 1;
    return Promise.resolve();
  }
  if (renderQueue.length >= MAX_QUEUED_RENDERS) {
    return Promise.reject(
      new PdfRenderError('PDF renderer is busy, please retry shortly', 503),
    );
  }
  return new Promise((resolve) => renderQueue.push(resolve));
}

function releaseRenderSlot() {
  const next = renderQueue.shift();
  if (next) {
    next();
    return;
  }
  activeRenders = Math.max(0, activeRenders - 1);
}

/**
 * Render a full HTML document into A4 PDF bytes.
 *
 * @param {string} html  Untrusted, fully-built HTML document.
 * @param {object} [options]
 * @param {number} [options.maxBytes]    Override the HTML size cap (bytes).
 * @param {number} [options.timeoutMs]   Override the render timeout (ms).
 * @param {(url: string, allowed: boolean, failed: boolean) => void} [options.onRequest]
 *        Test-only observer invoked for every subresource the document requests.
 * @returns {Promise<Buffer>}
 */
export async function htmlToPdfBuffer(html, options = {}) {
  if (!html || typeof html !== 'string') {
    throw new PdfRenderError('html body is required', 400);
  }

  const maxBytes = toPositiveInt(options.maxBytes, MAX_HTML_BYTES);
  const byteLength = Buffer.byteLength(html, 'utf8');
  if (byteLength > maxBytes) {
    throw new PdfRenderError(
      `HTML payload too large (${byteLength} bytes, limit ${maxBytes})`,
      413,
    );
  }

  const timeoutMs = toPositiveInt(options.timeoutMs, RENDER_TIMEOUT_MS);
  const onRequest = typeof options.onRequest === 'function' ? options.onRequest : null;

  const executablePath = findChromeExecutable();
  if (!executablePath) {
    throw new PdfRenderError(
      'No Chromium/Chrome/Edge executable found. Set CHROME_PATH or install Playwright browsers.',
    );
  }

  await acquireRenderSlot();
  let browser = null;
  try {
    browser = await chromium.launch({
      executablePath,
      headless: true,
      timeout: timeoutMs,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // JavaScript is disabled: the voucher/invoice markup is static
    // server-rendered HTML with no scripts (the on-screen toolbar is only used
    // by the browser print-window path). Disabling JS removes every
    // script-driven egress path — fetch/XHR/WebSocket/sendBeacon/setInterval —
    // that request routing cannot reliably intercept.
    const page = await browser.newPage({ javaScriptEnabled: false });
    page.setDefaultTimeout(timeoutMs);
    page.setDefaultNavigationTimeout(timeoutMs);

    // Test-only observer: reports every requested URL with the policy decision
    // and whether the request failed. Playwright routes only http(s), so file:
    // and other schemes surface here (as failed) rather than in route().
    if (onRequest) {
      const report = (url, failed) => {
        try {
          onRequest(url, isAllowedRequestUrl(url), failed);
        } catch {
          /* the observer must never break the render */
        }
      };
      page.on('request', (req) => report(req.url(), false));
      page.on('requestfailed', (req) => report(req.url(), true));
    }

    // Fail-closed policy for everything the document tries to load: images,
    // stylesheets, fonts, iframes, CSS url()/@import, prefetch, media, ...
    await page.route('**/*', (route) =>
      isAllowedRequestUrl(route.request().url()) ? route.continue() : route.abort(),
    );

    await page.setContent(html, { waitUntil: 'networkidle', timeout: timeoutMs });

    // Wait a touch for webfonts (Google Fonts) to settle before rasterizing.
    // With JS disabled this evaluate throws; the `networkidle` wait above
    // already guarantees the font files finished downloading, so we ignore it.
    try {
      await page.evaluate(() => document.fonts?.ready);
    } catch {
      /* JS disabled or Font Loading API unavailable — ignore */
    }

    // Full-bleed A4: no paper margin. The illustrated header sits flush at the
    // top of page 1 and the document background fills every page. The slim
    // footer is pinned flush to the physical bottom of every page via CSS
    // `position: fixed; bottom: 0` with `@page { margin: 0 }`, and the per-cell
    // print bottom padding (--inv-footer-h) reserves that band on EVERY page
    // fragment so content breaks cleanly instead of rendering under the footer.
    // preferCSSPageSize makes Chromium honor the CSS @page rules even though the
    // margin option below is 0.
    const buffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
      timeout: timeoutMs,
    });

    return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  } catch (err) {
    if (err instanceof PdfRenderError) throw err;
    if (isTimeoutError(err)) {
      throw new PdfRenderError(`HTML rendering timed out after ${timeoutMs}ms`, 504);
    }
    throw err;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    releaseRenderSlot();
  }
}

export default { htmlToPdfBuffer };
