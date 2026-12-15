import type { Currency, Employee, ProfitSplitMode } from '@/shared/types';
import type { FlightFormErrors, FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney } from '@/shared/utils/format';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import { NumberField, SelectField } from '@/shared/components/ui';
import type { PreviewsReady, SetField } from './types';

interface FlightProfitSplitSectionProps {
  values: FlightFormValues;
  errors: FlightFormErrors;
  activeEmployees: Employee[];
  currencies: Currency[];
  splitEnabled: boolean;
  splitSumOk: boolean;
  splitSumMessage: string;
  previewsReady: PreviewsReady;
  profit: number;
  emp1EGP: number | null;
  emp2EGP: number | null;
  emp1USD: number | null;
  emp2USD: number | null;
  set: SetField;
  clearError: (key: keyof FlightFormErrors) => void;
  handleSplitToggle: (enabled: boolean) => void;
  handleSplitMode: (mode: ProfitSplitMode) => void;
  handleSecondEmployeeChange: (employee: Employee | null) => void;
}

export function FlightProfitSplitSection({
  values,
  errors,
  activeEmployees,
  currencies,
  splitEnabled,
  splitSumOk,
  splitSumMessage,
  previewsReady,
  profit,
  emp1EGP,
  emp2EGP,
  emp1USD,
  emp2USD,
  set,
  clearError,
  handleSplitToggle,
  handleSplitMode,
  handleSecondEmployeeChange,
}: FlightProfitSplitSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('flight.section.split')}
          </h4>
          <label className="ex-form__split-toggle">
            <input
              type="checkbox"
              checked={splitEnabled}
              onChange={(e) => handleSplitToggle(e.target.checked)}
              className="ex-form__split-check"
            />
            <span className="ex-form__split-text">
              <span className="ex-form__split-title">{t('form.splitProfit')}</span>
              <span className="ex-form__split-hint">{t('form.splitProfitHint')}</span>
            </span>
          </label>

          {splitEnabled && (
            <div className="ex-form__split-panel">
              <div className="ex-form__grid">
                <EmployeeSelectField
                  label={t('form.secondEmployee')}
                  required
                  value={values.secondEmployeeId}
                  employees={activeEmployees}
                  fallbackName={values.secondEmployee}
                  allowCustom={false}
                  onChange={handleSecondEmployeeChange}
                  error={errors.secondEmployee ? t(errors.secondEmployee) : undefined}
                />
                <SelectField
                  label={t('form.splitMode')}
                  value={values.profitSplitMode}
                  onChange={(e) => handleSplitMode(e.target.value as ProfitSplitMode)}
                >
                  <option value="equal">{t('form.splitEqual')}</option>
                  <option value="manual">{t('form.splitManual')}</option>
                </SelectField>
              </div>

              {values.profitSplitMode === 'manual' && (
                <div className="ex-form__grid">
                  <NumberField
                    label={`${t('form.employee1Share')} (${values.bookedBy || '—'})`}
                    min={0}
                    max={100}
                    step="0.01"
                    value={values.employee1ProfitShare}
                    onChange={(e) => {
                      set('employee1ProfitShare', e.target.value);
                      clearError('splitSum');
                    }}
                    error={errors.employee1ProfitShare ? t(errors.employee1ProfitShare) : undefined}
                  />
                  <NumberField
                    label={`${t('form.employee2Share')} (${values.secondEmployee || '—'})`}
                    min={0}
                    max={100}
                    step="0.01"
                    value={values.employee2ProfitShare}
                    onChange={(e) => {
                      set('employee2ProfitShare', e.target.value);
                      clearError('splitSum');
                    }}
                    error={errors.employee2ProfitShare ? t(errors.employee2ProfitShare) : undefined}
                  />
                </div>
              )}

              {values.profitSplitMode === 'manual' && (
                <p
                  className={`ex-form__split-sum ${
                    splitSumOk ? 'ex-form__split-sum--ok' : 'ex-form__split-sum--warn'
                  }`}
                >
                  {splitSumOk ? '100%' : splitSumMessage}
                </p>
              )}
              {errors.splitSum && (
                <p className="ex-form__split-error">{t(errors.splitSum)}</p>
              )}

              {previewsReady && profit !== 0 && (
                <div className="ex-form__preview">
                  <p className="ex-form__preview-title">{t('form.splitPreview')}</p>
                  <div className="ex-form__grid ex-form__grid--gap-2">
                    <div>
                      <p className="ex-form__preview-emp-label">
                        {t('form.splitEmployee1')} · {values.bookedBy || '—'}
                      </p>
                      <p className="ex-form__preview-emp-main">
                        {formatMoney(emp1EGP, 'EGP', currencies)}
                      </p>
                      <p className="ex-form__preview-emp-sub">
                        {formatMoney(emp1USD, 'USD', currencies)}
                      </p>
                    </div>
                    <div>
                      <p className="ex-form__preview-emp-label">
                        {t('form.splitEmployee2')} · {values.secondEmployee || '—'}
                      </p>
                      <p className="ex-form__preview-emp-main">
                        {formatMoney(emp2EGP, 'EGP', currencies)}
                      </p>
                      <p className="ex-form__preview-emp-sub">
                        {formatMoney(emp2USD, 'USD', currencies)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
  );
}
