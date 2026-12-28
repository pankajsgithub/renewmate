import assert from 'node:assert/strict';
import test from 'node:test';
import type { Reminder, ReminderAttachment } from '../types/reminder.ts';
import {
  commitReminderAttachments,
  persistNewReminderAttachments,
  type AttachmentFileStore,
} from './reminderAttachmentLifecycle.ts';
import { deleteAttachmentFiles } from './reminderAttachmentUtils.ts';

const existingAttachment: ReminderAttachment = {
  id: 'existing',
  name: 'policy.jpg',
  type: 'image',
  mimeType: 'image/jpeg',
  size: 1200,
  uri: 'file:///documents/policy.jpg',
};

const stagedAttachment: ReminderAttachment = {
  id: 'staged',
  name: 'receipt.pdf',
  type: 'pdf',
  mimeType: 'application/pdf',
  size: 2400,
  uri: 'file:///cache/receipt.pdf',
};

const removedAttachment: ReminderAttachment = {
  id: 'removed',
  name: 'old-receipt.pdf',
  type: 'pdf',
  mimeType: 'application/pdf',
  size: 800,
  uri: 'file:///documents/old-receipt.pdf',
};

const reminder: Reminder = {
  id: 'reminder-1',
  title: 'Insurance',
  category: 'Vehicle Insurance',
  expiryDate: new Date('2027-01-01T00:00:00.000Z'),
  attachments: [existingAttachment, stagedAttachment],
};

const previousReminder: Reminder = {
  ...reminder,
  attachments: [existingAttachment, removedAttachment],
};

function createFileStore(initialFiles: Record<string, number> = {}) {
  const files = new Map(Object.entries(initialFiles));
  const events: string[] = [];
  let destinationNumber = 0;
  const fileStore: AttachmentFileStore = {
    ensureDirectory: () => {
      events.push('ensure-directory');
    },
    fileExists: (uri) => files.has(uri),
    createDestinationUri: () => `file:///documents/saved-${++destinationNumber}.pdf`,
    copyFile: async (sourceUri, destinationUri) => {
      events.push(`copy:${sourceUri}`);
      const sourceSize = files.get(sourceUri);
      if (sourceSize === undefined) {
        throw new Error('Source file is unavailable.');
      }
      files.set(destinationUri, sourceSize);
    },
    getFileSize: (uri) => files.get(uri) ?? null,
    deleteFile: async (uri) => {
      events.push(`delete:${uri}`);
      files.delete(uri);
    },
  };
  return { fileStore, files, events };
}

function deleteWithFileStore(
  files: Map<string, number>,
  events: string[],
): (attachments: ReminderAttachment[]) => Promise<string[]> {
  return (attachments) => deleteAttachmentFiles(attachments, async (uri) => {
    events.push(`delete:${uri}`);
    files.delete(uri);
  });
}

test('copies files, saves permanent metadata, then deletes removed and staged files', async () => {
  const { fileStore, files, events } = createFileStore({
    [existingAttachment.uri]: existingAttachment.size,
    [removedAttachment.uri]: removedAttachment.size,
    [stagedAttachment.uri]: stagedAttachment.size,
  });
  let savedReminder: Reminder | undefined;

  const result = await commitReminderAttachments(reminder, previousReminder, {
    persist: (attachments, previous) =>
      persistNewReminderAttachments(attachments, previous, fileStore),
    save: async (saved) => {
      events.push('save-reminder');
      savedReminder = saved;
      assert.equal(files.has(existingAttachment.uri), true);
      assert.equal(files.has(stagedAttachment.uri), true);
      return 'saved';
    },
    deleteFiles: deleteWithFileStore(files, events),
  });

  const savedUri = result.reminder.attachments?.find(({ id }) => id === stagedAttachment.id)?.uri;
  assert.equal(result.savedValue, 'saved');
  assert.equal(savedReminder?.attachments?.[0].uri, existingAttachment.uri);
  assert.notEqual(savedUri, stagedAttachment.uri);
  assert.deepEqual(events, [
    'ensure-directory',
    `copy:${stagedAttachment.uri}`,
    'save-reminder',
    `delete:${removedAttachment.uri}`,
    `delete:${stagedAttachment.uri}`,
  ]);
  assert.equal(files.has(savedUri ?? ''), true);
  assert.equal(files.has(existingAttachment.uri), true);
  assert.equal(files.has(removedAttachment.uri), false);
  assert.equal(files.has(stagedAttachment.uri), false);
  assert.deepEqual(result.cleanupFailures, []);
});

