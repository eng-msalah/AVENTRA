import type { AgencyInfo } from '@/shared/types';
import signatureImg from '@/shared/assets/brand/signature.png';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { resolveUploadUrl } from '@/shared/config';
import '@/features/reports/components/report.css';

/* ---------------------------------------------------------------------------
 * Report data shape returned by POST /api/reports/data
 * ------------------------------------------------------------------------- */
export interface ReportTotalsRow {
  label: string;
  value: string;
  tone?: 'base' | 'paid' | 'unpaid' | 'grand';
}

export interface ReportGroup {
  key: string;
  label: string;
  headers: string[];
  rows: string[][];
  remainingAmounts: number[];
  alignEndColumns: number[];
}

export interface ReportData {
  agency: AgencyInfo;
  lang: 'ar' | 'en';
  reportNo: string;
  reportTitle: string;
  clientName: string;
  period: string;
  periodDateRange?: string;
  baseCurrency?: string;
  periodDetails: string;
  approvedBy: string;
  groups: ReportGroup[];
  totals: ReportTotalsRow[];
  notesTitle: string;
  notes: string;
  generatedBy: string;
  footnote: string;
}

/* ---------------------------------------------------------------------------
 * ReportDocument — renders a full report page in the invoice design language.
 * Uses HTML/CSS only (no PDFKit), so Arabic shaping is handled natively by
 * the browser engine.
 * ------------------------------------------------------------------------- */
