import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconAlert,
  IconBuilding,
  IconCheckCircle,
  IconGlobe,
  IconUsers,
  Modal,
} from '@/shared/components/ui';
import type {
  AnnouncementChannel,
  AnnouncementInput,
  AnnouncementType,
} from '@/features/superadmin/superAdminApi';
import type { ManagedCompany } from '@/features/superadmin/superAdminRequests';

const TYPES: AnnouncementType[] = [
  'critical',
  'maintenance',
  'feature',
  'compliance',
  'informational',
];

const CHANNELS: AnnouncementChannel[] = ['banner', 'modal', 'email', 'webhook', 'feed'];

const TYPE_LABEL: Record<AnnouncementType, string> = {
  critical: 'saan.typeLabel.critical',
  maintenance: 'saan.typeLabel.maintenance',
  feature: 'saan.typeLabel.feature',
  compliance: 'saan.typeLabel.compliance',
  informational: 'saan.typeLabel.informational',
};

const CHANNEL_LABEL: Record<AnnouncementChannel, string> = {
  banner: 'saan.channelBanner',
  modal: 'saan.channelModal',
  email: 'saan.channelEmail',
  webhook: 'saan.channelWebhook',
  feed: 'saan.channelFeed',
};

export interface BroadcastDialogProps {
  open: boolean;
  companies: ManagedCompany[];
  onClose: () => void;
  onPublish: (input: AnnouncementInput) => Promise<void>;
}

