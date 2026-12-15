import { useI18n } from '@/shared/hooks/useI18n';
import { Modal } from './Modal';
import { IconAlert, IconTrash } from './Icons';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  if (!open) return null;
  return (
    <Modal open={open} title={title} onClose={onCancel} size="sm">
      <div className="flex-center">
        <div className="confirm__icon">
          <IconAlert className="icon--lg" />
        </div>
        <p className="confirm__message">{message}</p>
        <div className="confirm__actions">
          <button className="btn btn--secondary" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button className="btn btn--danger" onClick={onConfirm}>
            <IconTrash className="icon--sm" />
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
