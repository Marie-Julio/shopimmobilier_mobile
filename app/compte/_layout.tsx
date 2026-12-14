import { FORM_COLORS } from '@/components/form';
import { Stack } from 'expo-router';
import Toast from 'react-native-toast-message';

/**
 * Espace client « Mon compte » (hors barre d'onglets) : connexion /
 * inscription, demandes de devis, favoris, abonnement, avis, notifications.
 * Chaque écran affiche son propre en-tête (FormScreen).
 */
export default function CompteLayout() {
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: FORM_COLORS.screen },
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'fade_from_bottom' }} />
      </Stack>
      <Toast />
    </>
  );
}
