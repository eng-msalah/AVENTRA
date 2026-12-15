import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IconAlert, IconCheckCircle, IconPlus, IconTrash, Modal } from '@/shared/components/ui';
import type { PlatformCidrRule } from '@/features/superadmin/superAdminApi';
import {
  hasDuplicateCidr,
  hasOverlapCidr,
  normalizeCountry,
  parseCidr,
} from '@/features/superadmin/cidrRules';
import { useI18n } from '@/shared/hooks/useI18n';

export interface CidrRulesDialogProps {
  open: boolean;
  rules: PlatformCidrRule[];
  onClose: () => void;
  onSave: (rules: PlatformCidrRule[]) => Promise<void>;
}

function sameRules(a: PlatformCidrRule[], b: PlatformCidrRule[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (rule, index) =>
      rule.country === b[index].country &&
      rule.cidr === b[index].cidr &&
      rule.label === b[index].label,
  );
}

export function CidrRulesDialog({ open, rules, onClose, onSave }: CidrRulesDialogProps) {
  const { t } = useI18n();
  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const [draft, setDraft] = useState<PlatformCidrRule[]>([]);
  const [country, setCountry] = useState('');
  const [cidr, setCidr] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'country' | 'cidr' | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const countryRef = useRef<HTMLInputElement>(null);
  const cidrRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(rulesRef.current.map((rule) => ({ ...rule })));
    setCountry('');
    setCidr('');
    setLabel('');
    setError(null);
    setErrorField(null);
    setSaving(false);
    savingRef.current = false;
  }, [open]);

  const dirty = !sameRules(draft, rules);

  const requestClose = () => {
    if (!savingRef.current) onClose();
  };

  const addRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const countryCode = normalizeCountry(country);
    if (!countryCode) {
      setError(t('sps.cidrErrCountry'));
      setErrorField('country');
      countryRef.current?.focus();
      return;
    }

    const parsed = parseCidr(cidr);
    if (parsed.ok === false) {
      setError(parsed.reason === 'prefix' ? t('sps.cidrErrPrefix') : t('sps.cidrErrFormat'));
      setErrorField('cidr');
      cidrRef.current?.focus();
      return;
    }

    if (hasDuplicateCidr(draft, parsed.cidr)) {
      setError(t('sps.cidrErrDuplicate'));
      setErrorField('cidr');
      cidrRef.current?.focus();
      return;
    }

    if (hasOverlapCidr(draft, parsed.cidr)) {
      setError(t('sps.cidrErrOverlap'));
      setErrorField('cidr');
      cidrRef.current?.focus();
      return;
    }

    setDraft((current) => [
      ...current,
      { country: countryCode, cidr: parsed.cidr, label: label.trim().slice(0, 200) },
    ]);
    setCidr('');
    setLabel('');
    setError(null);
    setErrorField(null);
    cidrRef.current?.focus();
  };

  const removeRule = (index: number) => {
    setDraft((current) => current.filter((_, ruleIndex) => ruleIndex !== index));
    setError(null);
    setErrorField(null);
  };

  const save = async () => {
    if (savingRef.current) return;
    if (draft.length === 0) {
      setError(t('sps.cidrErrEmpty'));
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(draft.map((rule) => ({ ...rule })));
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('sps.cidrErrSave'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={t('sps.cidrTitle')} onClose={requestClose} size="lg">
      <div className="sps-cidr-dialog">
        <p className="sps-cidr-dialog__intro">{t('sps.cidrSub')}</p>

        <section className="sps-cidr-dialog__section" aria-labelledby="sps-cidr-existing">
          <h4 id="sps-cidr-existing" className="sps-cidr-dialog__heading">
            {t('sps.cidrExisting')}
          </h4>
          {draft.length === 0 ? (
            <p className="sps-cidr-dialog__empty">{t('sps.cidrEmpty')}</p>
          ) : (
            <ul className="sps-cidr-dialog__list">
              {draft.map((rule, index) => (
                <li className="sps-cidr-dialog__rule" key={`${rule.cidr}-${index}`}>
                  <IconCheckCircle className="icon--sm sps-cidr__icon" />
                  <div className="sps-cidr-dialog__rule-main">
                    <span className="sps-cidr-dialog__rule-cidr">
                      {rule.country} / {rule.cidr}
                    </span>
                    {rule.label ? (
                      <span className="sps-cidr-dialog__rule-meta">{rule.label}</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="sps-cidr-dialog__remove"
                    aria-label={`${t('sps.cidrRemove')} ${rule.cidr}`}
                    onClick={() => removeRule(index)}
                    disabled={saving}
                  >
                    <IconTrash className="icon--sm" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <form className="sps-cidr-dialog__form" onSubmit={addRule} noValidate>
          <div className="sps-cidr-dialog__grid">
            <div className="sps-cidr-dialog__field">
              <label htmlFor="sps-cidr-country">{t('sps.cidrCountry')}</label>
              <input
                ref={countryRef}
                id="sps-cidr-country"
                data-autofocus
                type="text"
                maxLength={2}
                value={country}
                placeholder={t('sps.cidrCountryPh')}
                onChange={(event) => setCountry(event.target.value.toUpperCase())}
                aria-invalid={errorField === 'country'}
                disabled={saving}
                required
              />
            </div>

            <div className="sps-cidr-dialog__field">
              <label htmlFor="sps-cidr-network">{t('sps.cidrNetwork')}</label>
              <input
                ref={cidrRef}
                id="sps-cidr-network"
                type="text"
                value={cidr}
                placeholder={t('sps.cidrNetworkPh')}
                onChange={(event) => setCidr(event.target.value)}
                aria-invalid={errorField === 'cidr'}
                disabled={saving}
                required
              />
            </div>

            <div className="sps-cidr-dialog__field">
              <label htmlFor="sps-cidr-label">{t('sps.cidrLabel')}</label>
              <input
                id="sps-cidr-label"
                type="text"
                maxLength={200}
                value={label}
                placeholder={t('sps.cidrLabelPh')}
                onChange={(event) => setLabel(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <button type="submit" className="sps-cidr-dialog__add" disabled={saving}>
            <IconPlus className="icon--sm" />
            <span>{t('sps.cidrAddToList')}</span>
          </button>
        </form>

        {error ? (
          <div className="sps-cidr-dialog__error" role="alert">
            <IconAlert className="icon--sm" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="sps-cidr-dialog__foot">
          <button
            type="button"
            className="sps-cidr-dialog__btn"
            onClick={requestClose}
            disabled={saving}
          >
            {t('sps.cidrCancel')}
          </button>
          <button
            type="button"
            className="sps-cidr-dialog__btn sps-cidr-dialog__btn--primary"
            onClick={() => void save()}
            disabled={saving || !dirty || draft.length === 0}
          >
            <IconCheckCircle className="icon--sm" />
            <span>{saving ? t('sps.cidrSaving') : t('sps.cidrSave')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
