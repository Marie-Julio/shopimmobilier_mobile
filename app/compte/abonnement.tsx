import PaiementPlan from '@/components/abonnement/PaiementPlan';
import PlanCards from '@/components/abonnement/PlanCards';
import BandeauQuota from '@/components/compte/BandeauQuota';
import GardeConnexion from '@/components/compte/GardeConnexion';
import { cibleDuRole, COULEURS_COMPTE, messageErreur } from '@/components/compte/outils';
import { Carte, EtatVide, Pastille, TitreBloc } from '@/components/compte/ui';
import {
  FORM_COLORS,
  FORM_RADIUS,
  FormAlert,
  FormButton,
  FormScreen,
  FormSegmented,
  useDecalageClavier,
} from '@/components/form';
import { rafraichirSession, useSession } from '@/hooks/useSession';
import { trad, useLangue } from '@/i18n';
import { dateAbonnement, estOk, formatPrix, getMonAbonnement, nomSouscription } from '@/services/abonnements';
import type {
  CibleAbonnement,
  MonAbonnement,
  PlanAbonnement,
  Souscription,
  StatutSouscription,
} from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Bilingue = { fr: string; en: string };

const LIBELLES_CIBLE: Record<CibleAbonnement, Bilingue> = {
  client: { fr: 'Client (devis)', en: 'Client (quotes)' },
  artisan: { fr: 'Artisan', en: 'Artisan' },
  agent: { fr: 'Agent', en: 'Agent' },
};

const EXPLICATIONS: Record<CibleAbonnement, Bilingue> = {
  client: {
    fr: 'L’abonnement client permet d’envoyer des demandes de devis illimitées aux artisans, au-delà des demandes gratuites.',
    en: 'The client subscription lets you send unlimited quote requests to artisans, beyond the free requests.',
  },
  artisan: {
    fr: 'L’abonnement artisan affiche les coordonnées complètes de vos clients et vous permet d’accepter leurs demandes et d’y répondre.',
    en: 'The artisan subscription shows your clients’ full contact details and lets you accept and reply to their requests.',
  },
  agent: {
    fr: 'L’abonnement agent vous permet de publier et de gérer vos annonces immobilières.',
    en: 'The agent subscription lets you publish and manage your property listings.',
  },
};

const STATUTS: Record<StatutSouscription, { libelle: Bilingue; couleur: string; fond: string }> = {
  actif: { libelle: { fr: 'Active', en: 'Active' }, couleur: COULEURS_COMPTE.succes, fond: COULEURS_COMPTE.succesPale },
  en_attente: {
    libelle: { fr: 'Paiement en attente', en: 'Payment pending' },
    couleur: COULEURS_COMPTE.attente,
    fond: COULEURS_COMPTE.attentePale,
  },
  expire: { libelle: { fr: 'Expirée', en: 'Expired' }, couleur: COULEURS_COMPTE.gris, fond: COULEURS_COMPTE.grisPale },
  annule: { libelle: { fr: 'Annulée', en: 'Cancelled' }, couleur: COULEURS_COMPTE.gris, fond: COULEURS_COMPTE.grisPale },
  echoue: {
    libelle: { fr: 'Paiement échoué', en: 'Payment failed' },
    couleur: COULEURS_COMPTE.danger,
    fond: COULEURS_COMPTE.dangerPale,
  },
};

