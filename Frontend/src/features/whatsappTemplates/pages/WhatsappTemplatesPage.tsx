import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { MessageTemplate, TemplateKind } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  addTemplate,
  updateTemplate,
  deleteTemplate,
} from '@/features/messages/messagesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { LANGUAGE_NAMES, type Language } from '@/shared/i18n';
import { buildReminderFromTemplate, buildReminderMessage } from '@/shared/utils/messaging/reminderMessage';
import {
  BOOKING_PLACEHOLDERS,
  TRANSFER_PLACEHOLDERS,
  EXCURSION_PLACEHOLDERS,
  FLIGHT_PLACEHOLDERS,
  REMINDER_PLACEHOLDERS,
  DEFAULT_MESSAGE_TEMPLATES,
  fillTemplate,
} from '@/shared/utils/messaging/whatsapp';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { ConfirmDialog, Msi } from '@/shared/components/ui';
import './whatsappTemplatesPage.css';

/* ── Taxonomy ────────────────────────────────────────────────────── */
const KIND_LABELS: Record<TemplateKind, string> = {
  booking: 'whatsapp.kindBooking',
  transfer: 'whatsapp.kindTransfer',
  excursion: 'whatsapp.kindExcursion',
  flight: 'whatsapp.kindFlight',
  inquiry: 'whatsapp.kindInquiry',
  both: 'whatsapp.kindBoth',
  reminder: 'whatsapp.kindReminder',
};

const FILTERS: (TemplateKind | 'all')[] = ['all', 'booking', 'transfer', 'both', 'excursion', 'flight', 'reminder'];

const KIND_OPTIONS: TemplateKind[] = ['booking', 'transfer', 'excursion', 'flight', 'both', 'reminder'];

const KIND_PLACEHOLDERS: Partial<Record<TemplateKind, readonly string[]>> = {
  booking: BOOKING_PLACEHOLDERS,
  transfer: TRANSFER_PLACEHOLDERS,
  excursion: EXCURSION_PLACEHOLDERS,
  flight: FLIGHT_PLACEHOLDERS,
  both: [...BOOKING_PLACEHOLDERS, ...TRANSFER_PLACEHOLDERS],
  reminder: REMINDER_PLACEHOLDERS,
};

const EMOJIS = ['📅', '🏨', '🌙', '📋', '💰', '✅', '👋', '✈️', '🚗'];

/* Clear sample values for the live preview when no real record is loaded.
   Uses only obviously-fictional data (never a real client). */
const DEMO: Record<string, string> = {
  clientName: 'Lord Hamilton',
  hotelName: 'White Hills Resort',
  hotelBookingNo: 'WH-88210',
  roomType: 'Royal Swim-Up Suite 102',
  checkInDate: '12 Oct 2026',
  checkOutDate: '19 Oct 2026',
  totalAmount: 'USD 2,500',
  amountPaid: 'USD 1,000',
  remainingAmount: 'USD 1,500',
  bookingNumber: 'BK-9921-SSH',
  fromLocation: 'Sharm El-Sheikh Airport',
  toLocation: 'White Hills Resort',
  serviceDate: '12 Oct 2026',
  carType: 'Private Sedan',
  price: 'USD 120',
  transferNumber: 'TR-3842',
  tripType: 'Luxor Day Trip',
  tripDate: '14 Oct 2026',
  tripTime: '07:00 AM',
  trips: 'Valley of the Kings · Hatshepsut',
  guests: '3 Guests',
  excursionNumber: 'EX-771',
  providerName: 'Sunrise Travels',
  airlineName: 'EgyptAir',
  route: 'CAI → SSH',
  departureDate: '12 Oct 2026',
  departureTime: '09:40 AM',
  flightCode: 'MS 321',
  pnr: 'FWRGZL',
  passengers: '2 Passengers',
  flightNumber: 'FL-5532',
  checkIn: '12 Oct 2026',
  hotelRef: 'WH-88210',
  rooms: '2 Rooms',
  nights: '3 nights',
  paidAmount: 'USD 1,000',
  dueAmount: 'USD 1,500',
  currency: 'USD',
  headline: '📌 Reminder — Lord Hamilton checks in at White Hills Resort on 12 Oct 2026.',
  details: '📋 Booking: BK-9921-SSH\n🏨 Hotel ref: WH-88210',
  paymentSummary: '💰 Payment: USD 1,000 collected — USD 1,500 outstanding (of a USD 2,500 total).',
  roomsSummary: '2 Rooms',
  guestsSummary: '3 Guests',
  nightsSummary: '3 nights',
  agent: 'Silver Tours',
  closing: 'Please confirm arrival with the guest and follow up on the outstanding balance if any.',
  signature: '— Silver Tours',
};

