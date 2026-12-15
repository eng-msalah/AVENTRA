import { useMemo, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Currency, CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { buildWhatsAppLink, normalizePhoneForWhatsApp } from '@/shared/utils/messaging/whatsapp';
import { IconArchive, IconTrash, IconUndo, IconWhatsApp, Msi } from '@/shared/components/ui';
import { AVATAR_TONES, BAR_KINDS, clientMetrics } from '../clientsView';

export function ClientCard({
  client,
  index,
  base,
  rates,
  currencies,
  archived,
  createdById,
  onToggleArchive,
  onDelete,
}: {
  client: ClientProfile;
  index: number;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  archived: boolean;
  createdById?: string | null;
  onToggleArchive: (c: ClientProfile) => void;
  onDelete: (c: ClientProfile) => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const m = useMemo(() => clientMetrics(client, base, rates), [client, base, rates]);
  const healthy = m.remaining <= 0.001;
  // Ownership gate (UX only — the backend enforces the same rule with 403s).
  const { canModify } = useRecordPermissions();
  const mayModify = client.clientId ? canModify(createdById) : false;

  const waPhone = normalizePhoneForWhatsApp(client.phone, client.defaultCountryCode);
  const waLink = waPhone ? buildWhatsAppLink(waPhone, '') : null;

  const profilePath = clientProfileLink(client.clientId, client.name);
  const openCard = () => navigate(profilePath);
  const handleCardKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openCard();
    }
  };

  const initials =
    client.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—';

  const domKind = BAR_KINDS.find((k) => client[k.arrKey].length > 0);

  const recId = client.clientId ?? client.key;

  return (
    <article
      className="cld-card"
      role="link"
      tabIndex={0}
      aria-label={`${t('clients.viewProfile')} ${client.name}`}
      onClick={openCard}
      onKeyDown={handleCardKey}
    >
      <div className="cld-card__body">
        <div className="cld-card__head">
          <div className="cld-card__who">
            <span className={`cld-card__avatar cld-card__avatar--${AVATAR_TONES[index % AVATAR_TONES.length]}`}>
              {initials}
            </span>
            <span className="cld-card__names">
              <span className="cld-card__name">{client.name}</span>
              <span className="cld-card__co">{client.nationality || '—'}</span>
            </span>
          </div>
          <div className="cld-card__side">
            {archived ? (
              <span className="cld-status cld-status--muted">
                <span className="cld-status__dot" />
                {t('client.archived')}
              </span>
            ) : (
              <span className={`cld-status ${healthy ? 'cld-status--ok' : 'cld-status--warn'}`}>
                <span className="cld-status__dot" />
                {healthy ? t('clientProfile.paymentHealthy') : t('clients.dueAmount').replace('{amount}', formatMoney(m.remaining, base, currencies))}
              </span>
            )}
            <div
              className="cld-card__actions"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cld-card__action cld-card__action--wa"
                  title={t('clients.sendWhatsApp')}
                  aria-label={`${t('clients.sendWhatsApp')} ${client.name}`}
                >
                  <IconWhatsApp className="icon--sm" />
                </a>
              )}
              {mayModify && (
                <button
                  type="button"
                  onClick={() => onToggleArchive(client)}
                  className={`cld-card__action ${archived ? 'cld-card__action--restore' : 'cld-card__action--archive'}`}
                  title={t(archived ? 'client.restore' : 'client.archive')}
                  aria-label={t(archived ? 'client.restore' : 'client.archive')}
                >
                  {archived ? <IconUndo className="icon--sm" /> : <IconArchive className="icon--sm" />}
                </button>
              )}
              {mayModify && (
                <button
                  type="button"
                  onClick={() => onDelete(client)}
                  className="cld-card__action cld-card__action--delete"
                  title={t('common.delete')}
                  aria-label={`${t('common.delete')} ${client.name}`}
                >
                  <IconTrash className="icon--sm" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="cld-card__badges">
          {domKind ? (
            <span className="cld-badge cld-badge--tone">{t(domKind.labelKey)}</span>
          ) : (
            <span className="cld-badge cld-badge--tone">{t('clients.stats.noData')}</span>
          )}
          {client.nationality && <span className="cld-badge cld-badge--dim">{client.nationality}</span>}
        </div>

        <div className="cld-tele">
          <div className="cld-tele__row">
            <span className="cld-tele__label">{t('clients.directComms')}</span>
            {client.phone ? (
              waLink ? (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cld-tele__value"
                  onClick={(e) => e.stopPropagation()}
                >
                  {client.phone}
                </a>
              ) : (
                <span className="cld-tele__value">{client.phone}</span>
              )
            ) : (
              <span className="cld-tele__value">—</span>
            )}
          </div>
          <div className="cld-tele__row cld-tele__row--hash">
            <span className="cld-tele__label">{t('clients.recordHash')}</span>
            <span className="cld-tele__hash" title={recId}>
              {recId.length > 22 ? `${recId.slice(0, 11)}…${recId.slice(-6)}` : recId}
            </span>
          </div>
        </div>
      </div>

      <div className="cld-card__stripwrap">
        <div className="cld-strip">
          <div className="cld-strip__cell">
            <span className="cld-strip__label">{t('clients.totalVolume')}</span>
            <span className="cld-strip__value">
              {formatNumber(m.services, 0)} {t('clients.unitServices')}
            </span>
          </div>
          <span className="cld-strip__divider" />
          <div className="cld-strip__cell cld-strip__cell--end">
            <span className="cld-strip__label">{t('clients.lifetimeValue')}</span>
            <span className="cld-strip__value cld-strip__value--accent cld-strip__value--num" dir="ltr">
              {formatMoney(m.charged, base, currencies)}
            </span>
          </div>
        </div>
        <Link to={profilePath} className="cld-card__cta" onClick={(e) => e.stopPropagation()}>
          <span>{t('clients.viewProfile')}</span>
          <Msi name="arrow_forward" size={18} cls="cld-card__cta-arrow" />
        </Link>
      </div>
    </article>
  );
}
