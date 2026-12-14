/**
 * Accès « Mon compte » pour les en-têtes (accueil, artisans…) : avatar ou
 * icône, pastille du nombre de notifications non lues.
 *
 *   <BoutonCompte />                     // fond translucide (en-tête sombre / photo)
 *   <BoutonCompte variante="clair" />    // fond blanc
 */
import { COULEURS_COMPTE, oublierRetourApresConnexion } from '@/components/compte/outils';
import { nomComplet, useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, getNotificationsNonLues } from '@/services/abonnements';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export default function BoutonCompte({
  variante = 'translucide',
  taille = 44,
  style,
}: {
  variante?: 'translucide' | 'clair';
  taille?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { estConnecte, utilisateur } = useSession();
  const { tr } = useLangue();
  const [nonLues, setNonLues] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let actif = true;
      if (!estConnecte) {
        setNonLues(0);
        return;
      }
      getNotificationsNonLues()
        .then((res) => {
          if (actif && estOk(res)) setNonLues(Number(res.data.non_lues) || 0);
        })
        .catch(() => {});
      return () => {
        actif = false;
      };
    }, [estConnecte])
  );

  const ouvrir = () => {
    oublierRetourApresConnexion();
    router.push('/compte' as Href);
  };

  const photo = estConnecte ? urlStockage(utilisateur?.photo_profil) : null;
  const nom = nomComplet(utilisateur);
  const initiales = nom
    ? nom
        .split(/\s+/)
        .filter(Boolean)
        .map((m) => m[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';
  const clair = variante === 'clair';
  const couleurIcone = clair ? COULEURS_COMPTE.primaire : '#fff';

  return (
    <Pressable
      onPress={ouvrir}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={
        estConnecte
          ? tr(
              `Mon compte${nonLues ? `, ${nonLues} notification${nonLues > 1 ? 's' : ''} non lue${nonLues > 1 ? 's' : ''}` : ''}`,
              `My account${nonLues ? `, ${nonLues} unread notification${nonLues > 1 ? 's' : ''}` : ''}`
            )
          : tr('Se connecter', 'Sign in')
      }
      style={({ pressed }) => [
        s.bouton,
        { width: taille, height: taille, borderRadius: taille / 2 },
        clair ? s.clair : s.translucide,
        pressed && { opacity: 0.8 },
        style,
      ]}
      testID="bouton-mon-compte"
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: taille - 6, height: taille - 6, borderRadius: (taille - 6) / 2 }} contentFit="cover" />
      ) : estConnecte && initiales ? (
        <Text style={[s.initiales, { color: couleurIcone }]}>{initiales}</Text>
      ) : (
        <Ionicons name="person-outline" size={Math.round(taille * 0.48)} color={couleurIcone} />
      )}
      {nonLues > 0 ? (
        <View style={s.badge}>
          <Text style={s.badgeTexte}>{nonLues > 9 ? '9+' : nonLues}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  bouton: { alignItems: 'center', justifyContent: 'center' },
  translucide: { backgroundColor: 'rgba(255,255,255,0.15)' },
  clair: { backgroundColor: '#fff' },
  initiales: { fontSize: 15, fontWeight: '800' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COULEURS_COMPTE.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeTexte: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
});
