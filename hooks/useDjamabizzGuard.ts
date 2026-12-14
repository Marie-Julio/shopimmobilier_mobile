import { useDecalageClavier } from '@/components/form';
import useAuth from '@/hooks/useAuth';
import { trad } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Formulaires de l'espace DjamaBizz et barre d'onglets.
 *
 * La barre d'onglets de l'application flotte (position absolue) sur le bas
 * des écrans : les actions fixées en bas d'un FormScreen seraient cachées
 * dessous. Ce hook mesure la partie de l'écran réellement recouverte et
 * renvoie la hauteur à réserver sous ces actions. Clavier ouvert, la barre
 * est masquée et les actions remontent au-dessus du clavier : rien à réserver.
 *
 *   const onglets = useEspaceOngletsDjamabizz();
 *   <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
 *     <FormScreen footer={<>{actions}<View style={{ height: onglets.espaceBas }} /></>}>…</FormScreen>
 *   </View>
 *
 * Sans actions fixées en bas :
 *   - FormScreen sans `footer` : placer `<View style={{ height: onglets.espaceContenu }} />`
 *     en fin de contenu ;
 *   - écran personnalisé (ScrollView, FlatList) : `paddingBottom: marge + onglets.recouvrement`.
 */
export function useEspaceOngletsDjamabizz() {
  const hauteurOnglets = useContext(BottomTabBarHeightContext) ?? 0;
  const cadre = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const decalageClavier = useDecalageClavier();
  const [hauteurEcran, setHauteurEcran] = useState(0);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setHauteurEcran(e.nativeEvent.layout.height);
  }, []);

  // Barre flottante : l'écran occupe toute la hauteur et la barre en recouvre
  // le bas. Barre classique : l'écran s'arrête au-dessus, rien à réserver.
  const recouvrement =
    hauteurEcran > 0 && hauteurOnglets > 0
      ? Math.min(hauteurOnglets, Math.max(0, Math.round(hauteurEcran + hauteurOnglets - cadre.height)))
      : 0;
  // FormScreen laisse déjà cette marge sous ses actions.
  const margeFooter = Math.max(insets.bottom, 12) + 4;
  const espaceBas =
    decalageClavier > 0 || recouvrement === 0 ? 0 : Math.max(0, recouvrement + 10 - margeFooter);
  // FormScreen sans footer laisse déjà `insets.bottom + 24` sous son contenu.
  const espaceContenu =
    decalageClavier > 0 || recouvrement === 0 ? 0 : Math.max(0, recouvrement + 16 - (insets.bottom + 24));

  return { onLayout, espaceBas, espaceContenu, recouvrement: decalageClavier > 0 ? 0 : recouvrement };
}

/**
 * ---------------------------------------------------------------------------
 * GARDE D'ACCÈS — Espace DjamaBizz
 * ---------------------------------------------------------------------------
 *
 * À placer en tête de chaque écran privé de l'espace DjamaBizz (dashboard,
 * portefeuille, visites, profil, publication / édition d'annonce).
 *
 * Comportement :
 *   - Pas de token           → redirection silencieuse vers l'écran de connexion.
 *   - Token d'un autre rôle  → session effacée + message explicite + redirection.
 *   - Session expirée        → session effacée + invitation à se reconnecter.
 *   - Token djamabizz valide → accès autorisé.
 *
 * Le contrôle local (claim `role` du JWT) est instantané ; la confirmation
 * serveur (`GET /me`) intervient juste après, ce qui couvre le cas d'un compte
 * dont le rôle a été modifié par l'admin après l'émission du token.
 */
export default function useDjamabizzGuard() {
  const router = useRouter();
  const { verifierRoleDjamabizz, clearSession } = useAuth();

  const [verifie, setVerifie] = useState(false);
  const [autorise, setAutorise] = useState(false);
  // Évite d'empiler deux alertes si l'écran se remonte pendant la redirection.
  const dejaTraite = useRef(false);

  useEffect(() => {
    let actif = true;

    (async () => {
      const { autorise: ok, raison } = await verifierRoleDjamabizz();
      if (!actif || dejaTraite.current) return;

      if (ok) {
        setAutorise(true);
        setVerifie(true);
        return;
      }

      dejaTraite.current = true;
      await clearSession();
      setAutorise(false);
      setVerifie(true);

      if (raison === 'role') {
        showAlert(
          trad('Accès réservé', 'Restricted access'),
          trad(
            "Cet espace est réservé aux comptes DjamaBizz. Votre session a été fermée.",
            'This area is reserved for DjamaBizz accounts. You have been signed out.'
          )
        );
      } else if (raison === 'expiree') {
        showAlert(
          trad('Session expirée', 'Session expired'),
          trad('Merci de vous reconnecter pour continuer.', 'Please sign in again to continue.')
        );
      } else if (raison === 'reseau') {
        showAlert(
          trad('Serveur injoignable', 'Server unreachable'),
          trad(
            "Impossible de vérifier votre compte. Reconnectez-vous une fois la connexion rétablie.",
            'Unable to verify your account. Please sign in again once your connection is back.'
          )
        );
      }
      // raison === 'absente' : simple visiteur non connecté, aucun message.

      router.replace('/djamabizz?view=login');
    })();

    return () => {
      actif = false;
    };
  }, []);

  return { verifie, autorise };
}
