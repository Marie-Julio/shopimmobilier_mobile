/**
 * Encart « Connexion requise » : invite à se connecter (ou créer un compte)
 * puis ramène l'utilisateur sur l'écran courant après connexion.
 *
 *   <ConnexionRequise message="Connectez-vous pour laisser un avis." />
 *   <ConnexionRequise compact message="Connectez-vous pour commenter." />
 */
import { demanderRetourApresConnexion, COULEURS_COMPTE } from '@/components/compte/outils';
import { FORM_COLORS, FORM_RADIUS, FormButton } from '@/components/form';
import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export interface ConnexionRequiseProps {
  message?: string;
  compact?: boolean;
  /** Appelé juste avant l'ouverture de « Mon compte » (ex. fermer une modale). */
  onOuvrir?: () => void;
}

export function ouvrirMonCompte() {
  demanderRetourApresConnexion();
  router.push('/compte' as Href);
}

export default function ConnexionRequise({ message, compact, onOuvrir }: ConnexionRequiseProps) {
  const { tr } = useLangue();
  const ouvrir = () => {
    onOuvrir?.();
    ouvrirMonCompte();
  };

  if (compact) {
    return (
      <View style={s.compact} testID="connexion-requise">
        <Ionicons name="lock-closed-outline" size={18} color={COULEURS_COMPTE.primaire} />
        <Text style={s.compactTexte}>{message || tr('Connectez-vous pour continuer.', 'Sign in to continue.')}</Text>
        <FormButton title={tr('Se connecter', 'Sign in')} size="small" onPress={ouvrir} />
      </View>
    );
  }

  return (
    <View style={s.carte} testID="connexion-requise">
      <View style={s.icone}>
        <Ionicons name="person-circle-outline" size={32} color={COULEURS_COMPTE.primaire} />
      </View>
      <Text style={s.titre}>{tr('Connexion requise', 'Sign-in required')}</Text>
      <Text style={s.texte}>
        {message ||
          tr(
            'Connectez-vous ou créez gratuitement votre compte pour continuer.',
            'Sign in or create your free account to continue.'
          )}
      </Text>
      <FormButton
        title={tr('Se connecter ou créer un compte', 'Sign in or create an account')}
        icon="log-in-outline"
        onPress={ouvrir}
        style={{ alignSelf: 'stretch', marginTop: 14 }}
        testID="bouton-connexion-requise"
      />
    </View>
  );
}

const s = StyleSheet.create({
  carte: {
    alignItems: 'center',
    backgroundColor: COULEURS_COMPTE.primairePale,
    borderRadius: FORM_RADIUS.card,
    padding: 18,
    marginVertical: 8,
  },
  icone: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  titre: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text },
  texte: { fontSize: 13.5, color: '#3A4A5C', textAlign: 'center', marginTop: 4, lineHeight: 19 },
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COULEURS_COMPTE.primairePale,
    borderRadius: FORM_RADIUS.input,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginVertical: 6,
  },
  compactTexte: { flex: 1, fontSize: 13, color: FORM_COLORS.text, lineHeight: 18 },
});
