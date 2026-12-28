import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { ReminderAttachment } from '../types/reminder';
import {
  deleteAttachmentFiles,
  MAX_PDF_ATTACHMENT_SIZE,
} from './reminderAttachmentUtils';
import {
  persistNewReminderAttachments as persistAttachments,
  type AttachmentFileStore,
} from './reminderAttachmentLifecycle';

const MAX_IMAGE_DIMENSION = 1600;
const JPEG_COMPRESSION_QUALITY = 0.78;

function createAttachmentId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createImageName(fileName?: string | null): string {
  const baseName = fileName?.replace(/\.[^.]+$/, '').trim() || 'image';
  return `${baseName}-${createAttachmentId()}.jpg`;
}

async function getFileSize(uri: string, fallbackSize?: number): Promise<number> {
  const size = new File(uri).size ?? fallbackSize;
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
    throw new Error('The selected file size could not be read.');
  }
  return size;
}

export async function pickReminderImage(
  source: 'camera' | 'gallery',
): Promise<ReminderAttachment | null> {
  let result: ImagePicker.ImagePickerResult;

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera permission is needed to capture an attachment.');
    }
    result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
  }

  if (result.canceled || !result.assets[0]) {
    return null;
  }

  const asset = result.assets[0];
  if (asset.width <= 0 || asset.height <= 0) {
    throw new Error('The selected image dimensions could not be read.');
  }
  const scale = Math.min(
    1,
    MAX_IMAGE_DIMENSION / asset.width,
    MAX_IMAGE_DIMENSION / asset.height,
  );
  const image = ImageManipulator.manipulate(asset.uri, {
    maxWidth: MAX_IMAGE_DIMENSION,
    maxHeight: MAX_IMAGE_DIMENSION,
  });

  if (scale < 1) {
    image.resize({
      width: Math.max(1, Math.round(asset.width * scale)),
      height: Math.max(1, Math.round(asset.height * scale)),
    });
  }

  const rendered = await image.renderAsync();
  const optimized = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: JPEG_COMPRESSION_QUALITY,
    base64: false,
  });
  const size = await getFileSize(optimized.uri);
  const id = createAttachmentId();

  return {
    id,
    name: createImageName(asset.fileName),
    type: 'image',
    mimeType: 'image/jpeg',
    size,
    uri: optimized.uri,
  };
}

export async function pickReminderPdf(): Promise<ReminderAttachment | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    base64: false,
  });

  if (result.canceled || !result.assets[0]) {
    return null;
  }

  const asset = result.assets[0];
  if (
    asset.mimeType !== 'application/pdf' &&
    !asset.name.toLowerCase().endsWith('.pdf')
  ) {
    throw new Error('Choose a PDF document.');
  }

  const size = await getFileSize(asset.uri, asset.size);
  if (size > MAX_PDF_ATTACHMENT_SIZE) {
    throw new Error('PDF files must be 10 MB or smaller.');
  }

  return {
    id: createAttachmentId(),
    name: asset.name,
    type: 'pdf',
    mimeType: 'application/pdf',
    size,
    uri: asset.uri,
  };
}

export async function persistNewReminderAttachments(
  attachments: ReminderAttachment[],
  previousAttachments: ReminderAttachment[],
): Promise<{
  attachments: ReminderAttachment[];
  created: ReminderAttachment[];
  staged: ReminderAttachment[];
}> {
  const directory = new Directory(Paths.document, 'renewmate-attachments');
  const fileStore: AttachmentFileStore = {
    ensureDirectory: () => directory.create({ idempotent: true, intermediates: true }),
    fileExists: (uri) => new File(uri).exists,
    createDestinationUri: (type) =>
      new File(
        directory,
        `${createAttachmentId()}.${type === 'pdf' ? 'pdf' : 'jpg'}`,
      ).uri,
    copyFile: async (sourceUri, destinationUri) => {
      await new File(sourceUri).copy(new File(destinationUri));
    },
    getFileSize: (uri) => new File(uri).size,
    deleteFile: async (uri) => {
      await new File(uri).delete();
    },
  };

  return persistAttachments(attachments, previousAttachments, fileStore);
}

export async function deleteReminderAttachmentFiles(
  attachments: ReminderAttachment[],
): Promise<string[]> {
  return deleteAttachmentFiles(attachments, async (uri) => {
    const file = new File(uri);
    if (file.exists) {
      await file.delete();
    }
  });
}

export async function openReminderAttachment(
  attachment: ReminderAttachment,
): Promise<void> {
  const file = new File(attachment.uri);
  if (!file.exists) {
    throw new Error(`${attachment.name} could not be found on this device.`);
  }
  if (!(await file.canPreview())) {
    throw new Error(`No app on this device can open ${attachment.name}.`);
  }

  await file.preview({
    title: attachment.name,
    mimeType: attachment.mimeType,
  });
}
