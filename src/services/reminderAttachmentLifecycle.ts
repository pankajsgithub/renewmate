import type { Reminder, ReminderAttachment } from '../types/reminder';
import {
  deleteAttachmentFiles,
  getNewReminderAttachments,
  getRemovedReminderAttachments,
} from './reminderAttachmentUtils.ts';

export interface PersistedReminderAttachments {
  attachments: ReminderAttachment[];
  created: ReminderAttachment[];
  staged: ReminderAttachment[];
}

export interface AttachmentFileStore {
  ensureDirectory: () => void | Promise<void>;
  fileExists: (uri: string) => boolean;
  createDestinationUri: (type: ReminderAttachment['type']) => string;
  copyFile: (sourceUri: string, destinationUri: string) => Promise<void>;
  getFileSize: (uri: string) => number | null;
  deleteFile: (uri: string) => Promise<void>;
}

export async function persistNewReminderAttachments(
  attachments: ReminderAttachment[],
  previousAttachments: ReminderAttachment[],
  fileStore: AttachmentFileStore,
): Promise<PersistedReminderAttachments> {
  const staged = getNewReminderAttachments(previousAttachments, attachments);
  if (staged.length === 0) {
    return {
      attachments: attachments.map((attachment) => ({
        ...attachment,
        uri: previousAttachments.find((previous) => previous.id === attachment.id)?.uri
          ?? attachment.uri,
      })),
      created: [],
      staged: [],
    };
  }

  const created: ReminderAttachment[] = [];
  try {
    await fileStore.ensureDirectory();
    const persisted: ReminderAttachment[] = [];

    for (const attachment of attachments) {
      const previous = previousAttachments.find((item) => item.id === attachment.id);
      if (previous) {
        persisted.push({ ...attachment, uri: previous.uri });
        continue;
      }

      if (!fileStore.fileExists(attachment.uri)) {
        throw new Error(`${attachment.name} is no longer available. Please attach it again.`);
      }

      const destinationUri = fileStore.createDestinationUri(attachment.type);
      const copiedAttachment = { ...attachment, uri: destinationUri };
      created.push(copiedAttachment);
      await fileStore.copyFile(attachment.uri, destinationUri);
      const attachmentWithSize = {
        ...copiedAttachment,
        size: fileStore.getFileSize(destinationUri) ?? attachment.size,
      };
      created[created.length - 1] = attachmentWithSize;
      persisted.push(attachmentWithSize);
    }

    return { attachments: persisted, created, staged };
  } catch (error) {
    const cleanupFailures = await deleteAttachmentFiles(created, async (uri) => {
      if (fileStore.fileExists(uri)) {
        await fileStore.deleteFile(uri);
      }
    });
    const message = error instanceof Error ? error.message : 'Attachment file storage failed.';
    if (cleanupFailures.length > 0) {
      throw new Error(
        `${message} Some partial attachment files could not be removed: ${cleanupFailures.join(', ')}.`,
      );
    }
    throw new Error(message);
  }
}

export async function commitReminderAttachments<T>(
  reminder: Reminder,
  previousReminder: Reminder | undefined,
  operations: {
    persist: (
      attachments: ReminderAttachment[],
      previousAttachments: ReminderAttachment[],
    ) => Promise<PersistedReminderAttachments>;
    save: (reminder: Reminder) => Promise<T>;
    deleteFiles: (attachments: ReminderAttachment[]) => Promise<string[]>;
  },
): Promise<{ reminder: Reminder; savedValue: T; cleanupFailures: string[] }> {
  const persisted = await operations.persist(
    reminder.attachments ?? [],
    previousReminder?.attachments ?? [],
  );
  const savedReminder: Reminder = {
    ...reminder,
    ...(persisted.attachments.length > 0
      ? { attachments: persisted.attachments }
      : { attachments: undefined }),
  };

  let savedValue: T;
  try {
    savedValue = await operations.save(savedReminder);
  } catch (error) {
    const cleanupFailures = await operations.deleteFiles(persisted.created);
    const message = error instanceof Error ? error.message : 'Reminder storage failed.';
    if (cleanupFailures.length > 0) {
      throw new Error(
        `${message} Some new attachment files could not be cleaned up: ${cleanupFailures.join(', ')}.`,
      );
    }
    throw new Error(message);
  }

  const removed = getRemovedReminderAttachments(
    previousReminder?.attachments ?? [],
    persisted.attachments,
  );
  const removedFailures = await operations.deleteFiles(removed);
  const stagedFailures = await operations.deleteFiles(persisted.staged);

  return {
    reminder: savedReminder,
    savedValue,
    cleanupFailures: [...removedFailures, ...stagedFailures],
  };
}