export function BroadcastDialog({ open, companies, onClose, onPublish }: BroadcastDialogProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<AnnouncementType>('informational');
  const [channels, setChannels] = useState<Set<AnnouncementChannel>>(() => new Set(['banner']));
  const [scope, setScope] = useState<'all' | 'specific'>('all');
  const [companyIds, setCompanyIds] = useState<Set<string>>(() => new Set());
  const [requireAck, setRequireAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setBody('');
    setType('informational');
    setChannels(new Set(['banner']));
    setScope('all');
    setCompanyIds(new Set());
    setRequireAck(false);
    setError(null);
    setSubmitting(false);
    submittingRef.current = false;
  }, [open]);

  const toggleChannel = (channel: AnnouncementChannel) => {
    setChannels((prev) => {
      const next = new Set(prev);
      if (next.has(channel)) next.delete(channel);
      else next.add(channel);
      return next;
    });
  };

  const toggleCompany = (companyId: string) => {
    setCompanyIds((prev) => {
      const next = new Set(prev);
      if (next.has(companyId)) next.delete(companyId);
      else next.add(companyId);
      return next;
    });
  };

  const requestClose = () => {
    if (!submittingRef.current) onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!trimmedTitle) {
      setError(t('ov.bdErrTitle'));
      document.getElementById('sao-bd-title')?.focus();
      return;
    }
    if (!trimmedBody) {
      setError(t('ov.bdErrBody'));
      document.getElementById('sao-bd-body')?.focus();
      return;
    }
    if (channels.size === 0) {
      setError(t('ov.bdErrChannel'));
      document.querySelector<HTMLElement>('.sao-bd__chip input')?.focus();
      return;
    }
    if (scope === 'specific' && companyIds.size === 0) {
      setError(t('ov.bdErrAudience'));
      document.querySelector<HTMLElement>('.sao-bd__company input')?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onPublish({
        title: trimmedTitle,
        body: trimmedBody,
        type,
        channels: Array.from(channels),
        requireAck,
        pinned: false,
        scope:
          scope === 'specific'
            ? { mode: 'specific', companyIds: Array.from(companyIds) }
            : { mode: 'all' },
        status: 'published',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('ov.bdErrFailed'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title={t('ov.bdTitle')} onClose={requestClose} size="lg">
      <form className="sao-bd" onSubmit={(event) => void submit(event)} noValidate>
        <p className="sao-bd__intro">{t('ov.bdSub')}</p>

        <div className="sao-bd__field">
          <label htmlFor="sao-bd-title">{t('ov.bdTitleLabel')}</label>
          <input
            id="sao-bd-title"
            data-autofocus
            className="sao-bd__input"
            type="text"
            maxLength={255}
            value={title}
            placeholder={t('ov.bdTitlePh')}
            onChange={(event) => setTitle(event.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div className="sao-bd__grid">
          <div className="sao-bd__field">
            <label htmlFor="sao-bd-type">{t('ov.bdTypeLabel')}</label>
            <select
              id="sao-bd-type"
              className="sao-bd__select"
              value={type}
              onChange={(event) => setType(event.target.value as AnnouncementType)}
              disabled={submitting}
            >
              {TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(TYPE_LABEL[value])}
                </option>
              ))}
            </select>
          </div>

          <div className="sao-bd__field">
            <span className="sao-bd__legend">{t('ov.bdChannelsLabel')}</span>
            <div className="sao-bd__chips">
              {CHANNELS.map((channel) => {
                const checked = channels.has(channel);
                return (
                  <label
                    key={channel}
                    className={`sao-bd__chip ${checked ? 'sao-bd__chip--on' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChannel(channel)}
                      disabled={submitting}
                    />
                    <span>{t(CHANNEL_LABEL[channel])}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <fieldset className="sao-bd__field sao-bd__scope" disabled={submitting}>
          <legend className="sao-bd__legend">{t('ov.bdAudienceLabel')}</legend>
          <div className="sao-bd__scope-options">
            <label className={`sao-bd__chip ${scope === 'all' ? 'sao-bd__chip--on' : ''}`}>
              <input
                type="radio"
                name="sao-bd-scope"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
              />
              <IconUsers className="icon--xs" />
              <span>{t('ov.bdAudienceAll').replace('{companies}', String(companies.length))}</span>
            </label>
            <label className={`sao-bd__chip ${scope === 'specific' ? 'sao-bd__chip--on' : ''}`}>
              <input
                type="radio"
                name="sao-bd-scope"
                checked={scope === 'specific'}
                onChange={() => setScope('specific')}
              />
              <IconBuilding className="icon--xs" />
              <span>{t('ov.bdAudienceSpecific')}</span>
            </label>
          </div>
          {scope === 'specific' ? (
            <div className="sao-bd__companies">
              {companies.length === 0 ? (
                <p className="sao-bd__hint">{t('ov.bdNoCompanies')}</p>
              ) : (
                companies.map((company) => {
                  const checked = companyIds.has(company._id);
                  return (
                    <label
                      key={company._id}
                      className={`sao-bd__company ${checked ? 'sao-bd__company--on' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCompany(company._id)}
                      />
                      <span>{company.name}</span>
                    </label>
                  );
                })
              )}
            </div>
          ) : null}
        </fieldset>

        <div className="sao-bd__field">
          <label htmlFor="sao-bd-body">{t('ov.bdBodyLabel')}</label>
          <textarea
            id="sao-bd-body"
            className="sao-bd__textarea"
            maxLength={5000}
            value={body}
            placeholder={t('ov.bdBodyPh')}
            onChange={(event) => setBody(event.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <label className="sao-bd__ack">
          <input
            type="checkbox"
            aria-label={t('saan.cb.ackTitle')}
            checked={requireAck}
            onChange={(event) => setRequireAck(event.target.checked)}
            disabled={submitting}
          />
          <span>
            <strong>{t('saan.cb.ackTitle')}</strong>
            <span className="sao-bd__hint">{t('saan.cb.ackSub')}</span>
          </span>
        </label>

        {error ? (
          <div className="sao-bd__error" role="alert">
            <IconAlert className="icon--sm" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="sao-bd__foot">
          <button type="button" className="sao-btn" onClick={requestClose} disabled={submitting}>
            {t('ov.bdCancel')}
          </button>
          <button type="submit" className="sao-btn sao-btn--primary" disabled={submitting}>
            {submitting ? (
              <IconCheckCircle className="icon--sm" />
            ) : (
              <IconGlobe className="icon--sm" />
            )}
            <span>{submitting ? t('ov.bdPublishing') : t('ov.bdPublish')}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
