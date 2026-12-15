import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import {
  resolveConflictKeepMine,
  resolveConflictReload,
} from '@/shared/store/cloudSync';
import { IconWarning } from '@/shared/components/ui';
import './sync.css';

/**
 * Shown when another device saved data more recently than this one loaded it.
 * Prevents silent overwrites: the user decides whether to reload (adopt the
 * newer server data) or keep their current changes (force-push to the cloud).
 */
export function ConflictBanner() {
  const { t } = useI18n();
  const status = useAppSelector((s) => s.sync.status);
  const conflictCount = useAppSelector((s) => s.sync.conflicts.length);
  if (status !== 'conflict') return null;

  return (
    <div className="conflict-banner">
      <div className="conflict-banner__inner">
        <div className="conflict-banner__text">
          <IconWarning className="icon--md" />
          <span>
            <strong className="conflict-banner__title">{t('sync.conflict.title')}</strong>{' '}
            <span className="conflict-banner__message">
              {conflictCount > 0
                ? t('sync.conflict.count').replace('{count}', String(conflictCount))
                : t('sync.conflict.message')}
            </span>
          </span>
        </div>
        <div className="conflict-banner__actions">
          <button
            onClick={() => resolveConflictReload()}
            className="btn btn--primary btn--sm"
          >
            {t('sync.conflict.reload')}
          </button>
          <button
            onClick={() => resolveConflictKeepMine()}
            className="btn btn--secondary btn--sm"
          >
            {t('sync.conflict.keepMine')}
          </button>
        </div>
      </div>
    </div>
  );
}
