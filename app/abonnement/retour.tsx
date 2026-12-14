import { LogoMoyenPaiement } from '@/components/abonnement/LogosPaiement';
import { estPaiementSuivi } from '@/components/abonnement/usePaiementAbonnement';
import { NOMS_MOYENS } from '@/components/abonnement/useMoyensPaiement';
import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { COULEURS_COMPTE, messageErreur } from '@/components/compte/outils';
import { Carte } from '@/components/compte/ui';
import { FORM_COLORS, FormButton, FormFooter, FormScreen } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import { trad, useLangue } from '@/i18n';
import { dateAbonnement, estOk, formatMontantFacture, formatPrix, getStatutPaiement } from '@/services/abonnements';
import type { FacturationPaiement, MoyenPaiement, Souscription, StatutPaiement } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

const INTERVALLE_MS = 3000;
const DUREE_MAX_MS = 2 * 60 * 1000;

type Bilingue = { fr: string; en: string };

type Affichage = { icone: keyof typeof Ionicons.glyphMap; couleur: string; fond: string; titre: Bilingue; texte: Bilingue };

const AFFICHAGES: Record<StatutPaiement, Affichage> = {
  reussi: {
    icone: 'checkmark',
    couleur: '#fff',
    fond: COULEURS_COMPTE.succes,
    titre: { fr: 'Paiement confirmé', en: 'Payment confirmed' },
    texte: { fr: 'Merci ! Votre abonnement est activé.', en: 'Thank you! Your subscription is now active.' },
  },
  echoue: {
    icone: 'close',
    couleur: '#fff',
    fond: COULEURS_COMPTE.danger,
    titre: { fr: 'Paiement non abouti', en: 'Payment failed' },
    texte: {
      fr: "Le paiement a été refusé ou n'a pas abouti. Aucun montant n'a été validé : vous pouvez réessayer.",
      en: 'The payment was declined or did not go through. No amount was charged: you can try again.',
    },
  },
  annule: {
    icone: 'remove',
    couleur: '#fff',
    fond: COULEURS_COMPTE.gris,
    titre: { fr: 'Paiement annulé', en: 'Payment cancelled' },
    texte: {
      fr: "Vous avez annulé le paiement. Vous pouvez choisir une formule à tout moment depuis « Mon abonnement ».",
      en: 'You cancelled the payment. You can choose a plan at any time from “My subscription”.',
    },
  },
  en_attente: {
    icone: 'time',
    couleur: '#fff',
    fond: COULEURS_COMPTE.attente,
    titre: { fr: 'Paiement en cours de confirmation', en: 'Payment being confirmed' },
    texte: {
      fr: "La confirmation de l'opérateur peut prendre quelques instants. Votre abonnement sera activé automatiquement.",
      en: "The operator's confirmation may take a few moments. Your subscription will be activated automatically.",
    },
  },
};

const PAIEMENT_INTROUVABLE: Bilingue = {
  fr: 'Ce paiement est introuvable sur votre compte.',
  en: 'This payment could not be found on your account.',
};

const statutValide = (s?: string | null): StatutPaiement | null =>
  s === 'reussi' || s === 'echoue' || s === 'annule' || s === 'en_attente' ? s : null;

const moyenConnu = (m?: string | null): MoyenPaiement | null => (m === 'djomy' || m === 'fedapay' ? m : null);

/**
 * Retour du paiement (Djomy ou FedaPay) : `shopimmobilier://abonnement/retour?reference=…&statut=…`.
 * Si l'écran qui a lancé le paiement est encore ouvert, il affiche lui-même
 * le résultat : cet écran se referme. Sinon, le statut est vérifié auprès du
 * serveur (toutes les 3 s tant qu'il est « en attente », 2 min maximum).
 */