function LigneHistorique({ s: sous, plans, derniere }: { s: Souscription; plans: PlanAbonnement[]; derniere?: boolean }) {
  const { tr, langue, locale } = useLangue();
  const statut = STATUTS[sous.statut] ?? STATUTS.en_attente;
  const debut = dateAbonnement(sous.date_debut, locale, 'short');
  const fin = dateAbonnement(sous.date_fin, locale, 'short');
  const commande = dateAbonnement(sous.created_at, locale, 'short');
  return (
    <View style={[st.histo, !derniere && st.histoBordure]} testID={`souscription-${sous.id_souscription}`}>
      <View style={{ flex: 1 }}>
        <Text style={st.histoNom} numberOfLines={1}>{nomSouscription(sous, plans, langue)}</Text>
        <Text style={st.histoMeta}>
          {sous.date_debut && sous.date_fin
            ? tr(`Du ${debut} au ${fin}`, `From ${debut} to ${fin}`)
            : tr(`Commandé le ${commande}`, `Ordered on ${commande}`)}
        </Text>
        <Text style={st.histoRef} numberOfLines={1}>{tr(`Réf. ${sous.reference}`, `Ref. ${sous.reference}`)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Text style={st.histoMontant}>{formatPrix(sous.montant, sous.devise, locale)}</Text>
        <Pastille libelle={tr(statut.libelle.fr, statut.libelle.en)} couleur={statut.couleur} fond={statut.fond} />
      </View>
    </View>
  );
}

function FeuillePaiement({ plan, onFermer, onPaye }: { plan: PlanAbonnement | null; onFermer: () => void; onPaye: () => void }) {
  const { tr } = useLangue();
  const insets = useSafeAreaInsets();
  const clavier = useDecalageClavier();
  return (
    <Modal visible={!!plan} transparent animationType="slide" onRequestClose={onFermer}>
      <View style={st.fond}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onFermer} accessibilityLabel={tr('Fermer', 'Close')} />
        <View style={[st.feuille, { paddingBottom: Math.max(insets.bottom, 16) + clavier }]}>
          <View style={st.poignee} />
          <View style={st.feuilleEntete}>
            <Text style={st.feuilleTitre}>{tr('Paiement de l’abonnement', 'Subscription payment')}</Text>
            <Pressable
              onPress={onFermer}
              hitSlop={10}
              style={st.fermer}
              accessibilityLabel={tr('Fermer', 'Close')}
              testID="fermer-paiement"
            >
              <Ionicons name="close" size={20} color={FORM_COLORS.text} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            {plan ? <PaiementPlan plan={plan} onPaye={onPaye} /> : null}
            <FormButton title={tr('Fermer', 'Close')} variant="ghost" size="small" onPress={onFermer} style={{ marginTop: 6 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function EcranAbonnement() {
  const { tr, langue, locale } = useLangue();
  const { role } = useSession();
  const params = useLocalSearchParams<{ cible?: string }>();
  const cibleCompte = cibleDuRole(role);
  const cibles = useMemo<CibleAbonnement[]>(() => {
    if (!cibleCompte) return [];
    return cibleCompte === 'client' ? ['client'] : [cibleCompte, 'client'];
  }, [cibleCompte]);
  const [cible, setCible] = useState<CibleAbonnement | null>(() => {
    const demandee = params.cible as CibleAbonnement | undefined;
    return demandee && cibles.includes(demandee) ? demandee : cibles[0] ?? null;
  });
  const [donnees, setDonnees] = useState<MonAbonnement | null>(null);
  const [legacy, setLegacy] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [actualisation, setActualisation] = useState(false);
  const [plan, setPlan] = useState<PlanAbonnement | null>(null);

  const charger = useCallback(async () => {
    if (!cible) {
      setChargement(false);
      return;
    }
    try {
      const res = await getMonAbonnement(cible);
      if (estOk(res)) {
        setErreur(null);
        setDonnees(res.data.data);
        setLegacy(((res.data.data as unknown as { legacy_date_fin?: string | null }).legacy_date_fin) ?? null);
      } else {
        if (res.status === 401) rafraichirSession();
        setErreur(messageErreur(res, trad('Impossible de charger votre abonnement.', 'Unable to load your subscription.')));
      }
    } catch (e) {
      setErreur(messageErreur(e, trad('Impossible de charger votre abonnement.', 'Unable to load your subscription.')));
    } finally {
      setChargement(false);
    }
  }, [cible]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger])
  );

  const changerCible = (c: CibleAbonnement) => {
    setCible(c);
    setDonnees(null);
    setChargement(true);
  };

  const actualiser = async () => {
    setActualisation(true);
    await charger();
    setActualisation(false);
  };

  const active = donnees?.souscription_active ?? null;
  const enAttente = (donnees?.historique ?? []).filter((h) => h.statut === 'en_attente');
  const plansConnus = donnees?.plans ?? [];
  const nbAttente = enAttente.length;

  return (
    <FormScreen
      title={tr('Mon abonnement', 'My subscription')}
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      variant="list"
      loading={chargement}
      headerExtra={
        cibles.length > 1 && cible ? (
          <FormSegmented<CibleAbonnement>
            value={cible}
            onChange={changerCible}
            options={cibles.map((c) => ({ value: c, label: tr(LIBELLES_CIBLE[c].fr, LIBELLES_CIBLE[c].en) }))}
          />
        ) : undefined
      }
      refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} colors={[COULEURS_COMPTE.primaire]} tintColor={COULEURS_COMPTE.primaire} />}
    >
      {!cible ? (
        <EtatVide
          icone="shield-outline"
          titre={tr('Aucun abonnement pour ce compte', 'No subscription for this account')}
          texte={tr('Les comptes administrateurs n’ont pas d’abonnement.', 'Administrator accounts do not have a subscription.')}
        />
      ) : erreur && !donnees ? (
        <EtatVide
          icone="cloud-offline-outline"
          titre={tr('Chargement impossible', 'Unable to load')}
          texte={erreur}
          action={<FormButton title={tr('Réessayer', 'Try again')} onPress={charger} />}
        />
      ) : donnees ? (
        <>
          {active?.en_cours ? (
            <Carte style={st.actif} testID="abonnement-actif">
              <View style={st.actifEntete}>
                <View style={st.actifIcone}>
                  <Ionicons name="diamond" size={20} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.actifTitre}>{tr('Abonnement actif', 'Active subscription')}</Text>
                  <Text style={st.actifNom}>{nomSouscription(active, plansConnus, langue)}</Text>
                </View>
                <View style={st.jours}>
                  <Text style={st.joursValeur}>{active.jours_restants}</Text>
                  <Text style={st.joursLibelle}>
                    {active.jours_restants > 1 ? tr('jours', 'days') : tr('jour', 'day')}
                  </Text>
                </View>
              </View>
              <Text style={st.actifTexte}>
                {tr(
                  `Du ${dateAbonnement(active.date_debut, locale)} au ${dateAbonnement(active.date_fin, locale)} · ${formatPrix(active.montant, active.devise, locale)}`,
                  `From ${dateAbonnement(active.date_debut, locale)} to ${dateAbonnement(active.date_fin, locale)} · ${formatPrix(active.montant, active.devise, locale)}`
                )}
              </Text>
            </Carte>
          ) : (
            <Carte testID="abonnement-inactif">
              <View style={st.actifEntete}>
                <View style={[st.actifIcone, { backgroundColor: COULEURS_COMPTE.gris }]}>
                  <Ionicons name="diamond-outline" size={20} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.actifTitre, { color: FORM_COLORS.text }]}>{tr('Aucun abonnement actif', 'No active subscription')}</Text>
                  <Text style={st.inactifTexte}>{tr(EXPLICATIONS[cible].fr, EXPLICATIONS[cible].en)}</Text>
                </View>
              </View>
            </Carte>
          )}

          {legacy ? (
            <FormAlert
              type="info"
              title={tr('Ancien abonnement agent', 'Previous agent subscription')}
              message={tr(
                `Votre abonnement agent précédent reste valable jusqu’au ${dateAbonnement(legacy, locale)}.`,
                `Your previous agent subscription remains valid until ${dateAbonnement(legacy, locale)}.`
              )}
            />
          ) : null}
          {cible === 'client' ? <BandeauQuota quota={donnees.quota} masquerAction /> : null}
          {nbAttente ? (
            <FormAlert
              type="warning"
              title={tr('Paiement en attente', 'Pending payment')}
              message={tr(
                `${nbAttente} ${nbAttente > 1 ? 'paiements' : 'paiement'} en attente de confirmation. S’il a été validé, l’abonnement sera activé automatiquement dans quelques minutes.`,
                `${nbAttente} ${nbAttente > 1 ? 'payments' : 'payment'} awaiting confirmation. Once approved, the subscription will be activated automatically within a few minutes.`
              )}
            />
          ) : null}

          <TitreBloc titre={active?.en_cours ? tr('Prolonger mon abonnement', 'Extend my subscription') : tr('Choisir une formule', 'Choose a plan')} />
          {active?.en_cours ? (
            <Text style={st.note}>
              {tr(
                'La nouvelle période commencera à la fin de vos droits actuels, sans rien perdre.',
                'The new period will start when your current one ends, so you lose nothing.'
              )}
            </Text>
          ) : null}
          <PlanCards cible={cible} plans={donnees.plans} planActifId={active?.id_plan ?? null} onChoisir={setPlan} />

          {donnees.historique?.length ? (
            <>
              <TitreBloc titre={tr('Historique', 'History')} />
              <Carte style={{ paddingVertical: 4 }}>
                {donnees.historique.map((h, i) => (
                  <LigneHistorique key={h.id_souscription} s={h} plans={plansConnus} derniere={i === donnees.historique.length - 1} />
                ))}
              </Carte>
            </>
          ) : null}
        </>
      ) : null}

      <FeuillePaiement
        plan={plan}
        onFermer={() => {
          setPlan(null);
          charger();
        }}
        onPaye={charger}
      />
    </FormScreen>
  );
}

