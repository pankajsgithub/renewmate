import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Constants from 'expo-constants';
import { Alert, Platform } from 'react-native';
import type { Reminder } from '../types/reminder';
import {
  getDesiredNotificationIdentifiers,
  isValidRenewMateNotificationData,
  planNotificationReconciliation,
  executeNotificationReconciliation,
  NOTIFICATION_SOURCE,
  getReminderNotificationMessage,
} from './reminderNotificationUtils';

const NOTIFICATION_CHANNEL_ID = 'renewmate-reminders';
const PERMISSION_PROMPTED_KEY = '@renewmate/notificationPermissionPrompted';

export interface ReconciliationResult {
  permissionDenied: boolean;
  scheduledCount: number;
  failedCount: number;
  errorMessages: string[];
}

let reconciliationQueue: Promise<ReconciliationResult> = Promise.resolve({
  permissionDenied: false,
  scheduledCount: 0,
  failedCount: 0,
  errorMessages: [],
});
let androidChannelCreated = false;

function isExpoGoAndroidRuntime(): boolean {
  return Platform.OS === 'android' && Constants.appOwnership === 'expo';
}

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

  if (isExpoGoAndroidRuntime()) {
    throw new Error(
      'This Expo Go version cannot create Android notification channels. Install an Android development build to enable reminder notifications.',
    );
  }

  if (androidChannelCreated) {
    return;
  }

  try {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Renewal reminders',
      description: 'Upcoming renewal reminders from RenewMate',
      importance: AndroidImportance.HIGH,
    });
    androidChannelCreated = true;
  } catch (error) {
    throw new Error(
      `Notification channel setup failed: ${error instanceof Error ? error.message : 'Unknown Android notification error'}`,
    );
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  await createNotificationChannel();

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

function isRenewMateReminderNotification(
  notification: Notifications.NotificationRequest,
): boolean {
  return (
    isValidRenewMateNotificationData(notification.content.data) &&
    notification.content.data.reminderId !== 'development-test'
  );
}

async function reconcileNotificationsNow(reminders: Reminder[]): Promise<ReconciliationResult> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    return {
      permissionDenied: true,
      scheduledCount: 0,
      failedCount: 0,
      errorMessages: [],
    };
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const { schedules } = getDesiredNotificationIdentifiers(reminders);
  const plan = planNotificationReconciliation(
    schedules,
    scheduled
      .filter(isRenewMateReminderNotification)
      .map((notification) => ({
        identifier: notification.identifier,
        data: notification.content.data,
      })),
  );

  const result = await executeNotificationReconciliation(
    plan,
    async (schedule) => {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'RenewMate - Upcoming Renewal',
          body: getReminderNotificationMessage(schedule.reminder, schedule.daysBefore),
          data: {
            source: NOTIFICATION_SOURCE,
            reminderId: schedule.reminder.id,
            daysBefore: schedule.daysBefore,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: schedule.notificationDate,
          ...(Platform.OS === 'android'
            ? { channelId: NOTIFICATION_CHANNEL_ID }
            : {}),
        },
      });
    },
    async (identifier) => {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    },
  );

  return {
    permissionDenied: false,
    ...result,
  };
}

export function reconcileReminderNotifications(reminders: Reminder[]): Promise<ReconciliationResult> {
  const reconciliation = reconciliationQueue.then(() => reconcileNotificationsNow(reminders));
  reconciliationQueue = reconciliation.catch(() => ({
    permissionDenied: false,
    scheduledCount: 0,
    failedCount: 1,
    errorMessages: ['Notification reconciliation could not complete'],
  }));
  return reconciliation;
}

export async function scheduleTestNotification(): Promise<void> {
  await createNotificationChannel();
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error('Notification permission was not granted.');
  }

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((notification) =>
          isValidRenewMateNotificationData(notification.content.data) &&
          notification.content.data.reminderId === 'development-test'
        )
        .map((notification) =>
          Notifications.cancelScheduledNotificationAsync(notification.identifier),
        ),
    );
  } catch {
    // Continue with the test notification if old test cleanup fails.
  }

  await Notifications.scheduleNotificationAsync({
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

export async function cancelNotificationsForReminder(reminderId: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const matching = scheduled.filter((notification) =>
    isValidRenewMateNotificationData(notification.content.data) &&
    notification.content.data.reminderId !== 'development-test' &&
    notification.content.data.reminderId === reminderId
  );

  await Promise.all(
    matching.map((notification) =>
      Notifications.cancelScheduledNotificationAsync(notification.identifier)
    ),
  );
}
