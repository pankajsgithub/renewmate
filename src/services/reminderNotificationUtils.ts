import type { Reminder } from '../types/reminder';

export const REMINDER_DAYS_BEFORE = [30, 15, 7, 3, 1] as const;
export const NOTIFICATION_SOURCE = 'renewmate';
export const TEST_NOTIFICATION_IDENTIFIER = 'renewmate-development-test';

export function getNotificationIdentifier(reminderId: string, daysBefore: number): string {
  return `renewmate-${reminderId}-${daysBefore}`;
}

export function getNotificationDate(expiryDate: Date, daysBefore: number): Date | null {
  if (Number.isNaN(expiryDate.getTime())) {
    return null;
  }

  const notificationDate = new Date(expiryDate);
  notificationDate.setDate(notificationDate.getDate() - daysBefore);
  notificationDate.setHours(9, 0, 0, 0);
  return notificationDate;
}

export function getDesiredNotificationIdentifiers(reminders: Reminder[], now = new Date()) {
  const identifiers = new Set<string>();
  const schedules: {
    reminder: Reminder;
    daysBefore: number;
    notificationDate: Date;
    identifier: string;
  }[] = [];

  for (const reminder of reminders) {
    if (Number.isNaN(reminder.expiryDate.getTime())) {
      continue;
    }

    for (const daysBefore of REMINDER_DAYS_BEFORE) {
      const notificationDate = getNotificationDate(reminder.expiryDate, daysBefore);
      if (!notificationDate || notificationDate <= now) {
        continue;
      }

      const identifier = getNotificationIdentifier(reminder.id, daysBefore);
      identifiers.add(identifier);
      schedules.push({ reminder, daysBefore, notificationDate, identifier });
    }
  }

  return { identifiers, schedules };
}

export function isValidRenewMateNotificationData(data: unknown): data is {
  source: 'renewmate';
  reminderId: string;
  daysBefore: number;
} {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const value = data as Record<string, unknown>;
  return (
    value.source === NOTIFICATION_SOURCE &&
    typeof value.reminderId === 'string' &&
    value.reminderId.length > 0 &&
    typeof value.daysBefore === 'number' &&
    Number.isInteger(value.daysBefore)
  );
}
