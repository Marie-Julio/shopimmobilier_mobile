/**
 * Encart « abonnement requis » : incitation + formules + choix du moyen de
 * paiement (Djomy / FedaPay) via `PaiementPlan` / `usePaiementAbonnement`.
 *
 *   <AbonnementRequis cible="client" plans={res.data.plans} onPaye={recharger} />
 *
 * Composant « bloc » (pas de ScrollView) : à placer dans un écran défilant.
 */
import PaiementPlan from '@/components/abonnement/PaiementPlan';
import PlanCards from '@/components/abonnement/PlanCards';
import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { COULEURS_COMPTE } from '@/components/compte/outils';
import { FORM_COLORS, FORM_RADIUS } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import type { CibleAbonnement, PlanAbonnement } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export interface AbonnementRequisProps {
  cible: CibleAbonnement;
  message?: string;
  plans?: PlanAbonnement[];
  onPaye?: () => void;
}

type Bilingue = { fr: string; en: string };

const TEXTES: Record<CibleAbonnement, { titre: Bilingue; message: Bilingue; icone: keyof typeof Ionicons.glyphMap }> = {
  client: {
    titre: { fr: 'Passez à l’abonnement client', en: 'Upgrade to the client subscription' },
    message: {
      fr: 'Vos demandes de devis gratuites sont épuisées. Abonnez-vous pour contacter autant d’artisans que vous le souhaitez.',
      en: 'You have used up your free quote requests. Subscribe to contact as many artisans as you like.',
    },
    icone: 'rocket-outline',
  },
  artisan: {
    titre: { fr: 'Activez votre abonnement artisan', en: 'Activate your artisan subscription' },
    message: {
      fr: 'Abonnez-vous pour voir les coordonnées complètes de vos clients, accepter leurs demandes et leur répondre.',
      en: 'Subscribe to see your clients’ full contact details, accept their requests and reply to them.',
    },
    icone: 'construct-outline',
  },
  agent: {
    titre: { fr: 'Abonnement agent requis', en: 'Agent subscription required' },
    message: {
      fr: 'Abonnez-vous pour publier et gérer vos annonces immobilières.',
      en: 'Subscribe to publish and manage your property listings.',
    },
    icone: 'business-outline',
  },
};

export default function AbonnementRequis({ cible, message, plans, onPaye }: AbonnementRequisProps) {
  const { tr } = useLangue();
  const { estConnecte } = useSession();
  const [plan, setPlan] = useState<PlanAbonnement | null>(null);
  const texte = TEXTES[cible] ?? TEXTES.client;
  const surPaye = useCallback(() => onPaye?.(), [onPaye]);

  return (
    <View style={s.racine} testID={`abonnement-requis-${cible}`}>
      <View style={s.entete}>
        <View style={s.icone}>
          <Ionicons name={texte.icone} size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.titre}>{tr(texte.titre.fr, texte.titre.en)}</Text>
          <Text style={s.message}>{message || tr(texte.message.fr, texte.message.en)}</Text>
        </View>
      </View>

      {!estConnecte ? (
        <ConnexionRequise message={tr('Connectez-vous pour souscrire un abonnement.', 'Sign in to subscribe.')} />
      ) : plan ? (
        <PaiementPlan plan={plan} onAnnuler={() => setPlan(null)} onPaye={surPaye} />
      ) : (
        <>
          <Text style={s.consigne}>{tr('Choisissez votre formule :', 'Choose your plan:')}</Text>
          <PlanCards cible={cible} plans={plans} compact onChoisir={setPlan} />
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  racine: {
    backgroundColor: COULEURS_COMPTE.accentPale,
    borderRadius: FORM_RADIUS.card,
    borderWidth: 1,
    borderColor: '#F8D9A8',
    padding: 16,
    marginVertical: 8,
  },
  entete: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 12 },
  icone: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COULEURS_COMPTE.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titre: { fontSize: 16, fontWeight: '800', color: FORM_COLORS.text },
  message: { fontSize: 13, color: FORM_COLORS.label, marginTop: 3, lineHeight: 18 },
  consigne: { fontSize: 13, fontWeight: '700', color: FORM_COLORS.text, marginBottom: 8 },
});
