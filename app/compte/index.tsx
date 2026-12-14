import AccueilCompte from '@/components/compte/AccueilCompte';
import EcranConnexion from '@/components/compte/EcranConnexion';
import { consommerRetourApresConnexion, COULEURS_COMPTE, oublierRetourApresConnexion } from '@/components/compte/outils';
import { FORM_COLORS } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

/**
 * « Mon compte » : connexion tant que personne n'est connecté, sinon accueil
 * du compte. Ouvert depuis un écran qui exige une connexion (favori, avis,
 * demande de devis…), il y revient automatiquement une fois connecté.
 */
export default function CompteScreen() {
  const { chargement, estConnecte } = useSession();
  const navigation = useNavigation();

  // Connexion réussie (ici ou au bout de l'inscription) → retour à l'écran d'origine.
  useFocusEffect(
    useCallback(() => {
      if (estConnecte && consommerRetourApresConnexion() && router.canGoBack()) router.back();
    }, [estConnecte])
  );

  // L'utilisateur quitte « Mon compte » sans se connecter : la demande de retour expire.
  useEffect(() => navigation.addListener('beforeRemove', () => oublierRetourApresConnexion()), [navigation]);

  if (chargement) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: FORM_COLORS.screen }}>
        <ActivityIndicator size="large" color={COULEURS_COMPTE.primaire} />
      </View>
    );
  }

  return estConnecte ? <AccueilCompte /> : <EcranConnexion />;
}
