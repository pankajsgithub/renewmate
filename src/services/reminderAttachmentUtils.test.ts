import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReminderAttachment } from '../types/reminder.ts';
import {
  deleteAttachmentFiles,
  getAttachmentValidationError,
  getNewReminderAttachments,
  getRemovedReminderAttachments,
  getReminderAttachmentsValidationError,
  MAX_PDF_ATTACHMENT_SIZE,
  MAX_REMINDER_ATTACHMENTS,
} from './reminderAttachmentUtils.ts';

const image: ReminderAttachment = {
  id: 'image-1',
  name: 'policy.jpg',
  type: 'image',
  mimeType: 'image/jpeg',
  size: 1200,
  uri: 'file:///documents/policy.jpg',
};

const pdf: ReminderAttachment = {
  id: 'pdf-1',
  name: 'document.pdf',
  type: 'pdf',
  mimeType: 'application/pdf',
  size: MAX_PDF_ATTACHMENT_SIZE,
  uri: 'file:///documents/document.pdf',
};

test('attachment validation accepts the fifth item and a 10 MB PDF, rejecting values over either limit', () => {
  assert.equal(getAttachmentValidationError(MAX_REMINDER_ATTACHMENTS - 1, image), null);
  assert.equal(getAttachmentValidationError(MAX_REMINDER_ATTACHMENTS, image), 'A reminder can have up to 5 attachments.');
  assert.equal(getAttachmentValidationError(0, pdf), null);
  assert.equal(
    getAttachmentValidationError(0, { ...pdf, size: MAX_PDF_ATTACHMENT_SIZE + 1 }),
    'PDF files must be 10 MB or smaller.',
  );
  assert.equal(
    getReminderAttachmentsValidationError(Array(MAX_REMINDER_ATTACHMENTS + 1).fill(image)),
    'A reminder can have up to 5 attachments.',
  );
});

test('attachment editing identifies only newly added and removed files', () => {
  const secondImage = { ...image, id: 'image-2', name: 'registration.jpg' };
  const current = [secondImage, pdf];

  assert.deepEqual(getNewReminderAttachments([image, pdf], current), [secondImage]);
  assert.deepEqual(getRemovedReminderAttachments([image, pdf], current), [image]);
  assert.deepEqual(getRemovedReminderAttachments([image, pdf], [pdf]), [image]);
});

test('attachment deletion reports failed files while continuing cleanup', async () => {
  const attemptedUris: string[] = [];
  const failures = await deleteAttachmentFiles([image, pdf], async (uri) => {
    attemptedUris.push(uri);
    if (uri === image.uri) {
      throw new Error('device storage error');
    }
  });

  assert.deepEqual(attemptedUris, [image.uri, pdf.uri]);
  assert.deepEqual(failures, [image.name]);
});
