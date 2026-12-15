import { Link } from 'react-router-dom';
import type {
  CurrencyCode,
  Employee,
  Hotel,
  Inquiry,
  InquiryConvertKind,
} from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import {
  CAN_CONVERT,
  convertedLink,
  flagFromCode,
  initials,
  kindIcon,
  kindLabelKey,
  statusClass,
} from '../inquiriesView';
import { MoreMenu } from './MoreMenu';

interface InquiryCardProps {
  inquiry: Inquiry;
  selected: boolean;
  hotels: Hotel[];
  employees: Employee[];
  base: CurrencyCode;
  admin: boolean;
  menuOpen: boolean;
  onMenuToggle: () => void;
  onMenuClose: () => void;
  onOpen: (inquiry: Inquiry) => void;
  onWhatsApp: (inquiry: Inquiry) => void;
  onConvert: (inquiry: Inquiry, kind: InquiryConvertKind) => void;
  onToggleArchive: (inquiry: Inquiry) => void;
  onDelete: (inquiry: Inquiry) => void;
}

export function InquiryCard({
  inquiry: q,
  selected,
  hotels,
  employees,
  base,
  admin,
  menuOpen,
  onMenuToggle,
  onMenuClose,
  onOpen,
  onWhatsApp,
  onConvert,
  onToggleArchive,
  onDelete,
}: InquiryCardProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  const archived = !!q.archived;
  const hotel = q.hotelId ? hotels.find((h) => h._id === q.hotelId) : undefined;
  const hotelLabel = hotel?.hotelName ?? q.hotelName;
  const room =
    q.roomTypeId && q.roomTypeId !== 'custom'
      ? hotel?.roomTypes?.find((rt) => rt.id === q.roomTypeId)?.name
      : q.roomType;
  const assigned = q.assignedToId
    ? employees.find((e) => e._id === q.assignedToId)?.fullName ?? q.assignedTo
    : q.assignedTo;

  const labelForType = (type: Inquiry['inquiryType']) => t(`inquiries.type.${type}`);
  const labelForStatus = (status: Inquiry['status']) => t(`inquiries.status.${status}`);
  const open = () => onOpen(q);

  return (
    <article
      className={`iq-card${selected ? ' iq-card--sel' : ''}`}
      data-status={q.status}
      onClick={open}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
    >
      <div className="iq-card__head">
        <div className="iq-card__ident">
          <span
            className={`iq-card__avatar${
              q.inquiryType === 'transfer'
                ? ' iq-card__avatar--s'
                : q.inquiryType === 'excursion'
                  ? ' iq-card__avatar--t'
                  : q.inquiryType === 'flight'
                    ? ' iq-card__avatar--e'
                    : ''
            }`}
          >
            {initials(q.clientName || t('inquiries.clientMissing'))}
          </span>
          <div className="iq-card__titles">
            <div className="iq-card__title-row">
              <span className="iq-card__name">
                {q.clientId ? (
                  <Link
                    to={clientProfileLink(q.clientId, q.clientName)}
                    className="iq-card__name-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {q.clientName || t('inquiries.clientMissing')}
                  </Link>
                ) : (
                  q.clientName || t('inquiries.clientMissing')
                )}
              </span>
              {q.clientDefaultCountryCode && (
                <span className="iq-card__flag">{flagFromCode(q.clientDefaultCountryCode)}</span>
              )}
              {archived && (
                <span className="iq-card__archived-row">
                  <Msi name="archive" size={12} />
                  {t('inquiries.archived')}
                </span>
              )}
            </div>
            <div className="iq-card__subrow">
              {q.clientPhone && (
                <>
                  <strong dir="ltr">{q.clientPhone}</strong>
                  <span className="iq-card__subdot">•</span>
                </>
              )}
              {assigned && (
                <>
                  <span>{t('inquiries.assignedMeta')}</span>
                  <strong>{assigned}</strong>
                </>
              )}
              {!q.clientPhone && !assigned && <span>{t('inquiries.clientMissing')}</span>}
            </div>
          </div>
        </div>
        <div className="iq-card__badges">
          <span className={`iq-pill iq-pill--status ${statusClass(q.status)}`}>
            {labelForStatus(q.status)}
          </span>
          <span className="iq-pill iq-pill--kind">{labelForType(q.inquiryType)}</span>
          {q.desiredCheckIn && (
            <span className="iq-pill iq-pill--date" dir="ltr">
              {formatDate(q.desiredCheckIn)}
            </span>
          )}
          {q.converted && (
            <Link
              to={convertedLink(q.converted.kind, q.converted.id)}
              className="iq-pill iq-pill--link"
              title={t('inquiries.convert.alreadyConverted')}
              onClick={(e) => e.stopPropagation()}
            >
              <Msi name="link" size={12} />
              {t('inquiries.convert.alreadyConverted')}
            </Link>
          )}
        </div>
      </div>

      <div className="iq-card__excerpt">
        <div className="iq-cell">
          <div className="iq-cell__top">
            <span className="iq-cell__ref">
              {q.inquiryType === 'hotel'
                ? hotelLabel || t('inquiries.fields.hotel')
                : labelForType(q.inquiryType)}
            </span>
            <span className="iq-cell__tag">
              {q.inquiryType === 'hotel' ? room || 'RFQ' : 'SERVICE'}
            </span>
          </div>
          <div className="iq-cell__title">
            {q.inquiryType === 'hotel'
              ? room || hotelLabel || '—'
              : q.notes?.slice(0, 48) || '—'}
          </div>
          <div className="iq-cell__foot">
            <span className="iq-cell__label">{t('inquiries.fields.numberOfGuests')}</span>
            <span className="iq-cell__value">
              {q.numberOfGuests != null ? formatNumber(q.numberOfGuests, 0) : '—'}
            </span>
          </div>
        </div>

        <div className="iq-cell">
          <div className="iq-cell__top">
            <span className="iq-cell__ref">{t('inquiries.fields.desiredCheckIn')}</span>
            <span className="iq-cell__tag iq-cell__tag--t">{t('form.section.dates')}</span>
          </div>
          <div className="iq-cell__title" dir="ltr">
            {q.desiredCheckIn ? formatDate(q.desiredCheckIn) : '—'}
            {q.desiredCheckOut ? ` → ${formatDate(q.desiredCheckOut)}` : ''}
          </div>
          <div className="iq-cell__foot">
            <span className="iq-cell__label">
              {q.inquiryType === 'hotel'
                ? t('inquiries.fields.numberOfRooms')
                : t('inquiries.fields.amountPaid')}
            </span>
            <span
              className={`iq-cell__value${
                q.numberOfRooms == null && q.amountPaid == null
                  ? ' iq-cell__value--muted'
                  : ''
              }`}
            >
              {q.inquiryType === 'hotel'
                ? q.numberOfRooms != null
                  ? formatNumber(q.numberOfRooms, 0)
                  : '—'
                : q.amountPaid != null
                  ? formatMoney(q.amountPaid, base, currencies)
                  : '—'}
            </span>
          </div>
        </div>
      </div>

      {q.notes && (
        <p className="iq-card__notes">
          {q.notes.slice(0, 220)}
          {q.notes.length > 220 ? '…' : ''}
        </p>
      )}

      <div className="iq-card__foot">
        <div className="iq-card__footstats">
          <span>
            {t('inquiries.console.created')} <strong>{formatDate(q.createdAt)}</strong>
          </span>
          {q.amountPaid != null && q.inquiryType === 'hotel' && (
            <span>
              {t('inquiries.fields.amountPaid')}{' '}
              <strong className="foot-p">{formatMoney(q.amountPaid, base, currencies)}</strong>
            </span>
          )}
        </div>
        <div className="iq-card__actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="iq-act-icon iq-act-icon--wa"
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${q.clientName}`}
            onClick={() => onWhatsApp(q)}
          >
            <Msi name="chat" size={16} />
          </button>
          <button
            type="button"
            className="iq-act-icon"
            title={t('common.edit')}
            aria-label={`${t('common.edit')} ${q.clientName}`}
            onClick={() => onOpen(q)}
          >
            <Msi name="edit" size={16} />
          </button>
          <MoreMenu
            open={menuOpen}
            onToggle={onMenuToggle}
            onClose={onMenuClose}
            title={t('common.actions')}
          >
            {CAN_CONVERT.includes(q.status) && !q.converted && (
              <>
                <span className="iq-menu__sep" />
                {(['booking', 'transfer', 'excursion', 'flight'] as InquiryConvertKind[]).map(
                  (kind) => (
                    <button
                      key={kind}
                      type="button"
                      role="menuitem"
                      className="iq-menu__item"
                      onClick={() => {
                        onMenuClose();
                        onConvert(q, kind);
                      }}
                    >
                      <Msi name={kindIcon(kind)} size={16} />
                      <span>{t(kindLabelKey(kind))}</span>
                    </button>
                  ),
                )}
              </>
            )}
            {admin && (
              <>
                <span className="iq-menu__sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="iq-menu__item"
                  onClick={() => {
                    onMenuClose();
                    onToggleArchive(q);
                  }}
                >
                  <Msi name={archived ? 'restore' : 'archive'} size={16} />
                  <span>{t(archived ? 'inquiries.restore' : 'inquiries.archive')}</span>
                </button>
              </>
            )}
            {admin && (
              <button
                type="button"
                role="menuitem"
                className="iq-menu__item iq-menu__item--danger"
                onClick={() => {
                  onMenuClose();
                  onDelete(q);
                }}
              >
                <Msi name="delete" size={16} />
                <span>{t('common.delete')}</span>
              </button>
            )}
          </MoreMenu>
        </div>
      </div>
    </article>
  );
}
