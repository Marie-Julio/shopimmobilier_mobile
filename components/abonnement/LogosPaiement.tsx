/**
 * Logos officiels des moyens de paiement (assets/images/paiement/).
 *
 *   <IconeMoyenPaiement code="fedapay" />                 // icône carrée ~42 px (sélecteur)
 *   <LogoMoyenPaiement code="djomy" hauteur={20} />       // logo paysage (mentions)
 *   <MentionPaiementSecurise moyens={['djomy']} />       // « Paiement sécurisé par Djomy » + logo
 *
 * Le nom reste lisible par les lecteurs d'écran (accessibilityLabel).
 */
import { NOMS_MOYENS } from '@/components/abonnement/useMoyensPaiement';
import { FORM_COLORS } from '@/components/form';
import { useLangue } from '@/i18n';
import type { MoyenPaiement } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

const ICONES: Record<MoyenPaiement, ImageSourcePropType> = {
  djomy: require('../../assets/images/paiement/djomy-icone.png'),
  fedapay: require('../../assets/images/paiement/fedapay-icone.png'),
};

/** Logos paysage et leur rapport largeur / hauteur (200×61 et 393×80). */
const LOGOS: Record<MoyenPaiement, { source: ImageSourcePropType; ratio: number }> = {
  djomy: { source: require('../../assets/images/paiement/djomy-logo.jpg'), ratio: 200 / 61 },
  fedapay: { source: require('../../assets/images/paiement/fedapay-logo.png'), ratio: 393 / 80 },
};

export function IconeMoyenPaiement({ code, taille = 42 }: { code: MoyenPaiement; taille?: number }) {
  return (
    <Image
      source={ICONES[code]}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={NOMS_MOYENS[code]}
      style={[{ width: taille, height: taille }, code === 'djomy' && { borderRadius: 10 }]}
      testID={`icone-moyen-${code}`}
    />
  );
}

/** Logo paysage ; `pastille` = fond blanc arrondi (sur les fonds colorés, ex. espaces #eef3f8). */
export function LogoMoyenPaiement({
  code,
  hauteur = 20,
  pastille,
  style,
}: {
  code: MoyenPaiement;
  hauteur?: number;
  pastille?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { source, ratio } = LOGOS[code];
  const image = (
    <Image
      source={source}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel={NOMS_MOYENS[code]}
      style={{ height: hauteur, width: Math.round(hauteur * ratio), maxWidth: '100%' }}
      testID={`logo-moyen-${code}`}
    />
  );
  return <View style={[pastille && s.pastille, style]}>{image}</View>;
}

/** « Paiement sécurisé par Djomy » (ou « … par Djomy et FedaPay ») suivi des logos, centré et replié si l'écran est étroit. */
export function MentionPaiementSecurise({
  moyens,
  pastille,
  style,
}: {
  moyens: MoyenPaiement[];
  pastille?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { tr } = useLangue();
  const noms = moyens.map((m) => NOMS_MOYENS[m]);
  const liste = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ${tr('et', 'and')} ${noms[noms.length - 1]}` : noms[0] ?? '';
  const phrase = tr(`Paiement sécurisé par ${liste}`, `Secure payment by ${liste}`);
  return (
    <View style={[s.mention, style]} accessible accessibilityLabel={phrase} testID="mention-paiement-securise">
      <View style={s.mentionTexte}>
        <Ionicons name="shield-checkmark-outline" size={12} color={FORM_COLORS.muted} />
        <Text style={s.texte}>{phrase}</Text>
      </View>
      <View style={s.logos}>
        {moyens.map((m) => (
          <LogoMoyenPaiement key={m} code={m} hauteur={18} pastille={pastille} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pastille: { backgroundColor: '#fff', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, overflow: 'hidden' },
  mention: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 8,
    rowGap: 4,
    marginTop: 8,
  },
  mentionTexte: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  texte: { fontSize: 11.5, color: FORM_COLORS.muted, flexShrink: 1 },
  logos: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
