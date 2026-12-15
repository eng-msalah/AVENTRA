import { useEffect, useMemo, useState } from 'react';
import type { Car, CostType, OperationalCost } from '@/shared/types';
import { useAppDispatch } from '@/shared/store/hooks';
import { addOperationalCost, updateOperationalCost } from '@/features/cars/carsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  emptyCostFormValues,
  costToFormValues,
  validateCostForm,
  costFormValuesToCost,
  type OperationalCostFormValues,
} from '@/shared/utils/validation';
import { todayISO } from '@/shared/utils/format';
import {
  Modal,
  TextField,
  NumberField,
  DateField,
  SelectField,
  IconPlus,
} from '@/shared/components/ui';
import './cars.css';

const COST_TYPES: CostType[] = [
  'fuel',
  'wash',
  'toll',
  'parking',
  'maintenance',
  'other',
];

const costTypeLabel = (t: (k: string) => string, type: CostType) => t(`cost.type.${type}`);

interface CarCostFormProps {
  open: boolean;
  car: Car | null;
  editingCost: OperationalCost | null;
  onClose: () => void;
}

export function CarCostForm({ open, car, editingCost, onClose }: CarCostFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const currencies = useCurrencies();

  const [values, setValues] = useState<OperationalCostFormValues>(
    emptyCostFormValues('EGP', todayISO()),
  );
  const [errors, setErrors] = useState<{ amount?: string }>({});

  useEffect(() => {
    if (open && car) {
      setValues(editingCost ? costToFormValues(editingCost) : emptyCostFormValues('EGP', todayISO()));
      setErrors({});
    }
  }, [open, car, editingCost]);

  const set = <K extends keyof OperationalCostFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
  };

  const currencyOptions = useMemo(
    () => currencies.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>),
    [currencies],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!car) return;
    const nextErrors = validateCostForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const cost = costFormValuesToCost(values);
    if (editingCost) {
      dispatch(updateOperationalCost({ carId: car._id, cost }));
    } else {
      dispatch(addOperationalCost({ carId: car._id, cost }));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t(editingCost ? 'cars.editCost' : 'cars.addCost')}
    >
      <form onSubmit={handleSubmit} noValidate className="cr-form">
        <div className="cr-form__grid">
          <SelectField
            label={t('transfer.costType')}
            value={values.type}
            onChange={(e) => set('type', e.target.value)}
          >
            {COST_TYPES.map((type) => (
              <option key={type} value={type}>
                {costTypeLabel(t, type)}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t('transfer.costDescription')}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder={t('transfer.costDescriptionPlaceholder')}
            hint={t('common.optional')}
          />
          <NumberField
            label={t('transfer.costAmount')}
            required
            min={0}
            step="0.01"
            value={values.amount}
            onChange={(e) => set('amount', e.target.value)}
            error={errors.amount ? t(errors.amount) : undefined}
          />
          <SelectField
            label={t('transfer.currency')}
            required
            value={values.currency}
            onChange={(e) => set('currency', e.target.value)}
          >
            {currencyOptions}
          </SelectField>
          <DateField
            label={t('cars.costDate')}
            value={values.date}
            onChange={(e) => set('date', e.target.value)}
          />
        </div>

        <div className="cr-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            <IconPlus className="icon--sm" />
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
