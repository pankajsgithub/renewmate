import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  REMINDER_CATEGORIES,
  OTT_BILLING_CYCLES,
  type Reminder,
  type ReminderAttachment,
  type ReminderCategory,
  type OttBillingCycle,
} from '../types/reminder.ts';

export const REMINDER_STORAGE_KEY = '@renewmate/reminders';

interface StoredReminder {
  id: string;
  title: string;
  category: ReminderCategory;
  expiryDate: string;
  notes?: string;
  completed?: boolean;
  serviceName?: unknown;
  planName?: unknown;
  subscriptionAmount?: unknown;
  billingCycle?: unknown;
  attachments?: unknown;
}

function isReminderCategory(value: unknown): value is ReminderCategory {
  return (
    typeof value === 'string' &&
    REMINDER_CATEGORIES.includes(value as ReminderCategory)
  );
}

function isOttBillingCycle(value: unknown): value is OttBillingCycle {
  return (
    typeof value === 'string' &&
    OTT_BILLING_CYCLES.includes(value as OttBillingCycle)
  );
}

function isReminderAttachment(value: unknown): value is ReminderAttachment {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const attachment = value as Partial<ReminderAttachment>;
  return (
    typeof attachment.id === 'string' &&
    attachment.id.length > 0 &&
    typeof attachment.name === 'string' &&
    attachment.name.length > 0 &&
    (attachment.type === 'image' || attachment.type === 'pdf') &&
    typeof attachment.mimeType === 'string' &&
    typeof attachment.uri === 'string' &&
    attachment.uri.length > 0 &&
    typeof attachment.size === 'number' &&
    Number.isFinite(attachment.size) &&
    attachment.size >= 0
  );
}

function isValidStoredReminder(value: unknown): value is StoredReminder {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const reminder = value as Partial<StoredReminder>;
  const expiryDate = typeof reminder.expiryDate === 'string'
    ? new Date(reminder.expiryDate)
    : null;

  return (
    typeof reminder.id === 'string' &&
    reminder.id.length > 0 &&
    typeof reminder.title === 'string' &&
    reminder.title.trim().length > 0 &&
    isReminderCategory(reminder.category) &&
    expiryDate !== null &&
    !Number.isNaN(expiryDate.getTime()) &&
    (reminder.notes === undefined || typeof reminder.notes === 'string') &&
    (reminder.completed === undefined || typeof reminder.completed === 'boolean')
  );
}

export async function saveReminders(reminders: Reminder[]): Promise<void> {
  const storedReminders: StoredReminder[] = reminders.map((reminder) => ({
    id: reminder.id,
    title: reminder.title,
    category: reminder.category,
    expiryDate: reminder.expiryDate.toISOString(),
    ...(reminder.notes ? { notes: reminder.notes } : {}),
    ...(reminder.completed ? { completed: true } : {}),
    ...(reminder.serviceName ? { serviceName: reminder.serviceName } : {}),
    ...(reminder.planName ? { planName: reminder.planName } : {}),
    ...(reminder.subscriptionAmount ? { subscriptionAmount: reminder.subscriptionAmount } : {}),
    ...(reminder.billingCycle ? { billingCycle: reminder.billingCycle } : {}),
    ...(reminder.attachments?.length
      ? {
          attachments: reminder.attachments.map((attachment) => ({
            id: attachment.id,
            name: attachment.name,
            type: attachment.type,
            mimeType: attachment.mimeType,
            size: attachment.size,
            uri: attachment.uri,
          })),
        }
      : {}),
  }));

  await AsyncStorage.setItem(
    REMINDER_STORAGE_KEY,
    JSON.stringify(storedReminders),
  );
}

export async function loadReminders(): Promise<Reminder[]> {
  const storedValue = await AsyncStorage.getItem(REMINDER_STORAGE_KEY);

  if (storedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('Saved reminders could not be read because the stored data is invalid.');
  }

  if (!Array.isArray(parsedValue)) {
    throw new Error('Saved reminders could not be read because the stored data is invalid.');
  }

  return parsedValue
    .filter(isValidStoredReminder)
    .map((reminder) => ({
      id: reminder.id,
      title: reminder.title,
      category: reminder.category,
      expiryDate: new Date(reminder.expiryDate),
      ...(reminder.notes ? { notes: reminder.notes } : {}),
      ...(reminder.completed ? { completed: true } : {}),
      ...(typeof reminder.serviceName === 'string' && reminder.serviceName
        ? { serviceName: reminder.serviceName }
        : {}),
      ...(typeof reminder.planName === 'string' && reminder.planName
        ? { planName: reminder.planName }
        : {}),
      ...(typeof reminder.subscriptionAmount === 'string' && reminder.subscriptionAmount
        ? { subscriptionAmount: reminder.subscriptionAmount }
        : {}),
      ...(isOttBillingCycle(reminder.billingCycle)
        ? { billingCycle: reminder.billingCycle }
        : {}),
      ...(Array.isArray(reminder.attachments)
        ? { attachments: reminder.attachments.filter(isReminderAttachment) }
        : {}),
    }));
}
