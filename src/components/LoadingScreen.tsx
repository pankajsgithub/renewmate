import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { palette } from '../theme/colors';

export default function LoadingScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      <ActivityIndicator size="large" color={palette.primary} />
      <Text style={styles.message}>Loading your reminders…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    color: palette.muted,
    fontSize: 14,
    marginTop: 12,
  },
});
