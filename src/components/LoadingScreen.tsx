import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function LoadingScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="auto" />
      <ActivityIndicator size="large" color="#345A50" />
      <Text style={styles.message}>Loading your reminders…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    color: '#738078',
    fontSize: 14,
    marginTop: 12,
  },
});
