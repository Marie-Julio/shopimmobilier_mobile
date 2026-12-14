import useAuth from '@/hooks/useAuth';
import { trad } from '@/i18n';
import { showAlert } from '@/utils/alert';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * ---------------------------------------------------------------------------
 * GARDE D'ACCÈS — Espace Artisan
 * ---------------------------------------------------------------------------
 *
 * À placer en tête de chaque écran privé de l'espace artisan. Vérifie la
 * session à chaque fois que l'écran reprend le focus :
 *   - Pas de token             → retour silencieux à l'accueil de l'espace.
 *   - Compte d'un autre rôle   → message explicite + retour à l'accueil
 *                                (la session de l'autre espace est conservée).
 *   - Session expirée          → session effacée + invitation à se reconnecter.
 *   - Serveur injoignable      → on garde l'artisan si son rôle local est
 *                                « artisan » (simple coupure réseau).
 *
 * Le contrôle serveur (`GET /artisan/me`, protégé par `role:artisan`) n'est
 * refait qu'au plus une fois par minute pour un même token.
 */

const DUREE_CACHE_MS = 60_000;
let derniereVerification: { token: string; instant: number } | null = null;

/** À appeler après une connexion / déconnexion pour forcer une vérification serveur. */
export function oublierVerificationArtisan() {
  derniereVerification = null;
}

export default function useArtisanGuard() {
  const router = useRouter();
  const { verifierRoleArtisan, getRole, clearSession } = useAuth();
  const [etat, setEtat] = useState({ verifie: false, autorise: false });
  const dejaTraite = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let actif = true;

      (async () => {
        const token = await AsyncStorage.getItem('token');
        const roleLocal = await getRole();
        if (
          token &&
          roleLocal === 'artisan' &&
          derniereVerification?.token === token &&
          Date.now() - derniereVerification.instant < DUREE_CACHE_MS
        ) {
          if (actif) setEtat({ verifie: true, autorise: true });
          return;
        }

        const { autorise, raison } = await verifierRoleArtisan();
        if (!actif) return;

        if (autorise) {
          const tokenActuel = await AsyncStorage.getItem('token');
          if (tokenActuel && raison === 'ok') derniereVerification = { token: tokenActuel, instant: Date.now() };
          dejaTraite.current = false;
          setEtat({ verifie: true, autorise: true });
          return;
        }

        if (dejaTraite.current) return;
        dejaTraite.current = true;
        derniereVerification = null;
        setEtat({ verifie: true, autorise: false });

        if (raison === 'expiree') {
          await clearSession();
          showAlert(
            trad('Session expirée', 'Session expired'),
            trad('Merci de vous reconnecter à votre espace artisan.', 'Please sign in to your artisan area again.')
          );
        } else if (raison === 'role') {
          showAlert(
            trad('Espace réservé aux artisans', 'Artisans only'),
            trad(
              "Le compte connecté n'est pas un compte artisan. Connectez-vous avec votre compte artisan ou créez-en un gratuitement.",
              'The signed-in account is not an artisan account. Sign in with your artisan account or create one for free.'
            )
          );
        } else if (raison === 'reseau') {
          showAlert(
            trad('Serveur injoignable', 'Server unreachable'),
            trad(
              'Impossible de vérifier votre compte. Réessayez une fois la connexion rétablie.',
              'Unable to verify your account. Try again once the connection is restored.'
            )
          );
        }
        // raison === 'absente' : visiteur non connecté, aucun message.

        router.replace('/artisan-espace');
      })();

      return () => {
        actif = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  return etat;
}
