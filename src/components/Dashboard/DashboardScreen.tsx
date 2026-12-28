import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { scheduleTestNotification } from '../../services/reminderNotifications';
import type { Reminder } from '../../types/reminder';
import ReminderAttachmentList from '../ReminderAttachmentList';
import styles from './Dashboard.styles';

interface DashboardScreenProps {
  greeting: string;
  reminders: Reminder[];
  upcomingCount: number;
  overdueCount: number;
  completedCount: number;
  storageReadFailed: boolean;
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (reminder: Reminder) => void;
  onComplete: (reminder: Reminder) => void;
  onDelete: (reminder: Reminder) => void;
}

export default function DashboardScreen({
  greeting,
  reminders,
  upcomingCount,
  overdueCount,
  completedCount,
  storageReadFailed,
  onRetry,
  onAdd,
  onEdit,
  onComplete,
  onDelete,
}: DashboardScreenProps) {
  const [expandedReminderId, setExpandedReminderId] = useState<string | null>(null);

  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />

      <View style={styles.fixedContent}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image
              source={require('../../../assets/android-icon-foreground.png')}
              style={styles.brandMark}
              resizeMode="contain"
              accessibilityLabel="Yaadly logo"
            />
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>Yaadly</Text>
              <View style={styles.brandCaptionRow}>
                <View style={styles.brandAccent} />
                <Text style={styles.brandCaption}>NEVER MISS WHAT MATTERS</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.eyebrow}>YOUR LIFE, IN THE KNOW</Text>
          <Text style={styles.greeting}>{greeting}!</Text>
          <Text style={styles.welcomeCopy}>
            Keep every important date on your terms.
          </Text>
        </View>

        {storageReadFailed ? (
          <View style={styles.storageErrorBanner}>
            <Text style={styles.storageErrorText}>
              Saved reminders could not be loaded. New reminders are paused until loading succeeds.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void onRetry()}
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
                onPress={onAdd}
                style={({ pressed }) => [styles.sectionAddButton, pressed && styles.addButtonPressed]}
              >
                <Text style={styles.sectionAddText}>+ Add</Text>
              </Pressable>
            ) : null}
            <Text style={styles.sectionCount}>{reminders.length} ACTIVE</Text>
          </View>
        </View>
      </View>

      {reminders.length === 0 ? (
        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.emptyScrollContent}
          showsVerticalScrollIndicator={false}
        >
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
              onPress={onAdd}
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
      ) : (
        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.listScrollContent}
          showsVerticalScrollIndicator
        >
          <View style={styles.reminderList}>
            {reminders.map((reminder) => {
              const isExpanded = expandedReminderId === reminder.id;
              const formattedDate = new Intl.DateTimeFormat('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }).format(reminder.expiryDate);
              const isOverdue = !reminder.completed && reminder.expiryDate < new Date();
              const dateBadgeStyle = reminder.completed
                ? styles.completedDateBadge
                : isOverdue
                  ? styles.overdueDateBadge
                  : styles.upcomingDateBadge;
              const dateTextStyle = reminder.completed
                ? styles.completedDateText
                : isOverdue
                  ? styles.overdueDateText
                  : styles.upcomingDateText;
              const statusLabel = reminder.completed
                ? 'COMPLETED'
                : isOverdue
                  ? 'OVERDUE'
                  : 'UPCOMING';
              const statusBadgeStyle = reminder.completed
                ? styles.completedStatusBadge
                : isOverdue
                  ? styles.overdueStatusBadge
                  : styles.upcomingStatusBadge;
              const statusTextStyle = reminder.completed
                ? styles.completedStatusText
                : isOverdue
                  ? styles.overdueStatusText
                  : styles.upcomingStatusText;
              const reminderRowStyle = reminder.completed
                ? styles.completedReminderRow
                : isOverdue
                  ? styles.overdueReminderRow
                  : styles.upcomingReminderRow;

              return (
                <View key={reminder.id} style={[styles.reminderItem, reminderRowStyle]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isExpanded }}
                    accessibilityLabel={`${reminder.title}, ${reminder.category}, due ${formattedDate}. ${isExpanded ? 'Collapse details' : 'Expand details'}`}
                    accessibilityHint="Tap to show or hide reminder details."
                    onPress={() => setExpandedReminderId(isExpanded ? null : reminder.id)}
                    style={({ pressed }) => [styles.reminderSummary, pressed && styles.reminderPressed]}
                  >
                    <View style={styles.reminderSummaryText}>
                      <Text style={styles.reminderTitle} numberOfLines={2}>
                        {reminder.title}
                      </Text>
                      <Text style={styles.reminderCategory} numberOfLines={1}>
                        {reminder.category}
                      </Text>
                    </View>
                    <View style={styles.reminderTrailing}>
                      <View style={[styles.reminderDateBadge, dateBadgeStyle]}>
                        <Text style={[styles.reminderDate, dateTextStyle]}>{formattedDate}</Text>
                      </View>
                      <View style={styles.expandIndicator}>
                        <View
                          style={[
                            styles.expandIndicatorArm,
                            styles.expandIndicatorLeftArm,
                            isExpanded && styles.expandIndicatorLeftArmExpanded,
                          ]}
                        />
                        <View
                          style={[
                            styles.expandIndicatorArm,
                            styles.expandIndicatorRightArm,
                            isExpanded && styles.expandIndicatorRightArmExpanded,
                          ]}
                        />
                      </View>
                    </View>
                  </Pressable>

                  {isExpanded ? (
                    <View style={styles.reminderExpanded}>
                      <View style={styles.reminderDetailHeader}>
                        <Text style={styles.reminderMeta}>{reminder.category}</Text>
                        <View style={[styles.reminderStateBadge, statusBadgeStyle]}>
                          <Text style={[styles.reminderStateText, statusTextStyle]}>
                            {statusLabel}
                          </Text>
                        </View>
                      </View>
                      {reminder.category === 'OTT & Subscriptions' ? (
                        <View style={styles.reminderFacts}>
                          <ReminderDetailRow
                            label="Service"
                            value={reminder.serviceName ?? reminder.title}
                          />
                          {reminder.subscriptionAmount ? (
                            <ReminderDetailRow
                              label="Amount"
                              value={reminder.subscriptionAmount}
                            />
                          ) : null}
                          {reminder.billingCycle ? (
                            <ReminderDetailRow
                              label="Billing cycle"
                              value={reminder.billingCycle}
                            />
                          ) : null}
                          {reminder.planName ? (
                            <ReminderDetailRow label="Plan" value={reminder.planName} />
                          ) : null}
                        </View>
                      ) : null}
                      {reminder.attachments?.length ? (
                        <ReminderAttachmentList attachments={reminder.attachments} />
                      ) : null}

                      <View style={styles.reminderActions}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onEdit(reminder)}
                          style={({ pressed }) => [
                            styles.reminderAction,
                            pressed && styles.reminderActionPressed,
                          ]}
                        >
                          <Text style={styles.reminderActionText}>Edit</Text>
                        </Pressable>

                        {!reminder.completed ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => onComplete(reminder)}
                            style={({ pressed }) => [
                              styles.reminderAction,
                              pressed && styles.reminderActionPressed,
                            ]}
                          >
                            <Text style={styles.reminderActionText}>Complete</Text>
                          </Pressable>
                        ) : null}

                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onDelete(reminder)}
                          style={({ pressed }) => [
                            styles.reminderAction,
                            styles.deleteReminderAction,
                            pressed && styles.reminderActionPressed,
                          ]}
                        >
                          <Text style={[styles.reminderActionText, styles.deleteActionText]}>
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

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
      )}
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
      <Text style={styles.summaryLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.summaryValue, styles[`${tone}Value`]]}>{value}</Text>
    </View>
  );
}

function ReminderDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reminderFactRow}>
      <Text style={styles.reminderFactLabel}>{label}</Text>
      <Text style={styles.reminderFactValue}>{value}</Text>
    </View>
  );
}
