import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Constants from 'expo-constants';
import { Alert, Platform } from 'react-native';
import type { Reminder } from '../types/reminder';
import {
  getDesiredNotificationIdentifiers,
  isValidRenewMateNotificationData,
  NOTIFICATION_SOURCE,
  TEST_NOTIFICATION_IDENTIFIER,
} from './reminderNotificationUtils';

const NOTIFICATION_CHANNEL_ID = 'renewmate-reminders';
const PERMISSION_PROMPTED_KEY = '@renewmate/notificationPermissionPrompted';

let reconciliationQueue: Promise<void> = Promise.resolve();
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

async function reconcileNotificationsNow(reminders: Reminder[]): Promise<void> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    return;
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  await Promise.all(
    scheduled
      .filter(isRenewMateReminderNotification)
      .map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier),
      ),
  );

  const { schedules } = getDesiredNotificationIdentifiers(reminders);

  for (const schedule of schedules) {
    await Notifications.scheduleNotificationAsync({
      identifier: schedule.identifier,
      content: {
        title: 'RenewMate - Upcoming Renewal',
        body: `Your ${schedule.reminder.title} expires in ${schedule.daysBefore} days.`,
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
  }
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
      TEST_NOTIFICATION_IDENTIFIER,
    );
  } catch {
    // Scheduling can continue even if an old test identifier is not present.
  }

  await Notifications.scheduleNotificationAsync({
    identifier: TEST_NOTIFICATION_IDENTIFIER,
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
