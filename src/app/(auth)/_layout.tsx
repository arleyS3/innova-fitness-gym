import { Stack } from 'expo-router';

/** Keeps Expo's generated route header hidden for every authentication screen. */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
