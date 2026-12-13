import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AddReminderScreen from './src/components/AddReminderScreen';
import {
  configureNotifications,
  reconcileReminderNotifications,
  scheduleTestNotification,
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

export default function App() {
  const [screen, setScreen] = useState<'dashboard' | 'add' | 'edit'>('dashboard');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [storageReadFailed, setStorageReadFailed] = useState(false);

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
      <View style={styles.loadingScreen}>
        <StatusBar style="auto" />
        <ActivityIndicator size="large" color="#345A50" />
        <Text style={styles.loadingText}>Loading your reminders…</Text>
      </View>
    );
  }

  const reminderStates = getReminderStates(reminders);
  const upcomingCount = reminderStates.upcomingCount;
  const overdueCount = reminderStates.overdueCount;
  const completedCount = reminderStates.completedCount;

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>R</Text>
            </View>
            <View>
              <Text style={styles.brandName}>RenewMate</Text>
              <Text style={styles.brandCaption}>SUBSCRIPTION CARE</Text>
            </View>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>M</Text>
          </View>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.eyebrow}>YOUR MONEY, IN THE KNOW</Text>
          <Text style={styles.greeting}>Good morning,</Text>
          <Text style={styles.headline}>Maya.</Text>
          <Text style={styles.welcomeCopy}>
            Keep every renewal on your terms.
          </Text>
        </View>

        {storageReadFailed ? (
          <View style={styles.storageErrorBanner}>
            <Text style={styles.storageErrorText}>
              Saved reminders could not be loaded. New reminders are paused until loading succeeds.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadSavedReminders()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.addButtonPressed]}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.summary}>
          <SummaryCard label="TOTAL" value={String(reminders.length)} tone="ink" />
          <SummaryCard label="UPCOMING" value={String(upcomingCount)} tone="green" />
          <SummaryCard label="OVERDUE" value={String(overdueCount)} tone="coral" />
          <SummaryCard label="COMPLETED" value={String(completedCount)} tone="ink" />
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Your reminders</Text>
          <View style={styles.sectionActions}>
            {reminders.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add reminder"
                onPress={openAddReminder}
                style={({ pressed }) => [styles.sectionAddButton, pressed && styles.addButtonPressed]}
              >
                <Text style={styles.sectionAddText}>+ Add</Text>
              </Pressable>
            ) : null}
            <Text style={styles.sectionCount}>{reminders.length} ACTIVE</Text>
          </View>
        </View>

        {reminders.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyArtwork}>
              <View style={styles.artworkHalo} />
              <View style={styles.artworkPage}>
                <View style={styles.artworkFold} />
                <View style={styles.artworkLineLong} />
                <View style={styles.artworkLineShort} />
                <View style={styles.artworkCheck}>
                  <Text style={styles.artworkCheckText}>+</Text>
                </View>
              </View>
              <View style={styles.artworkDot} />
            </View>
            <Text style={styles.emptyTitle}>A little more breathing room.</Text>
            <Text style={styles.emptyCopy}>
              No reminders yet. Add a subscription and we’ll help you stay ahead of
              its next renewal.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={openAddReminder}
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.addButtonPressed,
              ]}
            >
              <Text style={styles.addButtonIcon}>+</Text>
              <Text style={styles.addButtonText}>Add Your First Reminder</Text>
            </Pressable>
            <Text style={styles.emptyFootnote}>YOUR NEXT RENEWAL, NO SURPRISES</Text>
          </View>
        ) : (
          <View style={styles.reminderList}>
            {reminders.map((reminder) => (
              <View key={reminder.id} style={styles.reminderItem}>
                <View style={styles.reminderTopRow}>
                  <View style={styles.reminderDetails}>
                    <Text style={styles.reminderTitle} numberOfLines={2}>
                      {reminder.title}
                    </Text>

                    <Text style={styles.reminderMeta}>
                      {reminder.category}
                    </Text>

                    {reminder.notes ? (
                      <Text style={styles.reminderNotes} numberOfLines={2}>
                        {reminder.notes}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.reminderSide}>
                    <Text style={styles.reminderDate}>
                      {new Intl.DateTimeFormat('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }).format(reminder.expiryDate)}
                    </Text>

                    <Text style={styles.reminderState}>
                      {reminder.completed
                        ? 'COMPLETED'
                        : reminder.expiryDate < new Date()
                          ? 'OVERDUE'
                          : 'UPCOMING'}
                    </Text>
                  </View>
                </View>

                <View style={styles.reminderActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openEditReminder(reminder)}
                    style={styles.reminderAction}
                  >
                    <Text style={styles.reminderActionText}>Edit</Text>
                  </Pressable>

                  {!reminder.completed && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void markReminderCompleted(reminder)}
                      style={styles.reminderAction}
                    >
                      <Text style={styles.reminderActionText}>Complete</Text>
                    </Pressable>
                  )}

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => confirmDeleteReminder(reminder)}
                    style={styles.reminderAction}
                  >
                    <Text style={[styles.reminderActionText, styles.deleteActionText]}>
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {__DEV__ ? (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              try {
                await scheduleTestNotification();
                Alert.alert(
                  'Test notification scheduled',
                  'The notification should appear in approximately 10 seconds.',
                );
              } catch (error) {
                Alert.alert(
                  'Test notification unavailable',
                  error instanceof Error
                    ? error.message
                    : 'Check notification permissions and try again.',
                );
              }
            }}
            style={({ pressed }) => [
              styles.testNotificationButton,
              pressed && styles.addButtonPressed,
            ]}
          >
            <Text style={styles.testNotificationText}>Send Test Notification (10 sec)</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'ink' | 'green' | 'coral';
}) {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIndicator, styles[`${tone}Indicator`]]} />
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, styles[`${tone}Value`]]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7F2',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 38,
    paddingBottom: 30,
  },

  welcome: {
    marginTop: 30,
    marginBottom: 22,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#173C35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: '#F2D77B',
    fontSize: 22,
    fontWeight: '700',
  },
  brandName: {
    color: '#19332F',
    fontSize: 17,
    fontWeight: '700',
  },
  brandCaption: {
    color: '#7D8B83',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 3,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8C6AE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#533A2B',
    fontSize: 15,
    fontWeight: '700',
  },
  eyebrow: {
    color: '#53756A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 13,
  },
  greeting: {
    color: '#233D37',
    fontSize: 25,
    fontWeight: '400',
    lineHeight: 31,
  },
  headline: {
    color: '#19332F',
    fontSize: 42,
    fontWeight: '700',
    lineHeight: 47,
  },
  welcomeCopy: {
    color: '#738078',
    fontSize: 14,
    marginTop: 9,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryCard: {
    width: '47%',
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    minHeight: 92,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E9EDE7',
  },
  summaryIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginBottom: 9,
  },
  inkIndicator: {
    backgroundColor: '#345A50',
  },
  greenIndicator: {
    backgroundColor: '#7DAE81',
  },
  coralIndicator: {
    backgroundColor: '#D98168',
  },
  summaryLabel: {
    color: '#7E8982',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 31,
    marginTop: 2,
  },
  inkValue: {
    color: '#19332F',
  },
  greenValue: {
    color: '#54865A',
  },
  coralValue: {
    color: '#C76D55',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#19332F',
    fontSize: 19,
    fontWeight: '700',
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionAddButton: {
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: '#E9F0E7',
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionAddText: {
    color: '#4F685E',
    fontSize: 11,
    fontWeight: '700',
  },
  sectionCount: {
    color: '#7C8980',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9EDE7',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 21,
  },
  emptyArtwork: {
    width: 114,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  artworkHalo: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#EEF4E9',
  },
  artworkPage: {
    width: 54,
    height: 68,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D7',
    paddingTop: 22,
    paddingHorizontal: 10,
    gap: 6,
    transform: [{ rotate: '-6deg' }],
  },
  artworkFold: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 15,
    height: 15,
    borderBottomLeftRadius: 5,
    backgroundColor: '#E8EFE3',
  },
  artworkLineLong: {
    width: 31,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D8E4D7',
  },
  artworkLineShort: {
    width: 23,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E7ECE5',
  },
  artworkCheck: {
    position: 'absolute',
    right: -14,
    bottom: -7,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#D8785F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkCheckText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '400',
    lineHeight: 23,
  },
  artworkDot: {
    position: 'absolute',
    right: 10,
    top: 17,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E6C86A',
  },
  emptyTitle: {
    color: '#19332F',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyCopy: {
    color: '#77837B',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 285,
  },
  addButton: {
    minHeight: 50,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#D8785F',
    borderRadius: 7,
    marginTop: 20,
    paddingHorizontal: 14,
  },
  addButtonPressed: {
    opacity: 0.82,
  },
  addButtonIcon: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '400',
    lineHeight: 26,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyFootnote: {
    color: '#A0AAA1',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center',
    marginTop: 17,
  },
  reminderList: {
    gap: 10,
  },
  reminderItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E9EDE7',
    padding: 16,
    gap: 14,
  },
  reminderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },

  reminderDetails: {
    flex: 1,
    minWidth: 0,
  },
  reminderSide: {
    width: 105,
    alignItems: 'flex-end',
  },

  reminderTitle: {
    color: '#19332F',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  reminderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#EDF0EB',
    paddingTop: 10,
  },

  reminderAction: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  reminderActionText: {
    color: '#345A50',
    fontSize: 12,
    fontWeight: '700',
  },
  reminderIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#7DAE81',
    marginTop: 5,
    marginRight: 11,
  },
  completedIndicator: {
    backgroundColor: '#668078',
  },
  overdueIndicator: {
    backgroundColor: '#C76D55',
  },
  reminderMeta: {
    color: '#668078',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  reminderNotes: {
    color: '#7C8980',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  reminderDate: {
    color: '#C76D55',
    fontSize: 11,
    fontWeight: '700',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#F5F7F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#738078',
    fontSize: 14,
    marginTop: 12,
  },
  storageErrorBanner: {
    backgroundColor: '#FFF7F3',
    borderWidth: 1,
    borderColor: '#EBCDBF',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  storageErrorText: {
    color: '#8A5747',
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 36,
    borderRadius: 6,
    backgroundColor: '#D8785F',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  testNotificationButton: {
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: '#E1F5FE',
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  testNotificationText: {
    color: '#01579B',
    fontSize: 14,
    fontWeight: '700',
  },

  reminderState: {
    color: '#668078',
    fontSize: 9,
    fontWeight: '800',
    marginTop: 5,
  },
  deleteActionText: {
    color: '#C76D55',
  },
});
