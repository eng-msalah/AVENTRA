import { Link } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import '@/shared/components/layout/appFooter.css';

export function AppFooter() {
  const { t } = useI18n();
  const agency = useAppSelector((state) => state.settings.agency);
  const agencyName = agency.name?.trim() || 'Silver Tours';

  return (
    <footer className="app-footer">
      <span className="app-footer__copyright">
        © {new Date().getFullYear()} {agencyName}. {t('auth.login.allRightsReserved')}
      </span>
      <div className="app-footer__links">
        <Link to="/terms">{t('terms.doc.title')}</Link>
        <Link to="/login">{t('chrome.adminPortal')}</Link>
        <span className="app-footer__live">
          <span className="app-footer__dot" aria-hidden />
          {t('chrome.liveSystem')}
        </span>
      </div>
    </footer>
  );
}
