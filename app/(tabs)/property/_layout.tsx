import { Stack } from 'expo-router';

export default function PropertiesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* La liste des propriétés */}
      <Stack.Screen name="index" />
      {/* Le détail d'une propriété */}
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
