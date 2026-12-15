import type { Inquiry } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { formatDate, formatDateTime, formatNumber } from '@/shared/utils/format';
import {
  initials,
  profileChipClass,
  typeChipClass,
  type InquiryDossier,
} from '../inquiriesView';
import { Sparkline } from './Sparkline';

interface InquiriesInspectorProps {
  selected: Inquiry | null;
  dossier: InquiryDossier | null;
  activeList: Inquiry[];
  onWhatsApp: (inquiry: Inquiry) => void;
  onEdit: (inquiry: Inquiry) => void;
  onSelect: (id: string) => void;
}

export function InquiriesInspector({
  selected,
  dossier,
  activeList,
  onWhatsApp,
  onEdit,
  onSelect,
}: InquiriesInspectorProps) {
  const { t } = useI18n();

  const labelForType = (type: Inquiry['inquiryType']) => t(`inquiries.type.${type}`);
  const labelForStatus = (status: Inquiry['status']) => t(`inquiries.status.${status}`);

  return (
    <div className="iq-grid__inspector">
      <section className="iq-dossier" aria-label={t('inquiries.console.dossier')}>
        <div className="iq-panel-head">
          <span className="iq-panel-title">
            <Msi name="contact_page" size={20} />
            {t('inquiries.console.dossier')}
          </span>
          <span className="iq-panel-pill iq-panel-pill--on">
            <Msi name="bolt" size={12} />
            {t('inquiries.console.liveSync')}
          </span>
        </div>

        {!selected ? (
          <div className="iq-empty">
            <span className="iq-empty__icon">
              <Msi name="manage_search" size={24} />
            </span>
            <p className="iq-empty__sub">{t('inquiries.console.selectHint')}</p>
          </div>
        ) : (
          <>
            <div className="iq-profile">
              <span className="iq-profile__avatar">
                {initials(selected.clientName || t('inquiries.clientMissing'))}
              </span>
              <div className="iq-profile__body">
                <div className="iq-profile__name">
                  {selected.clientName || t('inquiries.clientMissing')}
                </div>
                <div className="iq-profile__sub" dir="ltr">
                  {selected.clientPhone || '—'}
                </div>
                <div className="iq-profile__badges">
                  <span className={`iq-profile__chip${profileChipClass(selected.status)}`}>
                    {labelForStatus(selected.status)}
                  </span>
                  <span className={`iq-profile__chip${typeChipClass(selected.inquiryType)}`}>
                    {labelForType(selected.inquiryType)}
                  </span>
                </div>
              </div>
            </div>

            <div className="iq-gauge">
              <div className="iq-gauge__head">
                <span>{t('inquiries.console.position')}</span>
                <strong>{labelForStatus(selected.status)}</strong>
              </div>
              <div className="iq-gauge__bar">
                <div
                  className="iq-gauge__fill"
                  style={{ width: `${dossier?.position ?? 0}%` }}
                />
              </div>
              <div className="iq-gauge__foot">
                <span className="muted">{t('inquiries.console.inFolder')}</span>
                <span dir="ltr">{formatNumber(dossier?.position ?? 0, 0)}%</span>
              </div>
            </div>

            {dossier && (
              <div className="iq-funnel">
                <span className="iq-funnel__title">
                  {t('inquiries.fields.client')} · {t('inquiries.console.conversations')}
                </span>
                <div className="iq-funnel__grid">
                  <div className="iq-funnel__cell iq-funnel__cell--p">
                    <div className="iq-funnel__num">{formatNumber(dossier.inPlay, 0)}</div>
                    <div className="iq-funnel__label">
                      {t('inquiries.console.conversations')}
                    </div>
                  </div>
                  <div className="iq-funnel__cell iq-funnel__cell--s">
                    <div className="iq-funnel__num">{formatNumber(dossier.converted, 0)}</div>
                    <div className="iq-funnel__label">
                      {t('inquiries.console.convertedCount')}
                    </div>
                  </div>
                  <div className="iq-funnel__cell iq-funnel__cell--t">
                    <div className="iq-funnel__num">{formatNumber(dossier.total, 0)}</div>
                    <div className="iq-funnel__label">{t('inquiries.console.total')}</div>
                  </div>
                </div>
                <Sparkline values={dossier.trend} />
              </div>
            )}

            <div className="iq-note">
              <span className="iq-note__who">
                {t('inquiries.console.created')} · {formatDate(selected.createdAt)}
              </span>
              {selected.notes || t('inquiries.console.noNotes')}
            </div>

            <div className="iq-sla">
              <div className="iq-sla__lead">
                <Msi name="schedule" size={16} />
                <div className="iq-sla__lead-col">
                  <span className="iq-sla__label">{t('inquiries.console.aging')}</span>
                  <span className="iq-sla__value">
                    {dossier?.aging != null
                      ? t('inquiries.console.days').replace(
                          '{days}',
                          formatNumber(dossier.aging, 0),
                        )
                      : '—'}
                  </span>
                </div>
              </div>
              <span className="iq-sla__tag">
                {dossier?.resolved
                  ? t('inquiries.console.resolved')
                  : t('inquiries.console.open')}
              </span>
            </div>

            <div className="iq-dossier__cta">
              <button
                type="button"
                className="iq-btn iq-btn--grad iq-btn--block"
                disabled={!selected.clientId}
                onClick={(e) => {
                  e.stopPropagation();
                  if (selected.clientId) {
                    window.location.href = clientProfileLink(
                      selected.clientId,
                      selected.clientName,
                    );
                  }
                }}
              >
                <Msi name="open_in_new" size={16} />
                {t('inquiries.console.dossierCta')}
              </button>
              <div className="iq-dossier__cta-row">
                <button
                  type="button"
                  className="iq-btn iq-btn--ghost"
                  onClick={() => onWhatsApp(selected)}
                >
                  <Msi name="chat" size={16} />
                  {t('whatsapp.send')}
                </button>
                <button
                  type="button"
                  className="iq-btn iq-btn--soft"
                  onClick={() => onEdit(selected)}
                >
                  <Msi name="edit" size={16} />
                  {t('common.edit')}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <section className="iq-feed" aria-label={t('inquiries.console.telemetry')}>
        <div className="iq-feed__head">
          <span className="iq-feed__title">
            <Msi name="sensors" size={18} />
            {t('inquiries.console.telemetry')}
          </span>
          <span className="iq-live-dot" />
        </div>
        <div className="iq-feed__list">
          {activeList.length === 0 ? (
            <div className="iq-feed__row">
              <div className="iq-feed__main">
                <div className="iq-feed__line">{t('inquiries.console.noInquiries')}</div>
              </div>
            </div>
          ) : (
            [...activeList]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 6)
              .map((q) => (
                <button
                  key={q._id}
                  type="button"
                  className="iq-feed__row"
                  onClick={() => onSelect(q._id)}
                >
                  <div className="iq-feed__main">
                    <div className="iq-feed__line">
                      {q.clientName || t('inquiries.clientMissing')} ·{' '}
                      {labelForStatus(q.status)}
                    </div>
                    <div className="iq-feed__sub">
                      {labelForType(q.inquiryType)}
                      {q.assignedTo ? ` · ${q.assignedTo}` : ''}
                    </div>
                  </div>
                  <span className="iq-feed__time" dir="ltr">
                    {formatDateTime(q.createdAt)}
                  </span>
                </button>
              ))
          )}
        </div>
      </section>
    </div>
  );
}
