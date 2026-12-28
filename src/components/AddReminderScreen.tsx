import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  OTT_BILLING_CYCLES,
  REMINDER_CATEGORIES,
  type Reminder,
  type ReminderCategory,
  type OttBillingCycle,
  type ReminderAttachment,
} from '../types/reminder';
import { isValidOptionalSubscriptionAmount } from '../services/reminderValidation';
import ReminderAttachmentList from './ReminderAttachmentList';
import {
  getAttachmentValidationError,
  getReminderAttachmentsValidationError,
  MAX_REMINDER_ATTACHMENTS,
} from '../services/reminderAttachmentUtils';
import {
  deleteReminderAttachmentFiles,
  pickReminderImage,
  pickReminderPdf,
} from '../services/reminderAttachments';

interface AddReminderScreenProps {
  onCancel: () => void;
  onSave: (reminder: Reminder) => Promise<void> | void;
  initialReminder?: Reminder;
}

interface FormErrors {
  title?: string;
  serviceName?: string;
  subscriptionAmount?: string;
  category?: string;
  expiryDate?: string;
}

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isPastDate(date: Date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const selected = new Date(date);
  selected.setHours(0, 0, 0, 0);
  return selected < today;
}

export default function AddReminderScreen({
  onCancel,
  onSave,
  initialReminder,
}: AddReminderScreenProps) {
  const [title, setTitle] = useState(initialReminder?.title ?? '');
  const [category, setCategory] = useState<ReminderCategory | null>(initialReminder?.category ?? null);
  const [expiryDate, setExpiryDate] = useState<Date | null>(initialReminder?.expiryDate ?? null);
  const [notes, setNotes] = useState(initialReminder?.notes ?? '');
  const [serviceName, setServiceName] = useState(
    initialReminder?.category === 'OTT & Subscriptions'
      ? initialReminder.serviceName ?? initialReminder.title
      : '',
  );
  const [planName, setPlanName] = useState(initialReminder?.planName ?? '');
  const [subscriptionAmount, setSubscriptionAmount] = useState(initialReminder?.subscriptionAmount ?? '');
  const [billingCycle, setBillingCycle] = useState<OttBillingCycle>(
    initialReminder?.billingCycle ?? 'Monthly',
  );
  const [attachments, setAttachments] = useState<ReminderAttachment[]>(
    initialReminder?.attachments ?? [],
  );
  const [attachmentError, setAttachmentError] = useState<string>();
  const [isPickingAttachment, setIsPickingAttachment] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showBillingCyclePicker, setShowBillingCyclePicker] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const minimumDate = new Date();

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: expiryDate ?? minimumDate,
        minimumDate,
        mode: 'date',
        onChange: (_event: DateTimePickerEvent, selectedDate?: Date) => {
          if (selectedDate) {
            setExpiryDate(selectedDate);
            setErrors((current) => ({ ...current, expiryDate: undefined }));
          }
        },
      });
      return;
    }
    setShowDatePicker(true);
  };

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (selectedDate) {
      setExpiryDate(selectedDate);
      setErrors((current) => ({ ...current, expiryDate: undefined }));
    }
  };

  const addAttachment = async (
    pick: () => Promise<ReminderAttachment | null>,
  ) => {
    if (attachments.length >= MAX_REMINDER_ATTACHMENTS) {
      setAttachmentError(`A reminder can have up to ${MAX_REMINDER_ATTACHMENTS} attachments.`);
      return;
    }

    setIsPickingAttachment(true);
    setAttachmentError(undefined);
    try {
      const attachment = await pick();
      if (!attachment) {
        return;
      }

      const validationError = getAttachmentValidationError(attachments.length, attachment);
      if (validationError) {
        setAttachmentError(validationError);
        return;
      }

      setAttachments((current) => [...current, attachment]);
    } catch (error) {
      setAttachmentError(
        error instanceof Error ? error.message : 'The attachment could not be added.',
      );
    } finally {
      setIsPickingAttachment(false);
    }
  };

  const removeAttachment = (attachment: ReminderAttachment) => {
    setAttachments((current) => current.filter((item) => item.id !== attachment.id));
    setAttachmentError(undefined);
    if (!initialReminder?.attachments?.some((item) => item.id === attachment.id)) {
      void deleteReminderAttachmentFiles([attachment]).then((failures) => {
        if (failures.length > 0) {
          Alert.alert(
            'Attachment removed',
            `Its temporary file could not be cleaned up: ${failures.join(', ')}.`,
          );
        }
      });
    }
  };

  const handleCancel = async () => {
    const originalIds = new Set(
      (initialReminder?.attachments ?? []).map((attachment) => attachment.id),
    );
    const stagedAttachments = attachments.filter((item) => !originalIds.has(item.id));
    const cleanupFailures = await deleteReminderAttachmentFiles(stagedAttachments);
    if (cleanupFailures.length > 0) {
      Alert.alert(
        'Attachment cleanup incomplete',
        `Some temporary files could not be removed: ${cleanupFailures.join(', ')}.`,
      );
    }
    onCancel();
  };

  const handleSave = async () => {
    const nextErrors: FormErrors = {};

    const isOtt = category === 'OTT & Subscriptions';
    const attachmentValidationError = getReminderAttachmentsValidationError(attachments);
    setAttachmentError(attachmentValidationError ?? undefined);

    if (!isOtt && !title.trim()) {
      nextErrors.title = 'Enter a reminder title.';
    }
    if (isOtt && !serviceName.trim()) {
      nextErrors.serviceName = 'Enter a service name.';
    }
    const subscriptionAmountUnchanged =
      initialReminder?.category === 'OTT & Subscriptions' &&
      subscriptionAmount === (initialReminder.subscriptionAmount ?? '');
    if (
      isOtt &&
      !subscriptionAmountUnchanged &&
      !isValidOptionalSubscriptionAmount(subscriptionAmount)
    ) {
      nextErrors.subscriptionAmount = 'Enter a valid amount greater than 0 (for example, 649.99).';
    }
    if (!category) {
      nextErrors.category = 'Select a category.';
    }
    if (!expiryDate) {
      nextErrors.expiryDate = isOtt
        ? 'Choose a next renewal date.'
        : 'Choose an expiry date.';
    } else if (isPastDate(expiryDate)) {
      nextErrors.expiryDate = isOtt
        ? 'Next renewal date cannot be in the past.'
        : 'Expiry date cannot be in the past.';
    }

    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      attachmentValidationError ||
      !category ||
      !expiryDate
    ) {
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        id: initialReminder?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: isOtt ? serviceName.trim() : title.trim(),
        category,
        expiryDate,
        notes: notes.trim() || undefined,
        ...(initialReminder?.completed ? { completed: true } : {}),
        ...(isOtt ? {
          serviceName: serviceName.trim(),
          ...(planName.trim() ? { planName: planName.trim() } : {}),
          ...(subscriptionAmount.trim() ? { subscriptionAmount: subscriptionAmount.trim() } : {}),
          billingCycle,
        } : {}),
        ...(attachments.length > 0 ? { attachments } : {}),
      });
    } catch (error) {
      Alert.alert(
        'Could not save reminder',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        pointerEvents={isSaving || isPickingAttachment ? 'none' : 'auto'}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel and return to dashboard"
            disabled={isSaving || isPickingAttachment}
            onPress={() => void handleCancel()}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>
          <View>
            <Text style={styles.eyebrow}>{initialReminder ? 'EDIT REMINDER' : 'NEW REMINDER'}</Text>
            <Text style={styles.headerTitle}>{initialReminder ? 'Edit reminder' : 'Add a reminder'}</Text>
          </View>
        </View>

        <View style={styles.formCard}>
          {category !== 'OTT & Subscriptions' ? (
            <>
              <Text style={styles.label}>Reminder title *</Text>
              <TextInput
                accessibilityLabel="Reminder title"
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  if (value.trim()) {
                    setErrors((current) => ({ ...current, title: undefined }));
                  }
                }}
                placeholder="e.g. Car insurance renewal"
                placeholderTextColor="#A4ADA6"
                style={[styles.input, errors.title && styles.inputError]}
              />
              {errors.title ? <Text style={styles.errorText}>{errors.title}</Text> : null}
            </>
          ) : null}

          <Text style={styles.label}>Category *</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select category"
            onPress={() => setShowCategoryPicker(true)}
            style={({ pressed }) => [
              styles.select,
              errors.category && styles.inputError,
              pressed && styles.pressed,
            ]}
          >
            <Text style={category ? styles.selectValue : styles.selectPlaceholder}>
              {category ?? 'Choose a category'}
            </Text>
            <Text style={styles.selectChevron}>⌄</Text>
          </Pressable>
          {errors.category ? <Text style={styles.errorText}>{errors.category}</Text> : null}

          {category === 'OTT & Subscriptions' ? (
            <>
              <Text style={styles.label}>Service name *</Text>
              <TextInput
                accessibilityLabel="Service name"
                value={serviceName}
                onChangeText={(value) => {
                  setServiceName(value);
                  if (value.trim()) {
                    setErrors((current) => ({ ...current, serviceName: undefined }));
                  }
                }}
                placeholder="e.g. Netflix"
                placeholderTextColor="#A4ADA6"
                style={[styles.input, errors.serviceName && styles.inputError]}
              />
              {errors.serviceName ? <Text style={styles.errorText}>{errors.serviceName}</Text> : null}

              <Text style={styles.label}>Plan name <Text style={styles.optional}>optional</Text></Text>
              <TextInput
                accessibilityLabel="Plan name"
                value={planName}
                onChangeText={setPlanName}
                placeholder="e.g. Premium"
                placeholderTextColor="#A4ADA6"
                style={styles.input}
              />

              <Text style={styles.label}>Subscription amount <Text style={styles.optional}>optional</Text></Text>
              <TextInput
                accessibilityLabel="Subscription amount"
                value={subscriptionAmount}
                onChangeText={(value) => {
                  setSubscriptionAmount(value);
                  if (isValidOptionalSubscriptionAmount(value)) {
                    setErrors((current) => ({ ...current, subscriptionAmount: undefined }));
                  }
                }}
                placeholder="e.g. 649"
                placeholderTextColor="#A4ADA6"
                keyboardType="decimal-pad"
                style={[styles.input, errors.subscriptionAmount && styles.inputError]}
              />
              {errors.subscriptionAmount ? (
                <Text style={styles.errorText}>{errors.subscriptionAmount}</Text>
              ) : null}

              <Text style={styles.label}>Billing cycle</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Select billing cycle"
                onPress={() => setShowBillingCyclePicker(true)}
                style={({ pressed }) => [styles.select, pressed && styles.pressed]}
              >
                <Text style={styles.selectValue}>{billingCycle}</Text>
                <Text style={styles.selectChevron}>⌄</Text>
              </Pressable>
            </>
          ) : null}

          <Text style={styles.label}>
            Attachments <Text style={styles.optional}>optional · {attachments.length}/{MAX_REMINDER_ATTACHMENTS}</Text>
          </Text>
          <View style={styles.attachmentButtons}>
            <Pressable
              accessibilityRole="button"
              disabled={isPickingAttachment}
              onPress={() => void addAttachment(() => pickReminderImage('camera'))}
              style={({ pressed }) => [
                styles.attachmentButton,
                (pressed || isPickingAttachment) && styles.pressed,
              ]}
            >
              <Text style={styles.attachmentButtonText}>Take photo</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isPickingAttachment}
              onPress={() => void addAttachment(() => pickReminderImage('gallery'))}
              style={({ pressed }) => [
                styles.attachmentButton,
                (pressed || isPickingAttachment) && styles.pressed,
              ]}
            >
              <Text style={styles.attachmentButtonText}>Choose image</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isPickingAttachment}
              onPress={() => void addAttachment(pickReminderPdf)}
              style={({ pressed }) => [
                styles.attachmentButton,
                (pressed || isPickingAttachment) && styles.pressed,
              ]}
            >
              <Text style={styles.attachmentButtonText}>Choose PDF</Text>
            </Pressable>
          </View>
          {attachmentError ? (
            <Text accessibilityRole="alert" style={styles.errorText}>{attachmentError}</Text>
          ) : null}
          <ReminderAttachmentList
            attachments={attachments}
            onRemove={removeAttachment}
          />

          <Text style={styles.label}>
            {category === 'OTT & Subscriptions' ? 'Next renewal date *' : 'Expiry date *'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={category === 'OTT & Subscriptions'
              ? 'Select next renewal date'
              : 'Select expiry date'}
            onPress={openDatePicker}
            style={({ pressed }) => [
              styles.select,
              errors.expiryDate && styles.inputError,
              pressed && styles.pressed,
            ]}
          >
            <Text style={expiryDate ? styles.selectValue : styles.selectPlaceholder}>
              {expiryDate ? formatDate(expiryDate) : 'Choose a date'}
            </Text>
            <Text style={styles.calendarIcon}>▦</Text>
          </Pressable>
          {errors.expiryDate ? (
            <Text style={styles.errorText}>{errors.expiryDate}</Text>
          ) : null}

          {showDatePicker && Platform.OS === 'ios' ? (
            <DateTimePicker
              value={expiryDate ?? minimumDate}
              mode="date"
              display="spinner"
              minimumDate={minimumDate}
              onChange={handleDateChange}
            />
          ) : null}

          <Text style={styles.label}>Notes <Text style={styles.optional}>optional</Text></Text>
          <TextInput
            accessibilityLabel="Reminder notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Add a policy number or any useful detail"
            placeholderTextColor="#A4ADA6"
            multiline
            textAlignVertical="top"
            style={styles.notesInput}
          />
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            disabled={isSaving || isPickingAttachment}
            onPress={() => void handleCancel()}
            style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isSaving || isPickingAttachment}
            onPress={handleSave}
            style={({ pressed }) => [
              styles.saveButton,
              (pressed || isSaving || isPickingAttachment) && styles.savePressed,
            ]}
          >
            <Text style={styles.saveButtonText}>
              {isSaving ? 'Saving…' : initialReminder ? 'Save Changes' : 'Save Reminder'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={showBillingCyclePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBillingCyclePicker(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close billing cycle selector"
          style={styles.modalBackdrop}
          onPress={() => setShowBillingCyclePicker(false)}
        >
          <Pressable style={styles.categorySheet} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Choose a billing cycle</Text>
            {OTT_BILLING_CYCLES.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                onPress={() => {
                  setBillingCycle(item);
                  setShowBillingCyclePicker(false);
                }}
                style={({ pressed }) => [
                  styles.categoryRow,
                  billingCycle === item && styles.categoryRowSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    billingCycle === item && styles.categoryTextSelected,
                  ]}
                >
                  {item}
                </Text>
                {billingCycle === item ? <Text style={styles.categoryCheck}>✓</Text> : null}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showCategoryPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryPicker(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close category selector"
          style={styles.modalBackdrop}
          onPress={() => setShowCategoryPicker(false)}
        >
          <Pressable style={styles.categorySheet} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Choose a category</Text>
            {REMINDER_CATEGORIES.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                onPress={() => {
                  setCategory(item);
                  setErrors((current) => ({ ...current, category: undefined }));
                  setShowCategoryPicker(false);
                }}
                style={({ pressed }) => [
                  styles.categoryRow,
                  category === item && styles.categoryRowSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    category === item && styles.categoryTextSelected,
                  ]}
                >
                  {item}
                </Text>
                {category === item ? <Text style={styles.categoryCheck}>✓</Text> : null}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F2' },
  content: { paddingHorizontal: 22, paddingTop: 58, paddingBottom: 36 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
  backButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EBE4', alignItems: 'center', justifyContent: 'center' },
  backButtonText: { color: '#19332F', fontSize: 31, lineHeight: 34, marginTop: -3 },
  pressed: { opacity: 0.72 },
  eyebrow: { color: '#53756A', fontSize: 9, fontWeight: '700', letterSpacing: 1.3, marginBottom: 3 },
  headerTitle: { color: '#19332F', fontSize: 24, fontWeight: '700' },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E9EDE7', padding: 18 },
  label: { color: '#19332F', fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 15 },
  optional: { color: '#98A39C', fontWeight: '400' },
  input: { height: 52, borderWidth: 1, borderColor: '#DDE5DD', borderRadius: 7, paddingHorizontal: 14, color: '#19332F', backgroundColor: '#FCFDFC', fontSize: 14 },
  inputError: { borderColor: '#C96F58' },
  errorText: { color: '#B85D48', fontSize: 12, marginTop: 6 },
  select: { height: 52, borderWidth: 1, borderColor: '#DDE5DD', borderRadius: 7, paddingHorizontal: 14, backgroundColor: '#FCFDFC', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectValue: { color: '#19332F', fontSize: 14 },
  selectPlaceholder: { color: '#A4ADA6', fontSize: 14 },
  selectChevron: { color: '#6D7D74', fontSize: 20, marginBottom: 8 },
  calendarIcon: { color: '#5E756C', fontSize: 16 },
  notesInput: { height: 112, borderWidth: 1, borderColor: '#DDE5DD', borderRadius: 7, paddingHorizontal: 14, paddingTop: 13, color: '#19332F', backgroundColor: '#FCFDFC', fontSize: 14 },
  attachmentButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  attachmentButton: { minHeight: 40, borderWidth: 1, borderColor: '#DDE5DD', borderRadius: 7, backgroundColor: '#FCFDFC', paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  attachmentButtonText: { color: '#345A50', fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelButton: { flex: 1, height: 52, borderRadius: 7, borderWidth: 1, borderColor: '#CCD7CF', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  cancelButtonText: { color: '#4F665E', fontSize: 14, fontWeight: '700' },
  saveButton: { flex: 1.35, height: 52, borderRadius: 7, backgroundColor: '#D8785F', alignItems: 'center', justifyContent: 'center' },
  savePressed: { opacity: 0.82 },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(25, 51, 47, 0.28)', justifyContent: 'flex-end' },
  categorySheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 28 },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#CBD4CC', alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { color: '#19332F', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  categoryRow: { minHeight: 52, borderBottomWidth: 1, borderBottomColor: '#EDF1EC', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  categoryRowSelected: { backgroundColor: '#F1F5EF', borderRadius: 7, borderBottomWidth: 0 },
  categoryText: { color: '#53665E', fontSize: 15 },
  categoryTextSelected: { color: '#19332F', fontWeight: '700' },
  categoryCheck: { color: '#54865A', fontSize: 16, fontWeight: '700' },
});
