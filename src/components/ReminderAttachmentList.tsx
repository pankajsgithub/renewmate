import { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { formatAttachmentSize } from '../services/reminderAttachmentUtils';
import { openReminderAttachment } from '../services/reminderAttachments';
import type { ReminderAttachment } from '../types/reminder';

interface ReminderAttachmentListProps {
  attachments: ReminderAttachment[];
  onRemove?: (attachment: ReminderAttachment) => void;
}

export default function ReminderAttachmentList({
  attachments,
  onRemove,
}: ReminderAttachmentListProps) {
  if (attachments.length === 0) {
    return null;
  }

  return (
    <View style={styles.list}>
      {attachments.map((attachment) => (
        <AttachmentRow
          key={attachment.id}
          attachment={attachment}
          onRemove={onRemove}
        />
      ))}
    </View>
  );
}

function AttachmentRow({
  attachment,
  onRemove,
}: {
  attachment: ReminderAttachment;
  onRemove?: (attachment: ReminderAttachment) => void;
}) {
  const [previewUnavailable, setPreviewUnavailable] = useState(false);

  const handleOpen = async () => {
    try {
      await openReminderAttachment(attachment);
    } catch (error) {
      Alert.alert(
        'Could not open attachment',
        error instanceof Error ? error.message : 'The attachment is unavailable.',
      );
    }
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${attachment.name}, ${attachment.type}, ${formatAttachmentSize(attachment.size)}`}
        onPress={() => void handleOpen()}
        style={({ pressed }) => [styles.openButton, pressed && styles.pressed]}
      >
        {attachment.type === 'image' && !previewUnavailable ? (
          <Image
            source={{ uri: attachment.uri }}
            style={styles.preview}
            resizeMode="cover"
            onError={() => setPreviewUnavailable(true)}
          />
        ) : (
          <View style={styles.fileIcon}>
            <Text style={styles.fileIconText}>
              {attachment.type === 'pdf' ? 'PDF' : 'IMG'}
            </Text>
          </View>
        )}
        <View style={styles.details}>
          <Text style={styles.name} numberOfLines={1}>{attachment.name}</Text>
          <Text style={styles.meta}>
            {attachment.type === 'pdf' ? 'PDF' : 'Image'} · {formatAttachmentSize(attachment.size)}
          </Text>
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${attachment.name}`}
          onPress={() => onRemove(attachment)}
          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
        >
          <Text style={styles.removeText}>Remove</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 10 },
  row: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5EBE4',
    borderRadius: 7,
    padding: 8,
    backgroundColor: '#FCFDFC',
  },
  openButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: { opacity: 0.72 },
  preview: { width: 48, height: 48, borderRadius: 5, backgroundColor: '#EEF2ED' },
  fileIcon: {
    width: 48,
    height: 48,
    borderRadius: 5,
    backgroundColor: '#EEF2ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIconText: { color: '#53756A', fontSize: 11, fontWeight: '800' },
  details: { flex: 1, minWidth: 0, marginLeft: 10 },
  name: { color: '#19332F', fontSize: 13, fontWeight: '600' },
  meta: { color: '#7C8980', fontSize: 11, marginTop: 4 },
  removeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  removeText: { color: '#C76D55', fontSize: 12, fontWeight: '700' },
});
