import type { ReminderAttachment } from '../types/reminder';

export const MAX_REMINDER_ATTACHMENTS = 5;
export const MAX_PDF_ATTACHMENT_SIZE = 10 * 1024 * 1024;

export function getAttachmentValidationError(
  currentCount: number,
  attachment: Pick<ReminderAttachment, 'type' | 'size'>,
): string | null {
  if (currentCount >= MAX_REMINDER_ATTACHMENTS) {
    return `A reminder can have up to ${MAX_REMINDER_ATTACHMENTS} attachments.`;
  }
  if (attachment.type === 'pdf' && attachment.size > MAX_PDF_ATTACHMENT_SIZE) {
    return 'PDF files must be 10 MB or smaller.';
  }
  return null;
}

export function getReminderAttachmentsValidationError(
  attachments: ReminderAttachment[],
): string | null {
  if (attachments.length > MAX_REMINDER_ATTACHMENTS) {
    return `A reminder can have up to ${MAX_REMINDER_ATTACHMENTS} attachments.`;
  }
  if (attachments.some((attachment) =>
    attachment.type === 'pdf' && attachment.size > MAX_PDF_ATTACHMENT_SIZE
  )) {
    return 'PDF files must be 10 MB or smaller.';
  }
  return null;
}

export function getRemovedReminderAttachments(
  previous: ReminderAttachment[],
  current: ReminderAttachment[],
): ReminderAttachment[] {
  const currentIds = new Set(current.map((attachment) => attachment.id));
  return previous.filter((attachment) => !currentIds.has(attachment.id));
}

export function getNewReminderAttachments(
  previous: ReminderAttachment[],
  current: ReminderAttachment[],
): ReminderAttachment[] {
  const previousIds = new Set(previous.map((attachment) => attachment.id));
  return current.filter((attachment) => !previousIds.has(attachment.id));
}

export async function deleteAttachmentFiles(
  attachments: ReminderAttachment[],
  deleteFile: (uri: string) => Promise<void>,
): Promise<string[]> {
  const failedNames: string[] = [];

  for (const attachment of attachments) {
    try {
      await deleteFile(attachment.uri);
    } catch {
      failedNames.push(attachment.name);
    }
  }

  return failedNames;
}

export function formatAttachmentSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