export default function MonAbonnementScreen() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Mon abonnement', 'My subscription')}
      message={tr('Connectez-vous pour consulter et gérer votre abonnement.', 'Sign in to view and manage your subscription.')}
    >
      <EcranAbonnement />
    </GardeConnexion>
  );
}

const st = StyleSheet.create({
  actif: { backgroundColor: COULEURS_COMPTE.succesPale, borderColor: '#ABEFC6' },
  actifEntete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actifIcone: { width: 42, height: 42, borderRadius: 13, backgroundColor: COULEURS_COMPTE.succes, alignItems: 'center', justifyContent: 'center' },
  actifTitre: { fontSize: 12, fontWeight: '800', color: COULEURS_COMPTE.succes, textTransform: 'uppercase', letterSpacing: 0.5 },
  actifNom: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text, marginTop: 2 },
  actifTexte: { fontSize: 13, color: FORM_COLORS.label, marginTop: 12, lineHeight: 18 },
  inactifTexte: { fontSize: 13, color: FORM_COLORS.label, marginTop: 3, lineHeight: 18 },
  jours: { alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  joursValeur: { fontSize: 20, fontWeight: '800', color: COULEURS_COMPTE.succes },
  joursLibelle: { fontSize: 10.5, color: FORM_COLORS.muted, fontWeight: '600' },
  note: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: -4, marginBottom: 10 },
  histo: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
  histoBordure: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: FORM_COLORS.divider },
  histoNom: { fontSize: 14, fontWeight: '700', color: FORM_COLORS.text },
  histoMeta: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 2 },
  histoRef: { fontSize: 11, color: FORM_COLORS.placeholder, marginTop: 2 },
  histoMontant: { fontSize: 14, fontWeight: '800', color: FORM_COLORS.text },
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  feuille: {
    backgroundColor: FORM_COLORS.screen,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    maxHeight: '90%',
  },
  poignee: { width: 42, height: 5, borderRadius: 3, backgroundColor: FORM_COLORS.border, alignSelf: 'center', marginTop: 10 },
  feuilleEntete: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  feuilleTitre: { flex: 1, fontSize: 18, fontWeight: '800', color: FORM_COLORS.text },
  fermer: {
    width: 34,
    height: 34,
    borderRadius: FORM_RADIUS.pill,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
