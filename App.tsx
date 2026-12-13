import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Text, View } from 'react-native';
import AddReminderScreen from './src/components/AddReminderScreen';
import DashboardScreen from './src/components/Dashboard/DashboardScreen';
import {
  configureNotifications,
  reconcileReminderNotifications,
  cancelNotificationsForReminder,
} from './src/services/reminderNotifications';
import {
  completeReminder,
  createReminder,
  deleteReminder,
  getReminderStates,
  updateReminder,
} from './src/services/reminderManagement';
import { loadReminders, saveReminders } from './src/services/reminderStorage';
import { isValidRenewMateNotificationData } from './src/services/reminderNotificationUtils';
import type { Reminder } from './src/types/reminder';

function getGreeting() {
  const hour = new Date().getHours();

  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function App() {
  const [screen, setScreen] = useState<'dashboard' | 'add' | 'edit'>('dashboard');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [storageReadFailed, setStorageReadFailed] = useState(false);
  const [greeting, setGreeting] = useState(getGreeting());

  const loadSavedReminders = async () => {
    setIsLoading(true);
    setStorageReadFailed(false);

    try {
      const savedReminders = await loadReminders();
      setReminders(savedReminders);
      try {
        const notificationResult = await reconcileReminderNotifications(savedReminders);
        if (notificationResult.failedCount > 0) {
          Alert.alert(
            'Some notifications could not be updated',
            'Saved reminders are available, but a few notification schedules need attention.',
          );
        }
      } catch (error) {
        Alert.alert(
          'Notifications could not be updated',
          error instanceof Error
            ? error.message
            : 'Your saved reminders are safe, but notifications could not be scheduled.',
        );
      }
    } catch (error) {
      setStorageReadFailed(true);
      setReminders([]);
      Alert.alert(
        'Could not load reminders',
        error instanceof Error
          ? error.message
          : 'Please try again. Your saved reminders were not changed.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    configureNotifications();

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (_notification) => undefined,
    );
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (isValidRenewMateNotificationData(data)) {
          setScreen('dashboard');
        }
      },
    );

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (isValidRenewMateNotificationData(response?.notification.request.content.data)) {
        setScreen('dashboard');
      }
    });

    void loadSavedReminders();

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        setGreeting(getGreeting());
      }
    });

    return () => subscription.remove();
  }, []);

  const handleSaveReminder = async (reminder: Reminder) => {
    if (storageReadFailed) {
      Alert.alert(
        'Reminders are unavailable',
        'Retry loading saved reminders before adding a new one.',
      );
      return;
    }

    const nextReminders = screen === 'edit'
      ? updateReminder(reminders, reminder)
      : createReminder(reminders, reminder);

    try {
      await saveReminders(nextReminders);
      setReminders(nextReminders);
      setScreen('dashboard');
      setEditingReminder(null);
      try {
        if (screen === 'edit') {
          await cancelNotificationsForReminder(reminder.id);
        }
        const notificationResult = await reconcileReminderNotifications(nextReminders);
        if (notificationResult.failedCount > 0) {
          Alert.alert(
            'Reminder saved with notification issues',
            'The reminder is saved, but some notification schedules could not be updated.',
          );
        }
      } catch (error) {
        Alert.alert(
          'Reminder saved without notifications',
          error instanceof Error
            ? error.message
            : 'The reminder was saved, but notifications could not be scheduled.',
        );
      }
    } catch {
      Alert.alert(
        'Could not save reminder',
        'The reminder was not saved. Please check device storage and try again.',
      );
    }
  };

  const openAddReminder = () => {
    if (storageReadFailed) {
      Alert.alert(
        'Reminders are unavailable',
        'Retry loading saved reminders before adding a new one.',
      );
      return;
    }
    setEditingReminder(null);
    setScreen('add');
  };

  const openEditReminder = (reminder: Reminder) => {
    setEditingReminder(reminder);
    setScreen('edit');
  };

  const confirmDeleteReminder = (reminder: Reminder) => {
    Alert.alert(
      'Delete reminder?',
      `Remove ${reminder.title} and cancel its pending notifications?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const nextReminders = deleteReminder(reminders, reminder.id);
            try {
              await saveReminders(nextReminders);
              await cancelNotificationsForReminder(reminder.id);
              setReminders(nextReminders);
            } catch {
              Alert.alert('Could not delete reminder', 'Please try again.');
            }
          },
        },
      ],
    );
  };

  const markReminderCompleted = async (reminder: Reminder) => {
    const nextReminders = completeReminder(reminders, reminder.id);
    try {
      await saveReminders(nextReminders);
      await cancelNotificationsForReminder(reminder.id);
      setReminders(nextReminders);
    } catch {
      Alert.alert('Could not complete reminder', 'Please try again.');
    }
  };

  if (screen === 'add' || (screen === 'edit' && editingReminder)) {
    return (
      <>
        <StatusBar style="auto" />
        <AddReminderScreen
          key={screen === 'edit' ? editingReminder?.id : 'new-reminder'}
          onCancel={() => {
            setEditingReminder(null);
            setScreen('dashboard');
          }}
          onSave={handleSaveReminder}
          initialReminder={screen === 'edit' ? editingReminder ?? undefined : undefined}
        />
      </>
    );
  }

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F5F7F2', alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar style="auto" />
        <ActivityIndicator size="large" color="#345A50" />
        <Text style={{ color: '#738078', fontSize: 14, marginTop: 12 }}>Loading your reminders…</Text>
      </View>
    );
  }

  const reminderStates = getReminderStates(reminders);
  const upcomingCount = reminderStates.upcomingCount;
  const overdueCount = reminderStates.overdueCount;
  const completedCount = reminderStates.completedCount;

  const reminderStates = getReminderStates(reminders);

  return (
    <DashboardScreen
      greeting={greeting}
      reminders={reminders}
      upcomingCount={reminderStates.upcomingCount}
      overdueCount={reminderStates.overdueCount}
      completedCount={reminderStates.completedCount}
      storageReadFailed={storageReadFailed}
      onRetry={() => void loadSavedReminders()}
      onAdd={openAddReminder}
      onEdit={openEditReminder}
      onComplete={(reminder) => void markReminderCompleted(reminder)}
      onDelete={confirmDeleteReminder}
    />
  );
}
