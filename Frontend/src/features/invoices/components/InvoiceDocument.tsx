import type { AgencyInfo } from '@/shared/types';
import {
  InvoiceShell,
  InvoiceTable,
  InvoiceSummary,
  InvoiceNotes,
  InvoiceTerms,
  type InvoiceContact,
} from '@/features/invoices/components/InvoiceShell';
import '@/features/invoices/components/invoice.css';

export interface InvoiceTableSection {
  title: string;
  headers: string[];
  rows: string[][];
  /** Column indexes whose values should be aligned to the end (money columns). */
  alignEndColumns?: number[];
}

/** Single summarizing line-items table (description / details / amount). */
export interface InvoiceServices {
  title: string;
  headers: string[];
  rows: string[][];
  alignEndColumns?: number[];
}

export interface InvoiceTotalsRow {
  label: string;
  value: string;
  /** base = muted small line; paid/unpaid = toned value; grand = emphasized TOTAL bar. */
  tone?: 'neutral' | 'paid' | 'unpaid' | 'grand' | 'base';
}

export interface PaymentStatusInfo {
  label: string;
  text: string;
  tone: 'paid' | 'partial' | 'unpaid';
}

export interface InvoiceTerms {
  /** Arabic text (rendered RTL, first). */
  ar?: string;
  /** English text (rendered LTR, secondary). */
  en?: string;
}

export interface InvoiceDocumentProps {
  lang: 'ar' | 'en';
  agency: AgencyInfo;
  documentTitle: string;
  metaRows: { label: string; value: string }[];
  tagline: string;
  highlight: { label: string; value: string }[];
  clientName: string;
  status?: PaymentStatusInfo;
  detailsTitle: string;
  detailRows: { label: string; value: string }[];
  services?: InvoiceServices;
  sections?: InvoiceTableSection[];
  totals?: InvoiceTotalsRow[];
  totalDueTitle: string;
  notes?: string;
  notesTitle?: string;
  termsTitle?: string;
  terms?: InvoiceTerms;
  thankYou: string;
  thankYouSub: string;
  contacts: InvoiceContact[];
  footnote: string;
}

export function InvoiceDocument(props: InvoiceDocumentProps) {
  const { agency } = props;

  return (
    <InvoiceShell
      lang={props.lang}
      agency={agency}
      documentTitle={props.documentTitle}
      metaRows={props.metaRows}
      tagline={props.tagline}
      highlight={props.highlight}
      thankYou={props.thankYou}
      thankYouSub={props.thankYouSub}
      contacts={props.contacts}
      footnote={props.footnote}
    >
      {props.detailRows.length > 0 && (
        <section className="inv-section">
          <span className="inv-section-title">{props.detailsTitle}</span>
          <div className="inv-detail-grid">
            {props.detailRows.map((row, i) => (
              <div className="inv-detail-item" key={i}>
                <span className="inv-k">{row.label}</span>
                <span className="inv-v" dir="auto">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {props.services && (
        <InvoiceTable
          title={props.services.title}
          headers={props.services.headers}
          rows={props.services.rows}
          alignEndColumns={props.services.alignEndColumns}
        />
      )}

      {(props.sections ?? []).map((section, si) => (
        <InvoiceTable
          key={si}
          title={section.title}
          headers={section.headers}
          rows={section.rows}
          alignEndColumns={section.alignEndColumns}
        />
      ))}

      {props.totals && props.totals.length > 0 && (
        <InvoiceSummary
          totalDueTitle={props.totalDueTitle}
          status={props.status}
          rows={props.totals}
        />
      )}

      {props.notes && (
        <InvoiceNotes title={props.notesTitle ?? ''}>{props.notes}</InvoiceNotes>
      )}

      <InvoiceTerms title={props.termsTitle ?? ''} ar={props.terms?.ar} en={props.terms?.en} />
    </InvoiceShell>
  );
}
