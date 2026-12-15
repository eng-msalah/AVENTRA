import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconBell, IconClose } from '@/shared/components/ui';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import {
  useGetAnnouncementsQuery,
  type AnnouncementRow,
} from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';

const isActive = (row: AnnouncementRow) => {
  if (row.status !== 'published' || row.killed) return false;
  if (!row.expireAt) return true;
  const expires = Date.parse(row.expireAt);
  return !Number.isFinite(expires) || expires > Date.now();
};

const timestampOf = (row: AnnouncementRow) =>
  Date.parse(row.publishedAt ?? row.updatedAt ?? row.createdAt) || 0;

const formatDate = (row: AnnouncementRow, lang: string) => {
  const timestamp = Date.parse(row.publishedAt ?? row.createdAt);
  if (!Number.isFinite(timestamp)) return '';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', {
    dateStyle: 'medium',
  }).format(timestamp);
};

/**
 * Super Admin notification bell. Shows the active platform broadcasts that the
 * superadmin has already dispatched, with a link to the full broadcast center.
 * This is intentionally a read-only feed: the bell never implies a personal
 * unread queue until the platform has real per-user notification receipts.
 */
export default function SuperAdminNotifications() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const { data, isLoading, isError, refetch } = useGetAnnouncementsQuery(undefined, {
    skip: !open,
  });

  const close = useCallback(() => setOpen(false), []);
  const closeWithFocus = useCallback(() => {
    setOpen(false);
    bellRef.current?.focus();
  }, []);
  useClickOutside(open, wrapRef, close);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeWithFocus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeWithFocus]);

  const feed = useMemo(() => {
    return [...(data?.announcements ?? [])]
      .filter(isActive)
      .sort((a, b) => {
        const pinned = Number(b.pinned) - Number(a.pinned);
        if (pinned !== 0) return pinned;
        return timestampOf(b) - timestampOf(a);
      })
      .slice(0, 5);
  }, [data]);

  return (
    <div ref={wrapRef} className="spa-notif">
      <button
        ref={bellRef}
        type="button"
        className="spa-icon-btn spa-icon-btn--bell"
        title={t('spa.notifications')}
        aria-label={t('spa.notifications')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <IconBell className="icon--sm" />
      </button>

      {open ? (
        <div
          id={panelId}
          className="spa-notif__panel"
          role="dialog"
          aria-label={t('spa.notifications')}
        >
          <div className="spa-notif__head">
            <div className="spa-notif__identity">
              <span className="spa-notif__title">{t('spa.notifications')}</span>
              <span className="spa-notif__sub">{t('spa.notifFeed')}</span>
            </div>
            <button
              type="button"
              className="spa-notif__close"
              onClick={closeWithFocus}
              aria-label={t('common.close')}
            >
              <IconClose className="icon--sm" />
            </button>
          </div>

          {isLoading ? (
            <div className="spa-notif__status" role="status">
              {t('spa.notifLoading')}
            </div>
          ) : isError ? (
            <div className="spa-notif__status spa-notif__status--error" role="alert">
              <span>{t('spa.notifError')}</span>
              <button
                type="button"
                className="spa-notif__retry"
                onClick={() => void refetch()}
              >
                {t('sa.retry')}
              </button>
            </div>
          ) : feed.length === 0 ? (
            <div className="spa-notif__status" role="status">
              {t('spa.notifEmpty')}
            </div>
          ) : (
            <div className="spa-notif__list">
              {feed.map((row) => (
                <Link
                  key={row._id}
                  to="/superadmin/announcements"
                  className="spa-notif__item"
                  onClick={close}
                >
                  <span className="spa-notif__item-head">
                    <span className={`spa-notif__type spa-notif__type--${row.type}`}>
                      {t(`saan.typeLabel.${row.type}`)}
                    </span>
                    {row.pinned ? (
                      <span className="spa-notif__pin">{t('saan.pinned')}</span>
                    ) : null}
                  </span>
                  <span className="spa-notif__item-title">{row.title}</span>
                  <span className="spa-notif__meta">{formatDate(row, lang)}</span>
                </Link>
              ))}
            </div>
          )}

          <Link
            to="/superadmin/announcements"
            className="spa-notif__all"
            onClick={close}
          >
            <span>{t('spa.notifViewAll')}</span>
            <IconArrowRight className="icon--xs" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
