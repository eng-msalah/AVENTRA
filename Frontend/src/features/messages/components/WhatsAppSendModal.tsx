import { useCallback, useEffect, useMemo, useState } from 'react';
import type { WhatsAppRecipient } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { buildWhatsAppLink, fillTemplate } from '@/shared/utils/messaging/whatsapp';
import {
  Modal,
  SelectField,
  TextAreaField,
  IconWhatsApp,
} from '@/shared/components/ui';
import { logWhatsApp } from '@/features/messages/components/logWhatsApp';
import '@/features/messages/components/whatsapp.css';

interface Props {
  open: boolean;
  recipient: WhatsAppRecipient | null;
  onClose: () => void;
}

export function WhatsAppSendModal({ open, recipient, onClose }: Props) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const templates = useAppSelector((s) => s.messages.templates);
  const [templateId, setTemplateId] = useState('');
  const [message, setMessage] = useState('');

  const applicable = useMemo(
    () =>
      templates.filter((tpl) => tpl.kind === 'both' || tpl.kind === recipient?.kind),
    [templates, recipient],
  );
  const selectedTemplate = applicable.find((tpl) => tpl.id === templateId);

  const bodyOf = useCallback(
    (tpl: { message: string; messageAr?: string }) =>
      lang === 'ar' && tpl.messageAr?.trim() ? tpl.messageAr : tpl.message,
    [lang],
  );

  useEffect(() => {
    if (open) {
      const first = applicable[0];
      if (first && recipient) {
        setTemplateId(first.id);
        setMessage(fillTemplate(bodyOf(first), recipient.data));
      } else {
        setTemplateId('');
        setMessage('');
      }
    }
  }, [open, applicable, recipient, bodyOf]);

  const handleTemplateChange = (id: string) => {
    setTemplateId(id);
    const tpl = applicable.find((x) => x.id === id);
    if (tpl && recipient) setMessage(fillTemplate(bodyOf(tpl), recipient.data));
  };

  const handleSend = () => {
    if (!recipient?.phone || !message.trim()) return;
    window.open(
      buildWhatsAppLink(recipient.phone, message),
      '_blank',
      'noopener',
    );
    logWhatsApp(dispatch, recipient, selectedTemplate?.name ?? '', 'sent');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} size="md" title={t('whatsapp.send')}>
      {!recipient ? null : recipient.phone ? (
        <div className="wa-stack">
          <div className="wa-banner wa-banner--muted">
            <IconWhatsApp className="wa-banner__icon icon--sm" />
            <span>{t('whatsapp.manualHint')}</span>
          </div>

          <div className="wa-recipient">
            <p className="wa-recipient__name">{recipient.clientName}</p>
            <p className="wa-recipient__phone" dir="ltr">
              {recipient.rawPhone || '—'} · +{recipient.phone}
            </p>
            {recipient.referenceNumber && (
              <p className="wa-recipient__ref">
                {recipient.referenceNumber}
              </p>
            )}
          </div>

          <SelectField
            label={t('whatsapp.template')}
            value={templateId}
            onChange={(e) => handleTemplateChange(e.target.value)}
          >
            <option value="">{t('whatsapp.templateBlank')}</option>
            {applicable.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </SelectField>
          {applicable.length === 0 && (
            <p className="wa-warn">{t('whatsapp.noTemplates')}</p>
          )}

          <TextAreaField
            label={t('whatsapp.message')}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('whatsapp.messagePlaceholder')}
            dir="auto"
          />

          <div className="wa-modal-actions">
            <button onClick={onClose} className="btn btn--secondary">
              {t('common.cancel')}
            </button>
            <button
              onClick={handleSend}
              disabled={!message.trim()}
              className="btn btn--primary"
            >
              <IconWhatsApp className="icon--sm" />
              {t('whatsapp.send')}
            </button>
          </div>
        </div>
      ) : (
        <div className="wa-stack">
          <div className="wa-banner wa-banner--warning">
            <IconWhatsApp className="wa-banner__icon icon--md" />
            <span>
              {t('whatsapp.noPhoneMessage').replace(
                '{name}',
                recipient.clientName,
              )}
            </span>
          </div>
          <div className="wa-modal-actions">
            <button onClick={onClose} className="btn btn--secondary">
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
