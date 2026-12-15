import { useMemo, useState, type ReactNode } from 'react';
import type { EmailTemplate, TemplateKind } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteEmailTemplate,
  archiveEmailTemplate,
  restoreEmailTemplate,
} from '@/features/emailTemplates/emailTemplatesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate } from '@/shared/utils/format';
import { EmailTemplateForm } from '@/features/emailTemplates/components/EmailTemplateForm';
import { ConfirmDialog, Msi } from '@/shared/components/ui';
import './emailTemplatesPage.css';

// Email templates only ship the booking/transfer/excursion/flight kinds
// (never 'reminder'), so the label map is partial over TemplateKind.
const KIND_LABELS: Partial<Record<TemplateKind, string>> = {
  booking: 'whatsapp.kindBooking',
  transfer: 'whatsapp.kindTransfer',
  excursion: 'whatsapp.kindExcursion',
  flight: 'whatsapp.kindFlight',
  both: 'whatsapp.kindBoth',
};

const FILTERS: (TemplateKind | 'all')[] = ['all', 'booking', 'transfer', 'excursion', 'flight', 'both'];

/** Highlights {token} fragments inside a template string as inline badges. */
function renderTokens(text: string): ReactNode[] {
  return text.split(/(\{[^}]+\})/g).map((part, i) =>
    /^\{[^}]+\}$/.test(part) ? (
      <span key={i} className="etp-token-badge">{part}</span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

export default function EmailTemplatesPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const templates = useAppSelector((s) => s.emailTemplates.emailTemplates) ?? [];

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<TemplateKind | 'all'>('all');
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [deleting, setDeleting] = useState<EmailTemplate | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (kindFilter !== 'all' && tpl.kind !== kindFilter) return false;
      if (!q) return true;
      return [tpl.name, tpl.subject, tpl.body, tpl.subjectAr ?? '', tpl.bodyAr ?? ''].some((v) =>
        v.toLowerCase().includes(q),
      );
    });
  }, [templates, search, kindFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: templates.length };
    templates.forEach((tpl) => {
      c[tpl.kind] = (c[tpl.kind] ?? 0) + 1;
    });
    return c;
  }, [templates]);

  const archivedCount = useMemo(() => templates.filter((tpl) => tpl.archived).length, [templates]);

  const selected = useMemo(
    () => filtered.find((tpl) => tpl._id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const hasAr = !!(selected?.subjectAr?.trim() || selected?.bodyAr?.trim());
  const showAr = lang === 'ar' && hasAr;
  const subjectText = selected ? (showAr ? selected.subjectAr || selected.subject : selected.subject) : '';
  const bodyText = selected ? (showAr ? selected.bodyAr || selected.body : selected.body) : '';
  const bodyLines = bodyText.split('\n');

  const tokens = useMemo(() => {
    if (!selected) return [];
    const text = [selected.subject, selected.body, selected.subjectAr ?? '', selected.bodyAr ?? ''].join(' ');
    const found = new Set<string>();
    const re = /\{([^}]+)\}/g;
    let match = re.exec(text);
    while (match) {
      found.add(match[1]);
      match = re.exec(text);
    }
    return [...found];
  }, [selected]);

  const healthPct = templates.length
    ? Math.round(((templates.length - archivedCount) / templates.length) * 100)
    : 0;

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (tpl: EmailTemplate) => {
    setEditing(tpl);
    setFormOpen(true);
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    dispatch(deleteEmailTemplate(deleting._id));
    setDeleting(null);
  };

  const toggleArchive = (tpl: EmailTemplate) => {
    if (tpl.archived) dispatch(restoreEmailTemplate(tpl._id));
    else dispatch(archiveEmailTemplate(tpl._id));
  };

  return (
    <div className="etp-root">
      <div className="etp-shell">
        {/* Mission-control subheader */}
        <header className="etp-head">
          <div className="etp-head__info">
            <div className="etp-head__row">
              <h1 className="etp-head__title">{t('emailTemplates.title')}</h1>
              <span className="etp-head__engine">
                <span className="etp-head__engine-dot" aria-hidden="true" />
                <span className="etp-caps">{t('emailTemplates.engineBadge')}</span>
              </span>
            </div>
            <p className="etp-head__sub">{t('emailTemplates.subtitle')}</p>
          </div>
          <div className="etp-head__actions">
            <button type="button" className="etp-btn etp-btn--primary" onClick={openAdd}>
              <Msi name="add" size={20} />
              {t('emailTemplates.addNew')}
            </button>
          </div>
        </header>

        <div className="etp-grid">
          {/* ── LEFT PANE: template master list ── */}
          <div className="etp-col etp-col--left">
            <div className="etp-capsule">
              <div className="etp-search">
                <Msi name="search" size={18} cls="etp-search__ic" />
                <input
                  className="etp-search__input"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('emailTemplates.searchPlaceholder')}
                />
                <span className="etp-search__kbd" aria-hidden="true">⌘K</span>
              </div>
              <div className="etp-pills">
                {FILTERS.map((f) => {
                  const label = f === 'all' ? t('common.all') : t(KIND_LABELS[f] ?? '');
                  const count = counts[f] ?? 0;
                  return (
                    <button
                      key={f}
                      type="button"
                      className={`etp-pill${kindFilter === f ? ' etp-pill--active' : ''}`}
                      onClick={() => setKindFilter(f)}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filtered.length === 0 ? (
              <p className="etp-empty-list">{t('emailTemplates.empty.title')}</p>
            ) : (
              <div className="etp-cards">
                {filtered.map((tpl) => {
                  const tplHasAr = !!(tpl.subjectAr?.trim() || tpl.bodyAr?.trim());
                  const isActive = selected?._id === tpl._id;
                  return (
                    <button
                      key={tpl._id}
                      type="button"
                      className={`etp-card${isActive ? ' etp-card--active' : ''}`}
                      onClick={() => setSelectedId(tpl._id)}
                    >
                      {isActive && <span className="etp-card__rail" aria-hidden="true" />}
                      <div className="etp-card__inner">
                        <div className="etp-card__top">
                          <span className="etp-card__kind">{t(KIND_LABELS[tpl.kind] ?? tpl.kind)}</span>
                          <div className="etp-card__langs">
                            <span className="etp-lang etp-lang--on">{t('emailTemplates.enLabel')}</span>
                            <span className={`etp-lang${tplHasAr ? ' etp-lang--on' : ''}`}>
                              {t('emailTemplates.arLabel')}
                              {!tplHasAr && <span className="etp-lang__dot" aria-hidden="true" />}
                            </span>
                          </div>
                        </div>
                        <h3 className="etp-card__name">{tpl.name}</h3>
                        <p className="etp-card__desc" dir="ltr">{tpl.subject}</p>
                      </div>
                      <div className="etp-card__foot">
                        <span className="etp-card__meta">
                          {t('emailTemplates.lastEdited')}: {formatDate(tpl.updatedAt ?? tpl.createdAt)}
                        </span>
                        <Msi name={isActive ? 'arrow_forward' : 'chevron_right'} size={18} cls="etp-card__arrow" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="etp-telemetry">
              <div className="etp-telemetry__left">
                <Msi name="mark_email_read" size={20} cls="etp-telemetry__ic" />
                <div>
                  <div className="etp-telemetry__label">{t('emailTemplates.totalLabel')}</div>
                  <div className="etp-telemetry__meta">
                    {templates.length} · {t('emailTemplates.archived')} {archivedCount}
                  </div>
                </div>
              </div>
              <div className="etp-telemetry__bar">
                <div className="etp-telemetry__fill" style={{ width: `${healthPct}%` }} />
              </div>
            </div>
          </div>

          {/* ── RIGHT PANE: preview console ── */}
          <div className="etp-col etp-col--right">
            {!selected ? (
              <div className="etp-reset">
                <span className="etp-reset__ic">
                  <Msi name="mail" size={24} />
                </span>
                <p className="etp-reset__title">{t('emailTemplates.selectPrompt')}</p>
                <p className="etp-reset__sub">{t('emailTemplates.selectHint')}</p>
                <button type="button" className="etp-btn etp-btn--primary" onClick={openAdd}>
                  <Msi name="add" size={18} />
                  {t('emailTemplates.addNew')}
                </button>
              </div>
            ) : (
              <>
                <div className="etp-panel">
                  <div className="etp-meta">
                    <div className="etp-meta__title">
                      <span className="etp-title">{selected.name}</span>
                      <span className={`etp-status${selected.archived ? ' etp-status--archived' : ''}`}>
                        <span className="etp-status__dot" aria-hidden="true" />
                        {selected.archived ? t('emailTemplates.archived') : t('emailTemplates.selected')}
                      </span>
                    </div>
                    <div className="etp-meta__ctrls">
                      <div className="etp-seg">
                        <button
                          type="button"
                          className={`etp-seg__btn${lang === 'en' ? ' etp-seg__btn--active' : ''}`}
                          onClick={() => setLang('en')}
                        >
                          EN (English)
                          {lang === 'en' && <span className="etp-seg__dot" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className={`etp-seg__btn${lang === 'ar' ? ' etp-seg__btn--active' : ''}`}
                          onClick={() => setLang('ar')}
                        >
                          AR (العربية)
                        </button>
                      </div>
                      <span className="etp-cat">
                        <span className="etp-cat__k">{t('emailTemplates.category')}:</span>
                        <span className="etp-cat__v">{t(KIND_LABELS[selected.kind] ?? selected.kind)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="etp-field">
                    <label className="etp-label">
                      <span>{t('emailTemplates.subjectLine')}</span>
                    </label>
                    <div className="etp-subject">
                      <Msi name="subject" size={18} cls="etp-subject__ic" />
                      <div className="etp-subject__box" dir={showAr ? 'rtl' : 'ltr'}>{renderTokens(subjectText)}</div>
                    </div>
                  </div>

                  <div className="etp-tokens">
                    <div className="etp-tokens__head">
                      <span className="etp-tokens__label">
                        <Msi name="data_object" size={14} />
                        {t('emailTemplates.dynamicTokens')}
                      </span>
                      <span className="etp-editor__bar-meta">{t('emailTemplates.tokensHint')}</span>
                    </div>
                    {tokens.length > 0 ? (
                      <div className="etp-tokens__bar">
                        {tokens.map((tok) => (
                          <span key={tok} className="etp-token">{`{${tok}}`}</span>
                        ))}
                      </div>
                    ) : (
                      <p className="etp-tokens__none">{t('emailTemplates.noTokens')}</p>
                    )}
                  </div>

                  <div className="etp-editor">
                    <div className="etp-editor__bar">
                      <div className="etp-editor__bar-left">
                        <span className="etp-editor__bar-label">
                          <Msi name="code" size={16} cls="etp-editor__bar-ic" />
                          {t('emailTemplates.contentTitle')}
                        </span>
                      </div>
                      <span className="etp-editor__bar-meta">{showAr ? 'RTL • UTF-8' : 'LTR • UTF-8'}</span>
                    </div>
                    <div className="etp-editor__body">
                      <div className="etp-lines">
                        {bodyLines.map((_, i) => (
                          <span key={i}>{String(i + 1).padStart(2, '0')}</span>
                        ))}
                      </div>
                      <div className="etp-code" dir={showAr ? 'rtl' : 'ltr'}>
                        {bodyLines.map((line, i) => (
                          <span key={i} className="etp-code__line">
                            {renderTokens(line)}
                            {line === '' ? '\u00A0' : null}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="etp-arabic">
                    <div className="etp-arabic__left">
                      <span className="etp-arabic__ic">
                        <Msi name="translate" size={20} />
                      </span>
                      <div>
                        <div className="etp-arabic__title">{t('emailTemplates.arabicTitle')}</div>
                        <div className="etp-arabic__sub">
                          {hasAr ? t('emailTemplates.arabicSynced') : t('emailTemplates.arabicMissing')}
                        </div>
                      </div>
                    </div>
                    {hasAr && (
                      <div className="etp-arabic__actions">
                        <button
                          type="button"
                          className="etp-arabic__switch"
                          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                        >
                          {lang === 'ar' ? t('emailTemplates.switchToEn') : t('emailTemplates.switchToAr')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="etp-footer">
                  <button
                    type="button"
                    className="etp-btn etp-btn--danger"
                    onClick={() => setDeleting(selected)}
                  >
                    <Msi name="delete" size={18} />
                    {t('emailTemplates.deleteAction')}
                  </button>
                  <div className="etp-footer__right">
                    <button
                      type="button"
                      className="etp-btn etp-btn--ghost"
                      onClick={() => toggleArchive(selected)}
                    >
                      <Msi name={selected.archived ? 'unarchive' : 'archive'} size={18} />
                      {selected.archived ? t('emailTemplates.restoreAction') : t('emailTemplates.archiveAction')}
                    </button>
                    <button
                      type="button"
                      className="etp-btn etp-btn--primary"
                      onClick={() => openEdit(selected)}
                    >
                      <Msi name="edit" size={18} />
                      {t('common.edit')}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <EmailTemplateForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title={t('emailTemplates.deleteTitle')}
        message={`${t('emailTemplates.deleteHint')}\n${deleting?.name ?? ''}`}
        confirmLabel={t('emailTemplates.deleteAction')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
