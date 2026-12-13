import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Alert, Platform } from 'react-native';
import type { Reminder } from '../types/reminder';

const NOTIFICATION_CHANNEL_ID = 'renewmate-reminders';
const PERMISSION_PROMPTED_KEY = '@renewmate/notificationPermissionPrompted';
const NOTIFICATION_SOURCE = 'renewmate';
const REMINDER_DAYS_BEFORE = [30, 15, 7, 3, 1] as const;

let reconciliationQueue: Promise<void> = Promise.resolve();

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function createNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
    name: 'Renewal reminders',
    description: 'Upcoming renewal reminders from RenewMate',
    importance: AndroidImportance.HIGH,
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    await createNotificationChannel();
  } catch {
    return false;
  }

  let existingPermission: Notifications.NotificationPermissionsStatus;
  try {
    existingPermission = await Notifications.getPermissionsAsync();
  } catch {
    return false;
  }
  if (existingPermission.granted) {
    return true;
  }

  let prompted: string | null = null;
  try {
    prompted = await AsyncStorage.getItem(PERMISSION_PROMPTED_KEY);
  } catch {
    prompted = null;
  }
  if (prompted === 'true' || existingPermission.status === 'denied') {
    if (prompted !== 'true') {
      await AsyncStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');
    }
    return false;
  }

  return new Promise((resolve) => {
    Alert.alert(
      'Renewal notifications',
      'RenewMate uses notifications to remind you about important renewals before they expire.',
      [
        {
          text: 'Not now',
          style: 'cancel',
          onPress: async () => {
            await AsyncStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');
            resolve(false);
          },
        },
        {
          text: 'Enable notifications',
          onPress: async () => {
            await AsyncStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');
            try {
              const permission = await Notifications.requestPermissionsAsync();
              resolve(permission.granted);
            } catch {
              resolve(false);
            }
          },
        },
      ],
      { cancelable: false },
    );
  });
}

function isRenewMateNotification(
  notification: Notifications.NotificationRequest,
): boolean {
  return notification.content.data?.source === NOTIFICATION_SOURCE;
}

function getNotificationIdentifier(reminderId: string, daysBefore: number): string {
  return `renewmate-${reminderId}-${daysBefore}`;
}

function getNotificationDate(expiryDate: Date, daysBefore: number): Date {
  const notificationDate = new Date(expiryDate);
  notificationDate.setDate(notificationDate.getDate() - daysBefore);
  notificationDate.setHours(9, 0, 0, 0);
  return notificationDate;
}

async function reconcileNotificationsNow(reminders: Reminder[]): Promise<void> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    return;
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const desiredIdentifiers = new Set<string>();
  const now = new Date();

  for (const reminder of reminders) {
    const { id: reminderId, expiryDate } = reminder;

    for (const daysBefore of REMINDER_DAYS_BEFORE) {
      const notificationDate = getNotificationDate(expiryDate, daysBefore);

      if (notificationDate <= now) {
        continue;
      }

      const identifier = getNotificationIdentifier(reminder.id, daysBefore);
      desiredIdentifiers.add(identifier);

      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: 'RenewMate - Upcoming Renewal',
          body: `Your ${reminder.title} expires in ${daysBefore} days.`,
          data: {
            source: NOTIFICATION_SOURCE,
            reminderId,
            daysBefore,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 10,
          repeats: false,
        },
      });
    }
  }

  await Promise.all(
    scheduled
      .filter(isRenewMateNotification)
      .filter((notification) => !desiredIdentifiers.has(notification.identifier))
      .map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier),
      ),
  );
}

export function reconcileReminderNotifications(reminders: Reminder[]): Promise<void> {
  const reconciliation = reconciliationQueue.then(() => reconcileNotificationsNow(reminders));
  reconciliationQueue = reconciliation.catch(() => undefined);
  return reconciliation;
}

export async function scheduleTestNotification(): Promise<void> {
  await createNotificationChannel();
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error('Notification permission was not granted.');
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(
      'renewmate-development-test',
    );
  } catch {
    // Scheduling can continue even if an old test identifier is not present.
  }

  await Notifications.scheduleNotificationAsync({
    identifier: 'renewmate-development-test',
    content: {
      title: 'RenewMate - Test Notification',
      body: 'Your RenewMate notification setup is working.',
      data: {
        source: NOTIFICATION_SOURCE,
        reminderId: 'development-test',
        daysBefore: 0,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 10,
      repeats: false,
    },
  });
}