export function ReportDocument({ data }: { data: ReportData }) {
  const { lang, agency, reportNo, reportTitle, clientName, period, periodDateRange, baseCurrency, periodDetails,
    approvedBy, groups, totals, notesTitle, notes, footnote } = data;

  const [qrDataUrl, setQrDataUrl] = useState('');
  useEffect(() => {
    QRCode.toDataURL(reportNo || 'N/A', {
      color: { dark: '#1f3449', light: '#ffffff' },
      width: 200,
      margin: 1,
    }).then(setQrDataUrl).catch(() => {});
  }, [reportNo]);

  return (
    <div className="rpt-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      {/* Header */}
      <header className="rpt-header">
        <div className="rpt-header__left">
          <div className="rpt-header__brand">
            {agency.logoUrl ? (
              <img src={resolveUploadUrl(agency.logoUrl)} alt="" aria-hidden="true" className="rpt-header__logo" />
            ) : (
              <span className="rpt-header__logo rpt-header__logo--text">{(agency.logoText || agency.name || '??').slice(0, 2).toUpperCase()}</span>
            )}
            <div>
              <h1 className="rpt-header__title">{reportTitle}</h1>
              <div className="rpt-header__rule" />
              <p className="rpt-header__agency">{agency.name}</p>
              <p className="rpt-header__tagline">{lang === 'ar' ? 'السياحة والسفر' : 'Travel & Tourism'}</p>
            </div>
          </div>
        </div>
        <div className="rpt-header__qr">
          <img src={qrDataUrl} alt="QR" />
        </div>
      </header>

      {/* Info strip */}
      <div className="rpt-info">
        <div className="rpt-info__cell">
          <span className="rpt-info__label">{lang === 'ar' ? 'رقم التقرير' : 'Report #'}</span>
          <span className="rpt-info__value">{reportNo}</span>
        </div>
        <div className="rpt-info__cell">
          <span className="rpt-info__label">{lang === 'ar' ? 'لـ' : 'For'}</span>
          <span className="rpt-info__value">{clientName}</span>
        </div>
        <div className="rpt-info__cell">
          <span className="rpt-info__label">{lang === 'ar' ? 'الفترة' : 'Period'}</span>
          <span className="rpt-info__value">{period}</span>
        </div>
        {periodDateRange && periodDateRange !== period && (
          <div className="rpt-info__cell">
            <span className="rpt-info__label">{lang === 'ar' ? 'مدى التواريخ' : 'Date Range'}</span>
            <span className="rpt-info__value">{periodDateRange}</span>
          </div>
        )}
        {baseCurrency && (
          <div className="rpt-info__cell">
            <span className="rpt-info__label">{lang === 'ar' ? 'العملة' : 'Currency'}</span>
            <span className="rpt-info__value">{baseCurrency}</span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="rpt-body">
        {/* Highlight bar */}
        <div className="rpt-highlight">
          <div className="rpt-seg">
            <span className="rpt-seg__label">{lang === 'ar' ? 'السجلات' : 'Records'}</span>
            <span className="rpt-seg__value">{periodDetails}</span>
          </div>
          <div className="rpt-seg">
            <span className="rpt-seg__label">{lang === 'ar' ? 'الفترة' : 'Period'}</span>
            <span className="rpt-seg__value">{period}</span>
          </div>
        </div>

        {/* Grouped tables */}
        {groups.map((group) => {
          return (
            <div key={group.key} className="rpt-group" style={{ marginTop: 20, pageBreakInside: 'avoid' }}>
              <div className="rpt-group-header">
                <h3 className="rpt-group-header__title">{group.label}</h3>
                <span className="rpt-group-header__count">{group.rows.length}</span>
              </div>
              <div className="rpt-table-wrap">
                <table className="rpt-table">
                  <thead>
                    <tr>
                      {group.headers.map((h, hi) => (
                        <th key={hi} className={group.alignEndColumns?.includes(hi) ? 'rpt-end' : ''}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                      {group.rows.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => {
                          let cls = '';
                          if (ci === 0) {
                            cls = 'rpt-cell';
                          } else if (group.alignEndColumns?.includes(ci)) {
                            cls = 'rpt-cell rpt-end';
                          } else {
                            cls = 'rpt-cell--wrap';
                          }
                          const isRemaining = ci === group.alignEndColumns?.[group.alignEndColumns.length - 1];
                          const unpaid = isRemaining && (group.remainingAmounts?.[ri] ?? 0) > 0;
                          if (unpaid) cls += ' rpt-remaining--unpaid';
                          return (
                            <td key={ci} className={cls} dir="ltr">
                              {cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {/* Totals */}
        {totals.length > 0 && (
          <div className="rpt-summary">
            <div className="rpt-paybox">
              <p className="rpt-paybox__heading">
                {lang === 'ar' ? 'الإجمالي' : 'TOTAL SUMMARY'}
              </p>
              {totals.filter(r => r.tone !== 'grand').map((row, i) => (
                <div key={`t-${i}`} className={`rpt-payrow ${row.tone === 'base' ? 'rpt-payrow--base' : row.tone === 'paid' ? 'rpt-payrow--paid' : row.tone === 'unpaid' ? 'rpt-payrow--unpaid' : ''}`}>
                  <span className="rpt-payrow__k">{row.label}</span>
                  <span className="rpt-payrow__v" dir="ltr">{row.value}</span>
                </div>
              ))}
              {totals.filter(r => r.tone === 'grand').map((row, i) => (
                <div key={`g-${i}`} className="rpt-payrow rpt-payrow--grand">
                  <span className="rpt-payrow__k">{row.label}</span>
                  <span className="rpt-payrow__v" dir="ltr">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {notes && (
          <div className="rpt-notes">
            <span className="rpt-notes__title">{notesTitle || (lang === 'ar' ? 'ملاحظات' : 'Notes')}</span>
            <div className="rpt-notes__body">{notes}</div>
          </div>
        )}

        {/* Signature */}
        {approvedBy && (
          <div className="rpt-sign">
            <div className="rpt-sign__box">
              <span className="rpt-sign__label">
                {lang === 'ar' ? 'تمت الموافقة بواسطة' : 'Approved By'}
              </span>
              <img src={signatureImg} alt="" aria-hidden="true" className="rpt-sign__img" />
              <div className="rpt-sign__line" />
              <span className="rpt-sign__name">{approvedBy}</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="rpt-footer">
        <p className="rpt-footer__note">{footnote}</p>
        <div className="rpt-thanks">
          <p className="rpt-thanks__script">
            {lang === 'ar' ? 'شكراً لثقتكم بنا' : 'Thank you for your trust'}
          </p>
          <p className="rpt-thanks__sub">
            {`${agency.name} \u00b7 ${period}`}
          </p>
        </div>
      </footer>
    </div>
  );
}
