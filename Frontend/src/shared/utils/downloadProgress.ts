export type DownloadLabel = 'voucher' | 'pdf';

export interface DownloadState {
  active: number;
  label: DownloadLabel | null;
}

type Listener = (state: DownloadState) => void;

let active = 0;
let label: DownloadLabel | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  const state: DownloadState = { active, label };
  for (const l of listeners) l(state);
}

/** Mark a PDF/voucher download as in progress. Returns a release function. */
export function beginDownload(labelKey: DownloadLabel): () => void {
  active += 1;
  label = labelKey;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    active = Math.max(0, active - 1);
    if (active === 0) label = null;
    emit();
  };
}

export function subscribeDownload(listener: Listener): () => void {
  listeners.add(listener);
  listener({ active, label });
  return () => listeners.delete(listener);
}