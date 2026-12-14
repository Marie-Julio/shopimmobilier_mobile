import { Stack } from 'expo-router';
import Toast from 'react-native-toast-message';
import { COULEURS } from '@/components/artisan-espace/theme';

/**
 * Espace artisan (hors barre d'onglets). Chaque écran affiche son propre
 * en-tête bleu (#065483) : `FormScreen` du kit `@/components/form` (formulaires,
 * variante « espace » au fond bleu clair) ou `EcranEspace` (listes, même en-tête)
 * de components/artisan-espace/ui.tsx. Fond de la pile : bleu clair #eef3f8.
 */
export default function ArtisanEspaceLayout() {
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: COULEURS.fond },
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="dashboard" options={{ animation: 'fade' }} />
      </Stack>
      <Toast />
    </>
  );
}