/* Fictional booking used to render the live preview for every template kind —
   reminder previews go through buildReminderFromTemplate, other kinds through
   fillTemplate, so both surfaces share one consistent sample booking. */
const REMINDER_DEMO = {
  clientName: 'Lord Hamilton',
  hotelName: 'White Hills Resort',
  checkIn: '2026-10-12',
  bookingNumber: 'BK-9921-SSH',
  booking: {
    bookingNumber: 'BK-9921-SSH',
    hotelName: 'White Hills Resort',
    hotelBookingNo: 'WH-88210',
    bookedBy: 'Silver Tours',
    checkIn: '2026-10-12',
    checkOut: '2026-10-19',
    rooms: 2,
    guests: 3,
    totalAmount: 2500,
    totalCurrency: 'USD',
    amountPaid: 1000,
  },
};

/** Highlights {token} fragments inside a template string as mono badges. */
function renderTokens(text: string): ReactNode[] {
  return text.split(/(\{[^}]+\})/g).map((part, i) =>
    /^\{[^}]+\}$/.test(part) ? (
      <span key={i} className="wtp-card__preview-mono">{part}</span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

interface SavedSnapshot {
  name: string;
  kind: TemplateKind;
  message: string;
  messageAr: string;
}

export default function WhatsappTemplatesPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const templates = useAppSelector((s) => s.messages.templates);

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<TemplateKind | 'all'>('all');
  const [editing, setEditing] = useState<MessageTemplate | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TemplateKind>('booking');
  const [message, setMessage] = useState('');
  const [messageAr, setMessageAr] = useState('');
  const [langTab, setLangTab] = useState<Language>('en');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const savedSnapshot = useRef<SavedSnapshot | null>(null);

  const editorBody = langTab === 'ar' ? messageAr : message;
  const setEditorBody = (v: string) => {
    if (langTab === 'ar') setMessageAr(v);
    else setMessage(v);
  };

  useEffect(() => {
    // First visit: auto-load the first template into the editor (mirrors the
    // source design, where card #1 arrives selected and editing).
    if (templates.length > 0) openTemplate(templates[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates.length === 0]);

  const openTemplate = (tpl: MessageTemplate | null) => {
    setEditing(tpl);
    setIsNew(!tpl);
    setName(tpl?.name ?? '');
    setKind(tpl?.kind ?? 'booking');
    let msg = tpl?.message ?? '';
    let msgAr = tpl?.messageAr ?? '';
    if (tpl?.kind === 'reminder') {
      const reminderDefault = DEFAULT_MESSAGE_TEMPLATES.find((d) => d.kind === 'reminder');
      if (!msg.trim() && reminderDefault?.message) msg = reminderDefault.message;
      if (!msgAr.trim() && reminderDefault?.messageAr) msgAr = reminderDefault.messageAr;
    }
    setMessage(msg);
    setMessageAr(msgAr);
    setLangTab('en');
    setConfirmDelete(false);
    savedSnapshot.current = { name: tpl?.name ?? '', kind: tpl?.kind ?? 'booking', message: msg, messageAr: msgAr };
  };

  const closeTemplate = () => {
    setEditing(null);
    setIsNew(false);
    setConfirmDelete(false);
    savedSnapshot.current = null;
  };

  const dirty = useMemo(() => {
    const s = savedSnapshot.current;
    if (!s) return false;
    return name !== s.name || kind !== s.kind || message !== s.message || messageAr !== s.messageAr;
  }, [savedSnapshot, name, kind, message, messageAr]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (kindFilter !== 'all' && tpl.kind !== kindFilter) return false;
      if (!q) return true;
      return `${tpl.name} ${tpl.message} ${tpl.messageAr ?? ''}`.toLowerCase().includes(q);
    });
  }, [templates, search, kindFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: templates.length };
    templates.forEach((tpl) => {
      if (tpl.kind in KIND_LABELS) c[tpl.kind] = (c[tpl.kind] ?? 0) + 1;
    });
    return c;
  }, [templates]);

  const isDefault = (tpl: MessageTemplate) => DEFAULT_MESSAGE_TEMPLATES.some((d) => d.id === tpl.id);

  const placeholders = KIND_PLACEHOLDERS[kind] ?? BOOKING_PLACEHOLDERS;

  const hasAr = messageAr.trim() !== '';
  const preview = useMemo(() => {
    if (kind === 'reminder') {
      return (
        buildReminderFromTemplate(editorBody, REMINDER_DEMO, langTab) ||
        buildReminderMessage(REMINDER_DEMO, langTab)
      );
    }
    const filled = fillTemplate(editorBody, DEMO);
    return filled.trim() ? filled : editorBody;
  }, [kind, editorBody, langTab]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const en = message.trim();
    const ar = messageAr.trim();
    const primary = en || ar;
    if (!name.trim() || !primary) return;
    const payload = {
      id: isNew ? generateObjectId() : editing?.id ?? '',
      name: name.trim(),
      kind,
      message: en || ar,
      messageAr: ar || undefined,
    };
    if (isNew) {
      dispatch(addTemplate(payload));
    } else if (editing) {
      dispatch(updateTemplate(payload));
    }
    closeTemplate();
  };

  const removeOpen = () => {
    if (editing) dispatch(deleteTemplate(editing.id));
    closeTemplate();
    setConfirmDelete(false);
  };

  const insertAtCaret = (text: string) => {
    const el = msgRef.current;
    if (!el) {
      setEditorBody(editorBody + text);
      return;
    }
    const start = el.selectionStart ?? editorBody.length;
    const end = el.selectionEnd ?? start;
    const next = editorBody.slice(0, start) + text + editorBody.slice(end);
    setEditorBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const insertPlaceholder = (ph: string) => insertAtCaret(`{${ph}}`);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(templates, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-templates.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const editorOpen = editing !== null || isNew;

  return (
    <div className="wtp-root">
      <div className="wtp-shell">
        {/* ═══ Mission-control header ═══ */}
        <header className="wtp-head">
          <div className="wtp-head__row">
            <div>
              <div className="wtp-head__badges">
                <span className="wtp-head__engine wtp-caps">{t('whatsappTemplates.engineBadge')}</span>
                <span className="wtp-head__live">
                  <span className="wtp-head__live-dot" aria-hidden="true" />
                  <span className="wtp-mono">{t('whatsappTemplates.liveBadge')}</span>
                </span>
              </div>
              <h1 className="wtp-head__title">{t('whatsappTemplates.title')}</h1>
              <p className="wtp-head__sub">{t('whatsappTemplates.subtitle')}</p>
              <span className="wtp-head__info">
                <Msi name="chat" size={18} cls="wtp-head__info-ic" />
                <span className="wtp-head__info-text">{t('whatsappTemplates.infoBanner')}</span>
              </span>
            </div>
            <div className="wtp-head__actions">
              <span className="wtp-engine-pill">
                <Msi name="memory" size={16} />
                <span>
                  {t('whatsappTemplates.engine')}: <span className="wtp-engine-pill__value">{t('whatsappTemplates.engineOk')}</span>
                </span>
              </span>
              <button type="button" className="wtp-btn wtp-btn--ghost" onClick={exportJson}>
                <Msi name="file_download" size={18} />
                {t('whatsappTemplates.exportJson')}
              </button>
              <button type="button" className="wtp-btn wtp-btn--primary" onClick={() => openTemplate(null)}>
                <Msi name="add" size={18} />
                {t('whatsappTemplates.newTemplate')}
              </button>
            </div>
          </div>
        </header>

        <div className="wtp-grid">
          {/* ═══ LEFT PANE: template manifest ═══ */}
          <div className="wtp-col wtp-col--left">
            <div className="wtp-capsule">
              <div className="wtp-search">
                <Msi name="search" size={18} cls="wtp-search__ic" />
                <input
                  className="wtp-search__input"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('whatsappTemplates.searchPlaceholder')}
                />
                <span className="wtp-search__kbd" aria-hidden="true">⌘K</span>
              </div>
              <div className="wtp-pills">
                {FILTERS.map((f) => {
                  const label = f === 'all' ? t('whatsappTemplates.filterAll') : t(KIND_LABELS[f]);
                  const count = counts[f] ?? 0;
                  return (
                    <button
                      key={f}
                      type="button"
                      className={`wtp-pill${kindFilter === f ? ' wtp-pill--active' : ''}`}
                      onClick={() => setKindFilter(f)}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filtered.length === 0 ? (
              <p className="wtp-empty-list">{t('whatsappTemplates.empty')}</p>
            ) : (
              <div className="wtp-cards">
                {filtered.map((tpl) => {
                  const active = editing !== null && !isNew && editing.id === tpl.id;
                  const tplAr = !!tpl.messageAr?.trim();
                  const tplDefault = isDefault(tpl);
                  return (
                    <button key={tpl.id} type="button" className={`wtp-card${active ? ' wtp-card--active' : ''}`} onClick={() => openTemplate(tpl)}>
                      <div className="wtp-card__top">
                        <div className="wtp-card__name">
                          <span className="wtp-card__dot" aria-hidden="true" />
                          <span>{tpl.name}</span>
                        </div>
                        <div className="wtp-card__badges">
                          {tplDefault && <span className="wtp-card__default">{t('whatsappTemplates.defaultBadge')}</span>}
                          {!tplAr && (
                            <span className="wtp-card__ar-missing">
                              <span className="wtp-card__ar-dot" aria-hidden="true" />
                              {t('whatsappTemplates.arMissing')}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="wtp-card__meta-row">
                        <span className="wtp-kind-pill">{t(KIND_LABELS[tpl.kind])}</span>
                        <span className="wtp-mono" aria-hidden="true">•</span>
                        <span className="wtp-lang-pill">EN</span>
                        <span className={`wtp-lang-pill${tplAr ? '' : ' wtp-lang-pill--missing'}`}>AR</span>
                      </div>
                      <p className="wtp-card__preview" dir={lang === 'ar' && tplAr ? 'rtl' : 'auto'}>
                        {renderTokens(lang === 'ar' && tplAr ? (tpl.messageAr ?? '') : tpl.message)}
                      </p>
                      <div className="wtp-card__foot">
                        <span>{t('whatsappTemplates.idLabel')}: {tpl.id}</span>
                        <span className={`wtp-card__select${active ? '' : ' wtp-card__select--idle'}`}>
                          {active ? t('whatsappTemplates.editingLabel') : t('whatsappTemplates.selectLabel')}
                          <Msi name="chevron_right" size={14} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="wtp-foot">
              <span className="wtp-foot__left">
                <Msi name="sync" size={16} cls="wtp-foot__left-ic" />
                <span>{templates.length} {t('whatsappTemplates.syncedCount')}</span>
              </span>
              <span className="wtp-foot__backup">{t('whatsappTemplates.backupLabel')}</span>
            </div>
          </div>

          {/* ═══ RIGHT PANE: template editor ═══ */}
          <div className="wtp-col wtp-col--right">
            {!editorOpen ? (
              <div className="wtp-reset">
                <span className="wtp-reset__ic">
                  <Msi name="chat" size={24} />
                </span>
                <p className="wtp-reset__title">{t('whatsappTemplates.selectPrompt')}</p>
                <p className="wtp-reset__sub">{t('whatsappTemplates.selectHint')}</p>
                <button type="button" className="wtp-btn wtp-btn--primary" onClick={() => openTemplate(null)}>
                  <Msi name="add" size={18} />
                  {t('whatsappTemplates.newTemplate')}
                </button>
              </div>
            ) : (
              <div className="wtp-canvas">
                <div className="wtp-canvas__top">
                  <div className="wtp-canvas__title">
                    <input
                      className="wtp-name-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isNew ? t('whatsappTemplates.newTemplate') : t('whatsappTemplates.editTemplate')}
                    />
                    {dirty && <span className="wtp-unsaved">{t('whatsappTemplates.unsaved')}</span>}
                  </div>
                  <div className="wtp-canvas__ctrls">
                    <span className="wtp-target wtp-target--select">
                      <span className="wtp-target__k">{t('whatsappTemplates.target')}:</span>
                      <span className="wtp-target__v">{t(KIND_LABELS[kind])}</span>
                      <Msi name="arrow_drop_down" size={16} />
                      <select
                        className="wtp-target__select"
                        value={kind}
                        onChange={(e) => setKind(e.target.value as TemplateKind)}
                        aria-label={t('whatsappTemplates.target')}
                      >
                        {KIND_OPTIONS.map((k) => (
                          <option key={k} value={k}>{t(KIND_LABELS[k])}</option>
                        ))}
                      </select>
                    </span>
                    <div className="wtp-seg" role="tablist" aria-label={t('settings.templateMessageLanguage')}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={langTab === 'en'}
                        className={`wtp-seg__btn${langTab === 'en' ? ' wtp-seg__btn--active' : ''}`}
                        onClick={() => setLangTab('en')}
                      >
                        EN (English)
                        {langTab === 'en' && <span className="wtp-seg__dot" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={langTab === 'ar'}
                        className={`wtp-seg__btn${langTab === 'ar' ? ' wtp-seg__btn--active' : ''}`}
                        onClick={() => setLangTab('ar')}
                      >
                        AR (العربية)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="wtp-tokens">
                  <div className="wtp-tokens__head">
                    <span className="wtp-tokens__label">
                      <Msi name="data_object" size={14} cls="wtp-tokens__label-ic" />
                      {t('whatsappTemplates.tokensLabel')}
                    </span>
                    <span className="wtp-tokens__count">
                      {placeholders.length} {t('whatsappTemplates.tokensCount')}
                    </span>
                  </div>
                  <div className="wtp-tokens__wrap">
                    {placeholders.map((ph) => (
                      <button key={ph} type="button" className="wtp-token" onClick={() => insertPlaceholder(ph)}>
                        {`{${ph}}`}
                      </button>
                    ))}
                  </div>
                  <div className="wtp-tokens__emoji-row">
                    <span className="wtp-tokens__emoji-label">{t('whatsappTemplates.quickEmoji')}</span>
                    {EMOJIS.map((em) => (
                      <button key={em} type="button" className="wtp-emoji" onClick={() => insertAtCaret(em)}>
                        {em}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wtp-field">
                  <div className="wtp-field__head">
                    <span className="wtp-field__label">{t('whatsappTemplates.bodyLabel')}</span>
                    <span className="wtp-field__len">
                      <span className="wtp-field__len-dot" aria-hidden="true" />
                      {editorBody.length} / 600 {t('whatsappTemplates.charCount')} ({t('whatsappTemplates.charLimit')})
                    </span>
                  </div>
                  <textarea
                    className="wtp-textarea"
                    rows={7}
                    spellCheck={false}
                    value={editorBody}
                    onChange={(e) => setEditorBody(e.target.value)}
                    placeholder={t('whatsappTemplates.bodyPlaceholder')}
                    dir={langTab === 'ar' ? 'rtl' : 'auto'}
                    ref={msgRef}
                  />
                  <div className="wtp-textarea__foot">
                    <span>{t('whatsappTemplates.utf8Meta')}</span>
                    <span className="wtp-textarea__foot-note">{t('whatsappTemplates.breaksMeta')}</span>
                  </div>
                </div>

                <div className="wtp-preview">
                  <div className="wtp-preview__head">
                    <div className="wtp-preview__title">
                      <span className="wtp-preview__dot" aria-hidden="true" />
                      <span className="wtp-preview__name">{t('whatsappTemplates.previewTitle')}</span>
                      <span className="wtp-preview__sub">{t('whatsappTemplates.previewSub')}</span>
                    </div>
                    <div className="wtp-preview__ctx">
                      <span className="wtp-preview__ctx-label">{t('whatsappTemplates.previewWith')}</span>
                      <span className="wtp-preview__ctx-pill">
                        <span className="wtp-preview__ctx-code">BK-9921</span>
                        <span>Lord Hamilton — White Hills Resort</span>
                        <span className="wtp-preview__ctx-sample">({t('whatsappTemplates.previewSample')})</span>
                      </span>
                    </div>
                  </div>
                  <div className="wtp-chat">
                    <div className="wtp-chat__date">{t('whatsappTemplates.previewSampleTag').toUpperCase()}</div>
                    <div className="wtp-chat__bubble">
                      <p className={`wtp-chat__text${langTab === 'ar' ? ' wtp-chat__text--rtl' : ''}`}>
                        {preview || t('whatsappTemplates.previewEmpty')}
                      </p>
                      <div className="wtp-chat__meta">
                        <span>10:42 AM</span>
                        <span className="wtp-chat__ticks" title="Read receipt" aria-label="Read receipt">✓✓</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="wtp-alert">
                  <Msi name="translate" size={18} cls="wtp-alert__ic" />
                  <span>{hasAr ? `${t('whatsappTemplates.arabicSynced')} · ${LANGUAGE_NAMES[langTab]}` : t('whatsappTemplates.arabicMissing')}</span>
                </div>

                <div className="wtp-actions">
                  <button type="button" className="wtp-btn wtp-btn--danger" onClick={() => setConfirmDelete(true)}>
                    <Msi name="delete_outline" size={18} />
                    {t('whatsappTemplates.deleteTemplate')}
                  </button>
                  <div className="wtp-actions__right">
                    <button type="button" className="wtp-btn wtp-btn--ghost" onClick={closeTemplate}>
                      {t('common.cancel')}
                    </button>
                    <button type="button" className="wtp-btn wtp-btn--primary" onClick={save}>
                      <Msi name="check" size={18} />
                      {t('whatsappTemplates.saveTemplate')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t('whatsappTemplates.deleteTitle')}
        message={`${t('whatsappTemplates.deleteHint')}\n${editing?.name ?? ''}`}
        confirmLabel={t('whatsappTemplates.deleteAction')}
        onConfirm={removeOpen}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}