import { FORM_COLORS } from '@/components/form';
import { Stack } from 'expo-router';

export default function DjamabizzLayout() {
  return (
    // Fond bleu clair de l'espace DjamaBizz, visible pendant les transitions entre écrans.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: FORM_COLORS.espace } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="wallet" />
      <Stack.Screen name="visites" />
    </Stack>
  );
}