test('rolls back copied files when reminder persistence fails without deleting prior or staged files', async () => {
  const { fileStore, files, events } = createFileStore({
    [existingAttachment.uri]: existingAttachment.size,
    [removedAttachment.uri]: removedAttachment.size,
    [stagedAttachment.uri]: stagedAttachment.size,
  });

  await assert.rejects(
    commitReminderAttachments(reminder, previousReminder, {
      persist: (attachments, previous) =>
        persistNewReminderAttachments(attachments, previous, fileStore),
      save: async () => {
        events.push('save-reminder');
        throw new Error('AsyncStorage is unavailable.');
      },
      deleteFiles: deleteWithFileStore(files, events),
    }),
    /AsyncStorage is unavailable\./,
  );

  assert.deepEqual(events, [
    'ensure-directory',
    `copy:${stagedAttachment.uri}`,
    'save-reminder',
    'delete:file:///documents/saved-1.pdf',
  ]);
  assert.equal(files.has(existingAttachment.uri), true);
  assert.equal(files.has(removedAttachment.uri), true);
  assert.equal(files.has(stagedAttachment.uri), true);
  assert.equal(files.has('file:///documents/saved-1.pdf'), false);
});

test('cleans up a partial copy after a storage-full error and does not save the reminder', async () => {
  const { fileStore, files, events } = createFileStore({
    [existingAttachment.uri]: existingAttachment.size,
    [removedAttachment.uri]: removedAttachment.size,
    [stagedAttachment.uri]: stagedAttachment.size,
  });
  fileStore.copyFile = async (_sourceUri, destinationUri) => {
    files.set(destinationUri, 10);
    events.push('copy-partial');
    throw new Error('ENOSPC: no space left on device');
  };
  let saveCalled = false;

  await assert.rejects(
    commitReminderAttachments(reminder, previousReminder, {
      persist: (attachments, previous) =>
        persistNewReminderAttachments(attachments, previous, fileStore),
      save: async () => {
        saveCalled = true;
      },
      deleteFiles: deleteWithFileStore(files, events),
    }),
    /ENOSPC: no space left on device/,
  );

  assert.equal(saveCalled, false);
  assert.equal(files.has(existingAttachment.uri), true);
  assert.equal(files.has(removedAttachment.uri), true);
  assert.equal(files.has(stagedAttachment.uri), true);
  assert.equal(files.has('file:///documents/saved-1.pdf'), false);
  assert.deepEqual(events, ['ensure-directory', 'copy-partial', 'delete:file:///documents/saved-1.pdf']);
});

test('does not save when a staged source file is missing', async () => {
  const { fileStore, files } = createFileStore({
    [existingAttachment.uri]: existingAttachment.size,
    [removedAttachment.uri]: removedAttachment.size,
  });
  let saveCalled = false;

  await assert.rejects(
    commitReminderAttachments(reminder, previousReminder, {
      persist: (attachments, previous) =>
        persistNewReminderAttachments(attachments, previous, fileStore),
      save: async () => {
        saveCalled = true;
      },
      deleteFiles: deleteWithFileStore(files, []),
    }),
    /receipt\.pdf is no longer available/,
  );

  assert.equal(saveCalled, false);
  assert.equal(files.has(existingAttachment.uri), true);
  assert.equal(files.has(removedAttachment.uri), true);
});
