# Yaadly

**Never miss what matters.**

Yaadly is an Android-first personal reminder app for keeping track of important dates, renewals, subscriptions, and supporting documents — all stored locally on your device.

## Features

- Track vehicle insurance, PUC, driving licence, servicing, health insurance, subscriptions, and custom reminders.
- View upcoming and overdue reminders.
- Schedule local notifications 30, 15, 7, 3, and 1 day before an important date.
- Attach photos from the camera or gallery, and PDF documents.
- Keep reminder data and attachments on the device.

## Tech stack

- Expo + React Native + TypeScript
- AsyncStorage for local persistence
- Expo Notifications for local reminders
- React Native DateTimePicker for date selection

No backend is required for the first version.

## Development setup

1. Install the current Node.js LTS release.
2. Create the Expo TypeScript app using the official blank TypeScript template:

   ```bash
   npx create-expo-app@latest Yaadly --template blank-typescript
   ```

3. Enter the project directory and install the app dependencies:

   ```bash
   cd Yaadly
   npx expo install expo-notifications @react-native-async-storage/async-storage @react-native-community/datetimepicker
   ```

4. Start the development server:

   ```bash
   npx expo start
   ```

5. Install Expo Go on your Android phone to preview supported screens during development. Notification testing that requires native capabilities will be validated with an Android development build.

## Project status

The project is being built in small, tested phases. See the commit history for progress.

## License

MIT
