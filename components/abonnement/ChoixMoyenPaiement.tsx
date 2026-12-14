/**
 * Sélecteur du moyen de paiement en ligne (cartes radio accessibles).
 *
 *   const { moyens, moyen, choisir } = useMoyensPaiement();
 *   <ChoixMoyenPaiement moyens={moyens} valeur={moyen} onChange={choisir} montant={plan.prix} devise={plan.devise} />
 *
 * Djomy : Mobile Money Guinée ou carte, montant en GNF. FedaPay : Mobile Money
 * Afrique de l'Ouest ou carte, montant converti en FCFA (≈, taux fourni par l'API,
 * hors frais FedaPay à la charge du client) et désactivé sous le minimum accepté.
 */
import { IconeMoyenPaiement } from '@/components/abonnement/LogosPaiement';
import { NOMS_MOYENS } from '@/components/abonnement/useMoyensPaiement';
import { FORM_COLORS, FORM_RADIUS } from '@/components/form';
import { useLangue } from '@/i18n';
import { estimerMontant, formatPrix, formatTaux, libelleDevise, type EstimationMoyen } from '@/services/abonnements';
import type { MoyenPaiement, MoyenPaiementDisponible } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type Bilingue = { fr: string; en: string };

const DESCRIPTIONS: Record<MoyenPaiement, Bilingue> = {
  djomy: {
    fr: 'Orange Money, MTN MoMo (Guinée) ou carte bancaire',
    en: 'Orange Money, MTN MoMo (Guinea) or bank card',
  },
  fedapay: {
    fr: 'Mobile Money Afrique de l’Ouest (Bénin, Côte d’Ivoire, Sénégal, Togo, Burkina Faso, Mali, Niger) ou carte bancaire',
    en: 'West African Mobile Money (Benin, Côte d’Ivoire, Senegal, Togo, Burkina Faso, Mali, Niger) or bank card',
  },
};

export interface ChoixMoyenPaiementProps {
  moyens: MoyenPaiementDisponible[];
  valeur: MoyenPaiement;
  onChange: (moyen: MoyenPaiement) => void;
  /** Prix de la formule et sa devise (GNF). */
  montant: number;
  devise?: string;
  desactive?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function ChoixMoyenPaiement({
  moyens,
  valeur,
  onChange,
  montant,
  devise = 'GNF',
  desactive,
  style,
}: ChoixMoyenPaiementProps) {
  const { tr, locale } = useLangue();

  const ligneMontant = (code: MoyenPaiement, e: EstimationMoyen): string => {
    const nom = NOMS_MOYENS[code];
    const fedapay = code === 'fedapay';
    if (!e.converti) {
      const prix = formatPrix(e.montant ?? montant, e.devise, locale);
      return fedapay
        ? tr(`Montant à payer : ${prix} (hors frais ${nom})`, `Amount to pay: ${prix} (excluding ${nom} fees)`)
        : tr(`Montant débité : ${prix}`, `Amount charged: ${prix}`);
    }
    if (e.montant === null || e.taux === null) {
      const cible = libelleDevise(e.devise);
      return fedapay
        ? tr(
            `Montant converti en ${cible} au taux du jour (hors frais ${nom})`,
            `Amount converted to ${cible} at the current rate (excluding ${nom} fees)`
          )
        : tr(`Montant converti en ${cible} au taux du jour`, `Amount converted to ${cible} at the current rate`);
    }
    const prix = formatPrix(e.montant, e.devise, locale);
    const taux = `1 ${libelleDevise(e.devise)} = ${formatTaux(e.taux, locale)} ${libelleDevise(devise)}`;
    return fedapay
      ? tr(
          `Montant à payer : ≈ ${prix} (hors frais ${nom}) · taux ${taux}`,
          `Amount to pay: ≈ ${prix} (excluding ${nom} fees) · rate ${taux}`
        )
      : tr(`Montant débité : ≈ ${prix} (taux ${taux})`, `Amount charged: ≈ ${prix} (rate ${taux})`);
  };

  return (
    <View
      style={[s.groupe, style]}
      accessibilityRole="radiogroup"
      accessibilityLabel={tr('Moyen de paiement', 'Payment method')}
      testID="choix-moyen-paiement"
    >
      <Text style={s.titre}>{tr('Moyen de paiement', 'Payment method')}</Text>
      {moyens.map((m) => {
        const choisi = m.code === valeur;
        const estimation = estimerMontant(m, montant, devise);
        const inactif = !!desactive || estimation.sousMinimum;
        const sousTitre = tr(DESCRIPTIONS[m.code].fr, DESCRIPTIONS[m.code].en);
        const montantTexte = ligneMontant(m.code, estimation);
        const minimum = estimation.minimum !== null ? formatPrix(estimation.minimum, estimation.devise, locale) : '';
        const avertissement = estimation.sousMinimum
          ? tr(
              `Montant inférieur au minimum accepté par ${NOMS_MOYENS[m.code]} (${minimum}) : choisissez un autre moyen de paiement.`,
              `Amount below the ${NOMS_MOYENS[m.code]} minimum (${minimum}): please choose another payment method.`
            )
          : null;
        return (
          <Pressable
            key={m.code}
            onPress={inactif ? undefined : () => onChange(m.code)}
            accessibilityRole="radio"
            accessibilityState={{ checked: choisi, selected: choisi, disabled: inactif }}
            accessibilityLabel={[NOMS_MOYENS[m.code], sousTitre, montantTexte, avertissement].filter(Boolean).join('. ')}
            style={({ pressed }) => [
              s.carte,
              choisi && s.carteChoisie,
              inactif && s.carteInactive,
              pressed && !inactif && { opacity: 0.85 },
            ]}
            testID={`moyen-paiement-${m.code}`}
          >
            <View style={[s.radio, choisi && s.radioChoisi]}>{choisi ? <View style={s.radioPoint} /> : null}</View>
            <IconeMoyenPaiement code={m.code} taille={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[s.nom, choisi && { color: FORM_COLORS.primary }]}>{NOMS_MOYENS[m.code]}</Text>
              <Text style={s.sousTitre}>{sousTitre}</Text>
              <Text style={s.montant}>{montantTexte}</Text>
              {avertissement ? (
                <View style={s.avertissement}>
                  <Ionicons name="alert-circle" size={14} color={FORM_COLORS.warning} style={{ marginTop: 1 }} />
                  <Text style={s.avertissementTexte}>{avertissement}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  groupe: { gap: 10, marginBottom: 14 },
  titre: { fontSize: 12.5, color: FORM_COLORS.label, fontWeight: '500' },
  carte: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.input,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  carteChoisie: { borderColor: FORM_COLORS.primary, borderWidth: 1.5, backgroundColor: FORM_COLORS.espace },
  carteInactive: { opacity: 0.6 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: FORM_COLORS.secondaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 11,
  },
  radioChoisi: { borderColor: FORM_COLORS.primary },
  radioPoint: { width: 10, height: 10, borderRadius: 5, backgroundColor: FORM_COLORS.primary },
  nom: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  sousTitre: { fontSize: 12.5, color: FORM_COLORS.label, marginTop: 3, lineHeight: 17 },
  montant: { fontSize: 12.5, fontWeight: '700', color: FORM_COLORS.text, marginTop: 6 },
  avertissement: { flexDirection: 'row', gap: 6, marginTop: 6 },
  avertissementTexte: { flex: 1, fontSize: 12, color: FORM_COLORS.warning, lineHeight: 16 },
});
