import type { ComponentType, SVGProps } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { PublicFooter, PublicHeader } from '@/shared/components/layout/PublicChrome';
import { IconFileText, IconLock, IconShield, IconShieldLock, IconWarning } from '@/shared/components/ui/Icons';
import { LEGAL_DOCUMENTS, type LegalDocumentId } from '../legalDocuments';
import './termsPage.css';

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

const DOCUMENT_PRESENTATION: Record<LegalDocumentId, { titleKey: string; subtitleKey: string; icon: IconType }> = {
  terms: { titleKey: 'terms.doc.title', subtitleKey: 'terms.doc.subtitle', icon: IconFileText },
  privacy: { titleKey: 'privacy.doc.title', subtitleKey: 'privacy.doc.subtitle', icon: IconLock },
  sla: { titleKey: 'sla.doc.title', subtitleKey: 'sla.doc.subtitle', icon: IconShield },
  dpa: { titleKey: 'dpa.doc.title', subtitleKey: 'dpa.doc.subtitle', icon: IconShieldLock },
};

export type LegalDocId = LegalDocumentId;

export default function LegalPage({ doc }: { doc: LegalDocId }) {
  const { t, dir } = useI18n();
  const { pathname } = useLocation();
  const metadata = LEGAL_DOCUMENTS[doc];
  const presentation = DOCUMENT_PRESENTATION[doc];
  const DocumentIcon = presentation.icon;
  const currentPath = pathname.replace(/\/$/, '') || metadata.route;

  return (
    <div className="tp" dir={dir} data-document-id={metadata.id} data-document-status={metadata.status}>
      <PublicHeader />

      <div className="tp__wrap">
        <header className="tp__hero">
          <div className="tp__hero-rail">
            <div className="tp__hero-rail-brand">
              <span className="tp__brand-mark"><DocumentIcon width="18" height="18" /></span>
              <span className="tp__type-code tp__hero-rail-label">{t('terms.doc.badge')}</span>
            </div>
            <span className="tp__pill tp__type-code" data-status={metadata.status}>
              <span className="tp__dot" />
              {t('terms.header.effective')}
            </span>
          </div>

          <div className="tp__hero-title-row">
            <div>
              <div className="tp__hero-heading">
                <span className="tp__hero-mark"><DocumentIcon width="32" height="32" /></span>
                <h1 className="tp__type-display tp__hero-title">{t(presentation.titleKey)}</h1>
              </div>
              <p className="tp__hero-subtitle">{t(presentation.subtitleKey)}</p>
            </div>
          </div>
        </header>

        <main className="tp__main" aria-labelledby="legal-status-title">
          <section className="tp__consent tp__legal-status" aria-live="polite">
            <div className="tp__consent-row">
              <div className="tp__consent-main">
                <IconWarning width="22" height="22" color="var(--tp-primary)" />
                <div className="tp__consent-copy">
                  <h2 id="legal-status-title" className="tp__type-body-md tp__consent-label">
                    {t('terms.preview.title')}
                  </h2>
                  <p className="tp__type-body-md">{t('terms.preview.message')}</p>
                </div>
              </div>
            </div>
            <div className="tp__consent-audit">
              <span>{t('terms.preview.contact')}</span>
              <span>{t('terms.preview.status')}</span>
            </div>
          </section>
        </main>
      </div>

      <PublicFooter currentPath={currentPath} />
    </div>
  );
}
