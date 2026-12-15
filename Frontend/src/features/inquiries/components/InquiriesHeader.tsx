import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface InquiriesHeaderProps {
  canExport: boolean;
  exporting: boolean;
  onExport: () => void;
  onAdd: () => void;
}

export function InquiriesHeader({
  canExport,
  exporting,
  onExport,
  onAdd,
}: InquiriesHeaderProps) {
  const { t } = useI18n();

  return (
    <section className="iq-top">
      <div className="iq-top__text">
        <div className="iq-top__crumbs">
          <span className="iq-top__crumb">{t('inquiries.console.crumbRoot')}</span>
          <span className="iq-top__crumb-sep">/</span>
          <span className="iq-top__crumb">{t('nav.clients')}</span>
          <span className="iq-top__crumb-sep">/</span>
          <span className="iq-top__crumb iq-top__crumb--hi">
            {t('inquiries.console.crumbLeaf')}
          </span>
        </div>
        <h1 className="iq-top__title">{t('inquiries.console.title')}</h1>
        <p className="iq-top__sub">{t('inquiries.console.subtitle')}</p>
      </div>
      <div className="iq-top__actions">
        <button
          type="button"
          className="iq-btn iq-btn--ghost"
          onClick={onExport}
          disabled={exporting || !canExport}
        >
          <Msi name="download_for_offline" size={18} />
          {t('inquiries.console.export')}
        </button>
        <button type="button" className="iq-btn iq-btn--grad" onClick={onAdd}>
          <Msi name="add_circle" size={18} />
          {t('inquiries.console.linkCta')}
        </button>
      </div>
    </section>
  );
}
