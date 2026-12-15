import { useEffect, useState } from 'react';
import { Spinner } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { subscribeDownload } from '@/shared/utils/downloadProgress';

const LABEL_KEYS: Record<string, string> = {
  voucher: 'download.voucher',
  pdf: 'download.pdf',
};

export function DownloadIndicator() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [labelKey, setLabelKey] = useState('download.pdf');

  useEffect(
    () =>
      subscribeDownload((state) => {
        setBusy(state.active > 0);
        if (state.label) setLabelKey(LABEL_KEYS[state.label] ?? 'download.pdf');
      }),
    [],
  );

  if (!busy) return null;

  return (
    <div className="dl-indicator" role="status" aria-live="polite">
      <Spinner className="icon--sm" />
      <span>{t(labelKey)}</span>
    </div>
  );
}