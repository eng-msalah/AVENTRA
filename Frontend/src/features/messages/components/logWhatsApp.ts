import type { MessageLogEntry, WhatsAppRecipient } from '@/shared/types';
import type { AppDispatch } from '@/shared/store/store';
import { logMessage } from '@/features/messages/messagesSlice';
import { generateObjectId } from '@/shared/utils/ids/mongoId';

/** Records a sent/skipped WhatsApp action into the local message log. */
export function logWhatsApp(
  dispatch: AppDispatch,
  recipient: WhatsAppRecipient,
  templateName: string,
  status: MessageLogEntry['status'],
): void {
  dispatch(
    logMessage({
      id: generateObjectId(),
      createdAt: new Date().toISOString(),
      clientName: recipient.clientName,
      phone: recipient.phone ?? recipient.rawPhone ?? '',
      templateName,
      kind: recipient.kind,
      referenceNumber: recipient.referenceNumber,
      status,
    }),
  );
}
