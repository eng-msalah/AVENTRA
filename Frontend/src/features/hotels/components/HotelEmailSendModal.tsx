import { useEffect, useMemo, useState } from 'react';
import type { Booking, Hotel } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { fillEmailTemplate } from '@/shared/config/hotelEmailTemplates';
import {
  Modal,
  SelectField,
  TextAreaField,
  TextField,
  IconMail,
  IconWarning,
  IconCheck,
} from '@/shared/components/ui';
import { updateBooking } from '@/features/bookings/bookingsSlice';
import '@/features/hotels/components/hotelEmail.css';

interface Props {
  open: boolean;
  booking: Booking | null;
  hotel: Hotel | null;
  onClose: () => void;
}

export function HotelEmailSendModal({ open, booking, hotel, onClose }: Props) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const allTemplates = useAppSelector((s) => s.emailTemplates.emailTemplates);
  const templates = useMemo(
    () => (allTemplates ?? []).filter((tpl) => !tpl.archived && tpl.kind === 'booking'),
    [allTemplates],
  );
  const [emailIdx, setEmailIdx] = useState(0);
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [drafted, setDrafted] = useState(false);

  const emails = hotel?.emails ?? [];
  const hasEmails = emails.length > 0;

  const templateData = useMemo((): Record<string, string> => {
    if (!booking) return {};
    return {
      clientName: booking.clientName,
      bookingNumber: booking.bookingNumber ?? '',
      hotelBookingNo: booking.hotelBookingNo ?? '',
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      roomType: booking.roomType ?? booking.roomTypeName ?? '',
      guests: String(booking.guests ?? ''),
      rooms: String(booking.rooms ?? ''),
      hotelName: booking.hotelName,
      clientNationality: booking.clientNationality ?? '',
    };
  }, [booking]);

  const selectedTemplate = templates.find((tpl) => tpl._id === templateId);

  useEffect(() => {
    if (open) {
      setEmailIdx(0);
      setTemplateId('');
      setSubject('');
      setBody('');
      setDrafted(false);
    }
  }, [open]);

  useEffect(() => {
    if (!selectedTemplate || !hasEmails) return;
    const isArabic = lang === 'ar';
    const subjectTpl = isArabic && selectedTemplate.subjectAr
      ? selectedTemplate.subjectAr
      : selectedTemplate.subject;
    const bodyTpl = isArabic && selectedTemplate.bodyAr
      ? selectedTemplate.bodyAr
      : selectedTemplate.body;
    setSubject(fillEmailTemplate(subjectTpl, templateData));
    setBody(fillEmailTemplate(bodyTpl, templateData));
  }, [selectedTemplate, lang, templateData, hasEmails]);

  const handleOpenMailClient = () => {
    if (!hasEmails || !subject.trim()) return;
    const to = emails[emailIdx]?.address ?? '';
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(gmailUrl, '_blank');
    setDrafted(true);

    if (booking) {
      dispatch(
        updateBooking({
          ...booking,
          hotelEmailsSent: [
            ...(booking.hotelEmailsSent ?? []),
            {
              preparedAt: new Date().toISOString(),
              preparedBy: '',
              template: selectedTemplate?.name ?? '',
              toEmail: to,
              toLabel: emails[emailIdx]?.label ?? '',
              subject,
            },
          ],
        }),
      );
    }
  };

  if (!open || !booking) return null;

  return (
    <Modal open={open} onClose={onClose} size="md" title={t('hotelEmail.send')}>
      <div className="he-stack">
        {!hasEmails ? (
          <>
            <div className="he-banner he-banner--warning">
              <IconWarning className="he-banner__icon icon--md" />
              <span>{t('hotelEmail.noEmailsHint')}</span>
            </div>
            <div className="he-modal-actions">
              <button onClick={onClose} className="btn btn--secondary">
                {t('common.close')}
              </button>
            </div>
          </>
        ) : (
          <>
            {drafted && (
              <div className="he-banner he-banner--success">
                <IconCheck className="he-banner__icon icon--sm" />
                <span>{t('hotelEmail.draftedHint')}</span>
              </div>
            )}

            <div className="he-recipient">
              <p className="he-recipient__name">{booking.clientName}</p>
              <p className="he-recipient__ref">
                {booking.bookingNumber ?? booking._id}
              </p>
            </div>

            {emails.length > 1 && (
              <SelectField
                label={t('hotelEmail.selectEmail')}
                value={String(emailIdx)}
                onChange={(e) => setEmailIdx(Number(e.target.value))}
              >
                {emails.map((em, i) => (
                  <option key={i} value={i}>
                    {em.label ? `${em.label} — ${em.address}` : em.address}
                  </option>
                ))}
              </SelectField>
            )}
            {emails.length === 1 && (
              <p className="he-single-email">{emails[0].label ? `${emails[0].label} — ${emails[0].address}` : emails[0].address}</p>
            )}

            <SelectField
              label={t('hotelEmail.selectTemplate')}
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              <option value="">{t('hotelEmail.selectTemplate')}</option>
              {templates.map((tpl) => (
                <option key={tpl._id} value={tpl._id}>
                  {tpl.name}
                </option>
              ))}
            </SelectField>

            <TextField
              label={t('hotelEmail.subject')}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              dir="auto"
            />

            <TextAreaField
              label={t('hotelEmail.body')}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              dir="auto"
              rows={10}
            />

            <div className="he-modal-actions">
              <button onClick={onClose} className="btn btn--secondary">
                {t('common.cancel')}
              </button>
              <button
                onClick={handleOpenMailClient}
                disabled={!subject.trim() || !hasEmails}
                className="btn btn--primary"
              >
                <IconMail className="icon--sm" />
                {t('hotelEmail.openMailClient')}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
