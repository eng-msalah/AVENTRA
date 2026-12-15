import { Link } from 'react-router-dom';
import type { Car, Currency, CurrencyCode, Transfer } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { formatDate, formatMoney } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui';
import {
  STATUS_LABEL_KEY,
  TONES,
  carOf,
  hashString,
  resolveDriver,
  statusOf,
  type Tone,
} from '../transfersView';
import { MoreMenu } from './MoreMenu';

export function ManifestCard({
  transfer: tr,
  cars,
  base,
  rates,
  currencies,
  index,
  onEdit,
  onDelete,
  onToggleArchive,
  onInvoice,
  onWhatsApp,
}: {
  transfer: Transfer;
  cars: Car[];
  base: CurrencyCode;
  rates: Record<string, number>;
  currencies: Currency[];
  index: number;
  onEdit: (transfer: Transfer) => void;
  onDelete: (transfer: Transfer) => void;
  onToggleArchive: (transfer: Transfer) => void;
  onInvoice: (transfer: Transfer) => void;
  onWhatsApp: (transfer: Transfer) => void;
}) {
  const { t } = useI18n();
  const { canModify } = useRecordPermissions();
  const mayModify = canModify(tr.bookedById);

  const totals = transferTotals(tr, base, rates);
  const car = carOf(tr, cars);
  const carType = car?.carType ?? tr.carType;
  const plate = car?.plateNumber;
  const driver = resolveDriver(tr, cars);
  const status = statusOf(totals);
  const archived = !!tr.archived;
  const complimentary = tr.origin === 'complimentary_pickup';
  const tone: Tone = TONES[hashString(tr._id) % TONES.length];
  const time = tr.timeTo ? `${tr.timeFrom} – ${tr.timeTo}` : tr.timeFrom || '—';
  const priceAmount = complimentary ? (tr.internalRevenue ?? 0) : tr.price;
  const progress =
    !complimentary && tr.price > 0.001
      ? Math.min(100, Math.max(0, ((tr.paidAmount ?? 0) / tr.price) * 100))
      : 100;

  const open = () => onEdit(tr);

  return (
    <article
      className={`trf-mf${archived ? ' trf-mf--archived' : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      onClick={open}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
    >
      <div className="trf-mf__head">
        <div className="trf-mf__id">
          <div className={`trf-mf__avatar trf-mf__avatar--${tone}`}>
            <Msi name={car ? 'directions_car' : 'route'} size={26} />
            <span className={`trf-mf__avatar-dot${archived ? ' trf-mf__avatar-dot--idle' : ''}`} />
          </div>
          <div className="trf-mf__body">
            <div className="trf-mf__titlerow">
              <span className="trf-mf__title">{carType || '—'}</span>
              {plate && (
                <span className="trf-tag" dir="ltr">
                  {plate}
                </span>
              )}
              <span className={`trf-tag ${tr.serviceType === 'VIP' ? 'trf-tag--vip' : 'trf-tag--reg'}`}>
                {t(tr.serviceType === 'VIP' ? 'transfer.serviceTypeVip' : 'transfer.serviceTypeRegular')}
              </span>
              {complimentary && <span className="trf-tag trf-tag--free">{t('transfer.free')}</span>}
            </div>
            <span className="trf-mf__sub">
              <strong dir="ltr">#{tr.transferNumber ?? '—'}</strong>
              {' · '}
              <Link
                to={clientProfileLink(tr.clientId, tr.clientName)}
                onClick={(e) => e.stopPropagation()}
              >
                {tr.clientName}
              </Link>
              {tr.clientPhone ? ` · ${tr.clientPhone}` : ''}
            </span>
          </div>
        </div>
        <div className={`trf-mf__status trf-mf__status--${archived ? 'archived' : status}`}>
          <span className="trf-mf__status-dot" />
          {t(archived ? 'transfer.archived' : STATUS_LABEL_KEY[status])}
        </div>
      </div>

      <div className="trf-mf__inset">
        <div className="trf-mf__cell">
          <span className="trf-label trf-mf__celllabel">{t('transfers.ops.assignment')}</span>
          <div className="trf-mf__cellmain">
            <Msi name="transfer_within_a_station" size={16} cls="trf-mf__cellicon--s" />
            <span className="trf-mf__cellvalue">{tr.serviceDescription || '—'}</span>
          </div>
          <span className="trf-mf__route">
            <span className="trf-mf__cellsub" dir="auto">
              {tr.from || '—'}
            </span>
            <Msi name="arrow_forward" size={14} cls="trf-mf__route-arrow" />
            <span className="trf-mf__cellsub" dir="auto">
              {tr.to || '—'}
            </span>
          </span>
        </div>

        <div className="trf-mf__cell">
          <span className="trf-label trf-mf__celllabel">{t('transfers.ops.chauffeur')}</span>
          <div className="trf-mf__cellmain">
            <Msi name="person_pin" size={16} cls="trf-mf__cellicon--p" />
            <span className="trf-mf__cellvalue">{driver || t('transfers.ops.unassigned')}</span>
          </div>
          <span className="trf-mf__cellsub" dir="ltr">
            {tr.driverPhone || car?.driverPhone || formatDate(tr.date)}
          </span>
        </div>

        <div className="trf-mf__cell">
          <div className="trf-mf__metaline">
            <span>{complimentary ? t('transfer.internalValue') : t('transfer.price')}</span>
            <strong dir="ltr">{formatMoney(priceAmount, tr.currency, currencies)}</strong>
          </div>
          <div className="trf-mf__bar">
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="trf-mf__metaline" style={{ marginTop: '0.25rem', marginBottom: 0 }}>
            <span dir="ltr">{formatDate(tr.date)}</span>
            <span dir="ltr">{time}</span>
          </div>
        </div>
      </div>

      <div className="trf-mf__actions">
        <div className="trf-mf__meta">
          {totals.remaining > 0.001 && (
            <span className="info">
              {t('transfer.remaining')}: {formatMoney(totals.remaining, tr.currency, currencies)}
            </span>
          )}
          {tr.linkedBookingId && <span className="ok">{t('transfer.linkedToBooking')}</span>}
          {tr.convertedInquiryId && <span className="ok">{t('inquiries.convertedFrom')}</span>}
        </div>
        <div className="trf-mf__btns" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="trf-iconbtn trf-iconbtn--wa"
            onClick={() => onWhatsApp(tr)}
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${tr.clientName}`}
          >
            <Msi name="chat" size={15} />
            {t('whatsapp.send')}
          </button>
          <button
            type="button"
            className="trf-iconbtn trf-iconbtn--inv"
            onClick={() => onInvoice(tr)}
            title={t('invoice.generate')}
            aria-label={`${t('invoice.generate')} ${tr.clientName}`}
          >
            <Msi name="receipt_long" size={15} />
            {t('invoice.generate')}
          </button>
          {mayModify && (
            <button
              type="button"
              className="trf-iconbtn trf-iconbtn--go"
              onClick={() => onEdit(tr)}
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${tr.clientName}`}
            >
              <Msi name="tune" size={15} />
              {t('common.edit')}
            </button>
          )}
          {mayModify && (
            <MoreMenu
              archived={archived}
              onArchive={() => onToggleArchive(tr)}
              onDelete={() => onDelete(tr)}
              t={t}
            />
          )}
        </div>
      </div>
    </article>
  );
}
