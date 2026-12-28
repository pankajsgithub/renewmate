import type { Reminder } from '../types/reminder';

export const REMINDER_DAYS_BEFORE = [30, 15, 7, 3, 1] as const;
export const NOTIFICATION_SOURCE = 'renewmate';
export const TEST_NOTIFICATION_IDENTIFIER = 'renewmate-development-test';

export function getReminderNotificationMessage(reminder: Reminder, daysBefore: number): string {
  if (reminder.category === 'OTT & Subscriptions') {
    return `Your ${reminder.serviceName ?? reminder.title} subscription renewal is in ${daysBefore} days.`;
  }

  return `Your ${reminder.title} expires in ${daysBefore} days.`;
}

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
    if (reminder.completed) {
      continue;
    }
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

export interface ScheduledNotificationSnapshot {
  identifier: string;
  data: unknown;
}

export interface ReconciliationPlan {
  missing: ReturnType<typeof getDesiredNotificationIdentifiers>['schedules'];
  preserveIdentifiers: string[];
  duplicateIdentifiers: string[];
  obsoleteIdentifiers: string[];
}

export function getNotificationKey(reminderId: string, daysBefore: number): string {
  return `${reminderId}:${daysBefore}`;
}

export function planNotificationReconciliation(
  schedules: ReturnType<typeof getDesiredNotificationIdentifiers>['schedules'],
  existing: ScheduledNotificationSnapshot[],
): ReconciliationPlan {
  const desiredByKey = new Map(
    schedules.map((schedule) => [
      getNotificationKey(schedule.reminder.id, schedule.daysBefore),
      schedule,
    ]),
  );

  const matchedKeys = new Set<string>();
  const preserveIdentifiers: string[] = [];
  const duplicateIdentifiers: string[] = [];
  const obsoleteIdentifiers: string[] = [];

  for (const notification of existing) {
    if (!isValidRenewMateNotificationData(notification.data)) {
      continue;
    }

    if (notification.data.reminderId === 'development-test') {
      continue;
    }

    const key = getNotificationKey(
      notification.data.reminderId,
      notification.data.daysBefore,
    );

    if (!desiredByKey.has(key)) {
      obsoleteIdentifiers.push(notification.identifier);
      continue;
    }

    if (matchedKeys.has(key)) {
      duplicateIdentifiers.push(notification.identifier);
      continue;
    }

    matchedKeys.add(key);
    preserveIdentifiers.push(notification.identifier);
  }

  const missing = schedules.filter((schedule) =>
    !matchedKeys.has(
      getNotificationKey(schedule.reminder.id, schedule.daysBefore),
    ),
  );

  return {
    missing,
    preserveIdentifiers,
    duplicateIdentifiers,
    obsoleteIdentifiers,
  };
}

export async function executeNotificationReconciliation(
  plan: ReconciliationPlan,
  scheduleMissing: (
    schedule: ReconciliationPlan['missing'][number],
  ) => Promise<void>,
  cancelIdentifier: (identifier: string) => Promise<void>,
) {
  let scheduledCount = 0;
  let failedCount = 0;
  const errorMessages: string[] = [];

  for (const schedule of plan.missing) {
    try {
      await scheduleMissing(schedule);
      scheduledCount += 1;
    } catch (error) {
      failedCount += 1;
      errorMessages.push(
        error instanceof Error ? error.message : 'Unknown notification scheduling error',
      );
    }
  }

  for (const identifier of [
    ...plan.duplicateIdentifiers,
    ...plan.obsoleteIdentifiers,
  ]) {
    try {
      await cancelIdentifier(identifier);
    } catch (error) {
      failedCount += 1;
      errorMessages.push(
        error instanceof Error ? error.message : 'Could not cancel an obsolete notification',
      );
    }
  }

  return { scheduledCount, failedCount, errorMessages };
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
