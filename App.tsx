import { StatusBar } from 'expo-status-bar';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function App() {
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

        <View style={styles.summary}>
          <SummaryCard label="TOTAL" value="0" tone="ink" />
          <SummaryCard label="UPCOMING" value="0" tone="green" />
          <SummaryCard label="OVERDUE" value="0" tone="coral" />
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Your reminders</Text>
          <Text style={styles.sectionCount}>0 ACTIVE</Text>
        </View>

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
            onPress={() =>
              Alert.alert(
                'Add your first reminder',
                'Reminder setup is coming soon.',
              )
            }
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
    paddingHorizontal: 22,
    paddingTop: 58,
    paddingBottom: 36,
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
  welcome: {
    marginTop: 38,
    marginBottom: 25,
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
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    minHeight: 101,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 13,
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
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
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
    marginTop: 34,
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#19332F',
    fontSize: 19,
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
});