export default function RetourAbonnement() {
  const { tr, locale } = useLangue();
  const params = useLocalSearchParams<{ reference?: string; statut?: string }>();
  const reference = typeof params.reference === 'string' ? params.reference : '';
  const { chargement: chargementSession, estConnecte } = useSession();
  const [statut, setStatut] = useState<StatutPaiement | null>(statutValide(params.statut));
  const [souscription, setSouscription] = useState<Souscription | null>(null);
  const [facturation, setFacturation] = useState<FacturationPaiement | null>(null);
  const [verification, setVerification] = useState(true);
  const [erreur, setErreur] = useState<string | Bilingue | null>(null);
  const suivi = useRef(estPaiementSuivi(reference));

  useEffect(() => {
    if (suivi.current && router.canGoBack()) router.back();
  }, []);

  useEffect(() => {
    if (suivi.current || chargementSession) return;
    if (!reference || !estConnecte) {
      setVerification(false);
      return;
    }
    let actif = true;
    const limite = Date.now() + DUREE_MAX_MS;
    (async () => {
      setVerification(true);
      while (actif) {
        try {
          const res = await getStatutPaiement(reference);
          if (!actif) return;
          if (estOk(res)) {
            setErreur(null);
            setStatut(res.data.statut);
            setSouscription(res.data.souscription ?? null);
            setFacturation({
              moyen_paiement: res.data.moyen_paiement ?? null,
              montant_facture: res.data.montant_facture ?? null,
              devise_facture: res.data.devise_facture ?? null,
            });
            if (res.data.statut !== 'en_attente') break;
          } else {
            setErreur(
              res.status === 404
                ? PAIEMENT_INTROUVABLE
                : messageErreur(res, trad('Vérification impossible.', 'Unable to verify the payment.'))
            );
            break;
          }
        } catch (e) {
          if (actif) setErreur(messageErreur(e, trad('Vérification impossible pour le moment.', 'Unable to verify the payment right now.')));
        }
        if (Date.now() >= limite) break;
        await new Promise((r) => setTimeout(r, INTERVALLE_MS));
      }
      if (actif) setVerification(false);
    })();
    return () => {
      actif = false;
    };
  }, [reference, estConnecte, chargementSession]);

  if (suivi.current && router.canGoBack()) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: FORM_COLORS.screen }}>
        <ActivityIndicator color={COULEURS_COMPTE.primaire} />
      </View>
    );
  }

  const affichage = AFFICHAGES[statut ?? 'en_attente'];
  const enVerification = verification && (!statut || statut === 'en_attente');
  const texteErreur = erreur === null ? null : typeof erreur === 'string' ? erreur : tr(erreur.fr, erreur.en);
  const moyen = moyenConnu(facturation?.moyen_paiement) ?? moyenConnu(souscription?.mode_paiement);
  const montantDebite = formatMontantFacture(facturation?.montant_facture, facturation?.devise_facture, souscription?.devise, locale);

  return (
    <FormScreen
      title={tr('Paiement', 'Payment')}
      leftIcon="close"
      fallbackHref={'/compte/abonnement' as Href}
      onLeftPress={() => router.replace('/compte/abonnement' as Href)}
      variant="list"
      footer={
        <FormFooter>
          <FormButton title={tr('Accueil', 'Home')} variant="secondary" onPress={() => router.replace('/' as Href)} style={{ flex: 1 }} />
          <FormButton
            title={tr('Mon abonnement', 'My subscription')}
            icon="diamond-outline"
            onPress={() => router.replace('/compte/abonnement' as Href)}
            style={{ flex: 1.3 }}
            testID="bouton-mon-abonnement"
          />
        </FormFooter>
      }
    >
      <View style={s.entete}>
        <View style={[s.icone, { backgroundColor: affichage.fond }]}>
          {enVerification ? <ActivityIndicator color="#fff" size="large" /> : <Ionicons name={affichage.icone} size={44} color={affichage.couleur} />}
        </View>
        <Text style={s.titre} testID="retour-statut">
          {enVerification ? tr('Vérification du paiement…', 'Checking the payment…') : tr(affichage.titre.fr, affichage.titre.en)}
        </Text>
        <Text style={s.texte}>
          {statut === 'reussi' && souscription?.date_fin
            ? tr(
                `Votre abonnement « ${souscription.libelle} » est actif jusqu’au ${dateAbonnement(souscription.date_fin, locale)}.`,
                `Your “${souscription.libelle}” subscription is active until ${dateAbonnement(souscription.date_fin, locale)}.`
              )
            : tr(affichage.texte.fr, affichage.texte.en)}
        </Text>
      </View>

      {!chargementSession && !estConnecte ? (
        <ConnexionRequise
          message={tr(
            'Connectez-vous pour vérifier ce paiement et consulter votre abonnement.',
            'Sign in to check this payment and view your subscription.'
          )}
        />
      ) : null}
      {texteErreur ? <Text style={s.erreur}>{texteErreur}</Text> : null}

      {souscription ? (
        <Carte>
          <Text style={s.detailTitre}>{souscription.libelle}</Text>
          <View style={s.ligne}>
            <Text style={s.libelle}>{tr('Montant', 'Amount')}</Text>
            <Text style={s.valeur}>{formatPrix(souscription.montant, souscription.devise, locale)}</Text>
          </View>
          {montantDebite ? (
            <View style={s.ligne}>
              <Text style={s.libelle}>
                {moyen === 'fedapay' ? tr('Montant facturé', 'Amount billed') : tr('Montant débité', 'Amount charged')}
              </Text>
              <Text style={s.valeur} testID="retour-montant-facture">
                {moyen === 'fedapay'
                  ? tr(
                      `${montantDebite} (hors frais ${NOMS_MOYENS.fedapay})`,
                      `${montantDebite} (excluding ${NOMS_MOYENS.fedapay} fees)`
                    )
                  : montantDebite}
              </Text>
            </View>
          ) : null}
          {moyen ? (
            <View style={s.ligne} accessible accessibilityLabel={`${tr('Moyen de paiement', 'Payment method')}, ${NOMS_MOYENS[moyen]}`}>
              <Text style={s.libelle}>{tr('Moyen de paiement', 'Payment method')}</Text>
              <View style={s.moyen}>
                <LogoMoyenPaiement code={moyen} hauteur={18} />
                <Text style={s.valeur}>{NOMS_MOYENS[moyen]}</Text>
              </View>
            </View>
          ) : null}
          {souscription.date_debut && souscription.date_fin ? (
            <View style={s.ligne}>
              <Text style={s.libelle}>{tr('Période', 'Period')}</Text>
              <Text style={s.valeur}>
                {dateAbonnement(souscription.date_debut, locale)} → {dateAbonnement(souscription.date_fin, locale)}
              </Text>
            </View>
          ) : null}
          <View style={s.ligne}>
            <Text style={s.libelle}>{tr('Référence', 'Reference')}</Text>
            <Text style={[s.valeur, { fontSize: 12 }]} numberOfLines={1}>{souscription.reference}</Text>
          </View>
        </Carte>
      ) : reference ? (
        <Text style={s.reference}>{tr(`Référence : ${reference}`, `Reference: ${reference}`)}</Text>
      ) : null}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  entete: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 10 },
  icone: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  titre: { fontSize: 21, fontWeight: '800', color: FORM_COLORS.text, textAlign: 'center' },
  texte: { fontSize: 14, color: FORM_COLORS.label, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  erreur: { fontSize: 13, color: FORM_COLORS.danger, textAlign: 'center', marginBottom: 12 },
  detailTitre: { fontSize: 15.5, fontWeight: '700', color: FORM_COLORS.text, marginBottom: 8 },
  ligne: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  libelle: { fontSize: 13, color: FORM_COLORS.muted },
  valeur: { fontSize: 13.5, fontWeight: '600', color: FORM_COLORS.text, flexShrink: 1, textAlign: 'right' },
  moyen: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6, flexShrink: 1 },
  reference: { fontSize: 12, color: FORM_COLORS.muted, textAlign: 'center' },
});
