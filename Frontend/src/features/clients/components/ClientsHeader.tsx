import { useI18n } from '@/shared/hooks/useI18n';
import { Msi } from '@/shared/components/ui';

interface ClientsHeaderProps {
  onSync: () => void;
  onExport: () => void;
  onNew: () => void;
}

export function ClientsHeader({ onSync, onExport, onNew }: ClientsHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="cld-head">
      <div className="cld-head__lead">
        <h1 className="cld-head__title">{t('clients.directoryTitle')}</h1>
        <p className="cld-head__sub">{t('clients.directorySubtitle')}</p>
      </div>
      <div className="cld-head__actions">
        <button type="button" className="cld-btn-pill" onClick={onSync} title={t('sync.title')}>
          <Msi name="sync" size={18} cls="cld-btn-icon--spin" />
          {t('clients.syncCrm')}
        </button>
        <button type="button" className="cld-btn-pill" onClick={onExport}>
          <Msi name="file_download" size={18} cls="cld-btn-icon--hop" />
          {t('clients.exportCsv')}
        </button>
        <button type="button" className="cld-btn-pill cld-btn-pill--primary" onClick={onNew}>
          <Msi name="person_add" size={20} />
          {t('clients.newClient')}
        </button>
      </div>
    </header>
  );
}
