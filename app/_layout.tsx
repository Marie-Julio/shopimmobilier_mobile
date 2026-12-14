import MiseAJourObligatoire from '@/components/MiseAJourObligatoire';
import { LangueProvider } from '@/i18n';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <LangueProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
      {/* Recouvre toute l'app tant qu'une mise à jour Play Store est en attente. */}
      <MiseAJourObligatoire />
    </LangueProvider>
  );
}