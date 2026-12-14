import { FORM_COLORS } from '@/components/form';
import { Stack } from 'expo-router';

export default function ArtisansLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: FORM_COLORS.espace } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[slug]" />
    </Stack>
  );
}
