import QRCode from 'qrcode';
import type { AgencyInfo } from '@/shared/types';
import type { InvoiceTotalsRow, PaymentStatusInfo, InvoiceTerms, InvoiceServices } from '@/features/invoices/components/InvoiceDocument';
import {
  InvoiceShell,
  InvoiceTable,
  InvoiceSummary,
  InvoiceNotes,
  InvoiceTerms as TermsBlock,
  InvoiceIcons,
  type InvoiceContact,
} from '@/features/invoices/components/InvoiceShell';
import '@/features/invoices/components/invoice.css';

export interface BookingVoucherProps {
  lang: 'ar' | 'en';
  agency: AgencyInfo;
  documentTitle: string;
  referenceNumber: string;
  referenceLabel: string;
  tagline: string;
  highlight: { label: string; value: string }[];
  clientName: string;
  status?: PaymentStatusInfo;
  statusLabel: string;
  hotelName: string;
  hotelBookingNo?: string;
  arrivalLabel: string;
  departureLabel: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  nights: string;
  nightsLabel: string;
  guests: string;
  guestsLabel: string;
  rooms: string;
  roomsLabel: string;
  guestTitle: string;
  guestRows: { label: string; value: string }[];
  bookingRows: { label: string; value: string }[];
  notes?: string;
  notesTitle?: string;
  /** Client-safe complimentary-pickup notice (no internal cost). */
  pickupBadge?: string;
  /** Localized "Booking Confirmed" label rendered as a status chip. */
  confirmedLabel: string;
  services: InvoiceServices;
  totals: InvoiceTotalsRow[];
  totalDueTitle: string;
  termsTitle?: string;
  terms?: InvoiceTerms;
  thankYou: string;
  thankYouSub: string;
  contacts: InvoiceContact[];
  footnote: string;
}

/* ------------------------- QR helper ------------------------- */

function qrSvg(text: string, size = 84): string {
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const cells = qr.modules.size;
    const scale = size / cells;
    let rects = '';
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        if (qr.modules.get(r, c)) {
          rects += `<rect x="${(c * scale).toFixed(3)}" y="${(r * scale).toFixed(3)}" width="${scale.toFixed(3)}" height="${scale.toFixed(3)}"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  } catch {
    return '';
  }
}

/* ------------------------- Document ------------------------- */

export function BookingVoucherDocument(props: BookingVoucherProps) {
  const { agency } = props;
  const qr = qrSvg(props.referenceNumber);
  const Arrival = InvoiceIcons.Arrival;
  const Departure = InvoiceIcons.Departure;
  const Check = InvoiceIcons.Check;

  return (
    <InvoiceShell
      lang={props.lang}
      agency={agency}
      documentTitle={props.documentTitle}
      metaRows={[]}
      tagline={props.tagline}
      highlight={props.highlight}
      thankYou={props.thankYou}
      thankYouSub={props.thankYouSub}
      contacts={props.contacts}
      footnote={props.footnote}
      stripContent={
        <div className="inv-strip-groups">
          {/* Row 1 — status badges */}
          <div className="inv-badges-row">
            <span className="inv-chip-confirmed">
              <Check />
              {props.confirmedLabel}
            </span>
            {props.pickupBadge && <span className="inv-chip-free">{props.pickupBadge}</span>}
          </div>

          {/* Row 2 — stay dates as stat blocks */}
          <div className="inv-dates-row">
            <div className="inv-stat">
              <span className="inv-stat-icon">
                <Arrival />
              </span>
              <span className="inv-stat-text">
                <span className="inv-stat-label">{props.arrivalLabel}</span>
                <span className="inv-stat-date">{props.checkInDate}</span>
                <span className="inv-stat-time">{props.checkInTime}</span>
              </span>
            </div>
            <div className="inv-stat">
              <span className="inv-stat-icon">
                <Departure />
              </span>
              <span className="inv-stat-text">
                <span className="inv-stat-label">{props.departureLabel}</span>
                <span className="inv-stat-date">{props.checkOutDate}</span>
                <span className="inv-stat-time">{props.checkOutTime}</span>
              </span>
            </div>
          </div>

          {/* Row 3 — reference number + QR code */}
          <div className="inv-ref-row">
            <span className="inv-ref">
              <span className="inv-ref-label">{props.referenceLabel}</span>
              <span className="inv-ref-value">{props.referenceNumber}</span>
            </span>
            {qr && <div className="inv-qr" dangerouslySetInnerHTML={{ __html: qr }} />}
          </div>
        </div>
      }
    >
      {/* Guest / booking information */}
      <section className="inv-section">
        <span className="inv-section-title">{props.guestTitle}</span>
        <div className="inv-detail-grid">
          {props.guestRows.map((row, i) => (
            <div className="inv-detail-item" key={`g-${i}`}>
              <span className="inv-k">{row.label}</span>
              <span className="inv-v" dir="auto">
                {row.value}
              </span>
            </div>
          ))}
          {props.bookingRows.map((row, i) => (
            <div className="inv-detail-item" key={`b-${i}`}>
              <span className="inv-k">{row.label}</span>
              <span className="inv-v" dir="auto">
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {props.notes && (
          <InvoiceNotes title={props.notesTitle ?? ''}>{props.notes}</InvoiceNotes>
        )}
      </section>

      <InvoiceTable
        title={props.services.title}
        headers={props.services.headers}
        rows={props.services.rows}
        alignEndColumns={props.services.alignEndColumns}
      />

      {props.status && props.totals.length > 0 && (
        <InvoiceSummary
          totalDueTitle={props.totalDueTitle}
          status={{ label: props.statusLabel, text: props.status.text, tone: props.status.tone }}
          rows={props.totals}
        />
      )}

      <TermsBlock title={props.termsTitle ?? ''} ar={props.terms?.ar} en={props.terms?.en} />
    </InvoiceShell>
  );
}
