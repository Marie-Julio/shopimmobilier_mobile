import ChoixMoyenPaiement from '@/components/abonnement/ChoixMoyenPaiement';
import { MentionPaiementSecurise } from '@/components/abonnement/LogosPaiement';
import PlanCards from '@/components/abonnement/PlanCards';
import useMoyensPaiement, { NOMS_MOYENS, phraseMontantFacture } from '@/components/abonnement/useMoyensPaiement';
import usePaiementAbonnement from '@/components/abonnement/usePaiementAbonnement';
import { decrireErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { formaterDate, route } from '@/components/artisan-espace/format';
import { Encadre } from '@/components/artisan-espace/formulaire';
import {
  FORM_COLORS,
  FORM_RADIUS,
  FormAlert,
  FormButton,
  FormField,
  FormInput,
  FormLink,
  FormScreen,
  FormSection,
} from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { lireMoi } from '@/services/artisanEspace';
import { estimerMontant, estOk, formatMontantFacture, formatPrix, getMonAbonnement } from '@/services/abonnements';
import type { MonAbonnement, MoyenPaiement, PlanAbonnement, StatutSouscription } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** GET /mon-abonnement renvoie aussi la fin des droits cumulés (renouvellements). */
type MonAbonnementArtisan = MonAbonnement & { fin_des_droits?: string | null; legacy_date_fin?: string | null };

const STATUTS: Record<StatutSouscription, { fr: string; en: string; couleur: string; fond: string }> = {
  actif: { fr: 'Actif', en: 'Active', couleur: FORM_COLORS.success, fond: FORM_COLORS.successBg },
  en_attente: { fr: 'En attente', en: 'Pending', couleur: FORM_COLORS.warning, fond: FORM_COLORS.warningBg },
  expire: { fr: 'Expiré', en: 'Expired', couleur: '#667085', fond: '#F2F4F7' },
  annule: { fr: 'Annulé', en: 'Cancelled', couleur: '#667085', fond: '#F2F4F7' },
  echoue: { fr: 'Échoué', en: 'Failed', couleur: FORM_COLORS.danger, fond: FORM_COLORS.dangerBg },
};

/** Libellés FR / EN des périodes de facturation (`plan.periode`). */
const PERIODES: Record<string, { fr: string; en: string }> = {
  hebdomadaire: { fr: 'Semaine', en: 'Week' },
  mensuel: { fr: 'Mois', en: 'Month' },
  annuel: { fr: 'Année', en: 'Year' },
};

const AVANTAGES: { fr: string; en: string }[] = [
  {
    fr: 'Coordonnées complètes de vos clients (nom, téléphone, adresse)',
    en: "Your customers' full contact details (name, phone, address)",
  },
  { fr: 'Accepter les demandes de devis et y répondre', en: 'Accept quote requests and reply to them' },
  {
    fr: 'Renouvellement cumulable : les jours restants sont conservés',
    en: 'Stackable renewal: your remaining days are kept',
  },
];

/** Abonnement artisan : statut, échéance, formules, paiement (Djomy / FedaPay) et historique. */
export default function AbonnementArtisan() {
  const router = useRouter();
  const { autorise } = useArtisanGuard();
  const { tr, langue, locale, champ } = useLangue();
  const paiement = usePaiementAbonnement();
  const { moyens, moyen, detail: detailMoyen, choisir: choisirMoyen } = useMoyensPaiement();
  const [donnees, setDonnees] = useState<MonAbonnementArtisan | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanAbonnement | null>(null);
  const [telephone, setTelephone] = useState('');
  const [erreurTel, setErreurTel] = useState('');
  const clavier = useFormulaireClavier(['telephone']);
  const etatTraite = useRef<string | null>(null);

  const charger = useCallback(async () => {
    // trad() : messages évalués à l'appel (pas de rechargement à chaque changement de langue).
    try {
      const [res, resMoi] = await Promise.all([getMonAbonnement('artisan'), lireMoi().catch(() => null)]);
      if (estOk(res)) {
        setDonnees(res.data.data as MonAbonnementArtisan);
        setErreur(null);
      } else {
        setErreur(decrireErreur({ response: res }, trad('Chargement impossible', 'Unable to load')).message);
      }
      if (resMoi && resMoi.status < 400 && resMoi.data?.error === 0) {
        const numero = resMoi.data.data.utilisateur?.telephone || resMoi.data.data.telephone || '';
        setTelephone((t) => t || numero);
      }
    } catch (e) {
      setErreur(decrireErreur(e, trad('Chargement impossible', 'Unable to load')).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (autorise) charger();
    }, [autorise, charger])
  );

  // Paiement confirmé : statut et historique rechargés, formule désélectionnée.
  useEffect(() => {
    if (paiement.etat === etatTraite.current) return;
    etatTraite.current = paiement.etat;
    if (paiement.etat === 'reussi') {
      toastSucces(
        trad('Abonnement activé', 'Subscription activated'),
        trad('Les coordonnées de vos clients sont maintenant visibles.', "Your customers' contact details are now visible.")
      );
      setPlan(null);
      charger();
    }
  }, [paiement.etat, charger]);

  const choisir = (p: PlanAbonnement) => {
    if (paiement.etat === 'ouverture' || paiement.etat === 'verification') return;
    paiement.reinitialiser();
    setPlan(p);
  };

  const enCours = paiement.etat === 'ouverture' || paiement.etat === 'verification';
  const nomMoyen = NOMS_MOYENS[moyen];
  const sousMinimum = !!plan && estimerMontant(detailMoyen, plan.prix, plan.devise).sousMinimum;
  const montantDebite = formatMontantFacture(
    paiement.facture?.montant,
    paiement.facture?.devise,
    plan?.devise ?? paiement.souscription?.devise,
    locale
  );
  const ligneDebite = phraseMontantFacture(tr, montantDebite, paiement.facture?.moyen);
  const avecFedapay = moyens.some((m) => m.code === 'fedapay');

  const payer = () => {
    if (!plan || sousMinimum) return;
    if (moyen === 'djomy' && telephone.replace(/\D/g, '').length < 8) {
      setErreurTel(
        tr(
          'Saisissez le numéro Mobile Money qui paiera (ex : 620 00 00 00).',
          'Enter the Mobile Money number that will pay (e.g. 620 00 00 00).'
        )
      );
      return;
    }
    setErreurTel('');
    paiement.payer(plan, moyen === 'djomy' ? telephone.trim() : undefined, moyen);
  };

  const changerMoyen = (m: MoyenPaiement) => {
    if (enCours) return;
    choisirMoyen(m);
    setErreurTel('');
    if (paiement.etat !== 'idle') paiement.reinitialiser();
  };

  const active = donnees?.souscription_active ?? null;
  const actif = !!donnees?.actif;
  const finDroits = donnees?.fin_des_droits || active?.date_fin || donnees?.legacy_date_fin || null;
  const prolonge = !!active?.date_fin && !!donnees?.fin_des_droits && donnees.fin_des_droits.slice(0, 10) !== active.date_fin.slice(0, 10);
  const progression = active && active.duree_jours > 0 ? Math.min(1, Math.max(0, active.jours_restants / active.duree_jours)) : 0;
  const bientotFini = actif && !!active && active.jours_restants <= 3;
  const historique = donnees?.historique ?? [];
  const jours = active?.jours_restants ?? 0;
  const periode = (p: string) => (PERIODES[p] ? tr(PERIODES[p].fr, PERIODES[p].en) : '');

  return (
    <FormScreen
      title={tr('Mon abonnement', 'My subscription')}
      subtitle={tr('Espace artisan', 'Artisan area')}
      leftIcon="back"
      fallbackHref="/artisan-espace/dashboard"
      variant="espace"
      loading={!autorise || (!donnees && !erreur)}
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormButton
          title={plan ? tr(`Payer avec ${nomMoyen}`, `Pay with ${nomMoyen}`) : tr('Choisissez une formule', 'Choose a plan')}
          icon={plan ? 'lock-closed' : undefined}
          variant={plan ? 'accent' : 'primary'}
          onPress={payer}
          loading={enCours}
          disabled={!plan || sousMinimum}
          testID="bouton-payer-abonnement-artisan"
        />
      }
    >
      {!!erreur && !donnees && (
        <FormAlert
          type="danger"
          title={tr('Chargement impossible', 'Unable to load')}
          message={erreur}
          action={<FormButton title={tr('Réessayer', 'Try again')} icon="refresh" size="small" variant="secondary" onPress={charger} />}
        />
      )}

      {donnees && (
        <>
          <Encadre style={[s.statut, actif ? s.statutActif : s.statutInactif]}>
            <View style={s.statutHaut}>
              <View style={[s.statutIcone, { backgroundColor: actif ? FORM_COLORS.success : FORM_COLORS.accent }]}>
                <Ionicons name={actif ? 'shield-checkmark' : 'lock-closed'} size={20} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.statutTitre}>{actif ? tr('Abonnement actif', 'Active subscription') : tr('Aucun abonnement actif', 'No active subscription')}</Text>
                <Text style={s.statutSousTitre}>
                  {actif
                    ? active?.libelle || tr('Abonnement artisan', 'Artisan subscription')
                    : tr(
                        'Vos clients voient votre profil, mais leurs coordonnées vous sont masquées.',
                        "Customers can see your profile, but their contact details are hidden from you."
                      )}
                </Text>
              </View>
            </View>
            {actif && (
              <>
                <View style={s.chiffres}>
                  <View style={s.chiffre}>
                    <Text style={[s.chiffreValeur, bientotFini && { color: FORM_COLORS.warning }]}>{active?.jours_restants ?? '—'}</Text>
                    <Text style={s.chiffreLibelle}>{tr('jour(s) restant(s)', jours === 1 ? 'day left' : 'days left')}</Text>
                  </View>
                  <View style={s.chiffre}>
                    <Text style={s.chiffreValeur}>{finDroits ? formaterDate(finDroits, langue) : '—'}</Text>
                    <Text style={s.chiffreLibelle}>
                      {prolonge ? tr('fin des droits cumulés', 'end of combined access') : tr('date de fin', 'end date')}
                    </Text>
                  </View>
                </View>
                {!!active && (
                  <View style={s.barre}>
                    <View
                      style={[
                        s.barreRemplie,
                        { width: `${Math.max(4, progression * 100)}%`, backgroundColor: bientotFini ? FORM_COLORS.warning : FORM_COLORS.success },
                      ]}
                    />
                  </View>
                )}
                {prolonge && !!active?.date_fin && (
                  <Text style={s.note}>
                    {tr(
                      `Formule en cours jusqu'au ${formaterDate(active.date_fin, langue)}, prolongée par un renouvellement.`,
                      `Current plan until ${formaterDate(active.date_fin, langue)}, extended by a renewal.`
                    )}
                  </Text>
                )}
              </>
            )}
          </Encadre>

          {bientotFini && (
            <FormAlert
              type="warning"
              title={tr('Votre abonnement se termine bientôt', 'Your subscription ends soon')}
              message={tr(
                "Renouvelez-le maintenant : les jours restants sont conservés et la nouvelle période commence à la fin de l'actuelle.",
                'Renew it now: your remaining days are kept and the new period starts when the current one ends.'
              )}
            />
          )}

          {!actif && (
            <FormSection title={tr("Pourquoi s'abonner ?", 'Why subscribe?')}>
              {AVANTAGES.map((a) => (
                <View key={a.fr} style={s.avantage}>
                  <Ionicons name="checkmark-circle" size={18} color={FORM_COLORS.success} />
                  <Text style={s.avantageTexte}>{tr(a.fr, a.en)}</Text>
                </View>
              ))}
              <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
                <FormLink
                  label={tr('Voir mes demandes de devis', 'View my quote requests')}
                  icon="mail-unread-outline"
                  color={FORM_COLORS.info}
                  onPress={() => router.push(route('/artisan-espace/demandes'))}
                />
              </View>
            </FormSection>
          )}

          <FormSection
            title={actif ? tr('Prolonger mon abonnement', 'Extend my subscription') : tr('Choisir une formule', 'Choose a plan')}
            description={
              avecFedapay
                ? tr(
                    'Paiement sécurisé par Mobile Money ou carte bancaire, via Djomy (Guinée) ou FedaPay (Afrique de l’Ouest).',
                    'Secure payment by Mobile Money or bank card, via Djomy (Guinea) or FedaPay (West Africa).'
                  )
                : tr(
                    'Paiement par Mobile Money (Orange Money, MTN MoMo) sur la page sécurisée Djomy.',
                    'Pay by Mobile Money (Orange Money, MTN MoMo) on the secure Djomy page.'
                  )
            }
          >
            <PlanCards cible="artisan" plans={donnees.plans} planActifId={active?.id_plan ?? null} onChoisir={choisir} />
            {!plan && <MentionPaiementSecurise moyens={moyens.map((m) => m.code)} pastille style={{ marginTop: 12 }} />}
          </FormSection>

          {plan && (
            <FormSection
              title={tr('Paiement', 'Payment')}
              right={!enCours ? <FormLink label={tr('Changer', 'Change')} icon="swap-horizontal" onPress={() => setPlan(null)} /> : null}
            >
              <View style={s.recap}>
                <View style={{ flex: 1 }}>
                  <Text style={s.recapNom}>{champ(plan, 'nom')}</Text>
                  <Text style={s.recapDetail}>
                    {tr(`${plan.duree_jours} jours`, `${plan.duree_jours} day${plan.duree_jours === 1 ? '' : 's'}`)}
                    {periode(plan.periode) ? ` · ${periode(plan.periode)}` : ''}
                    {Number(plan.economie) > 0
                      ? tr(` · économie ${formatPrix(plan.economie, plan.devise)}`, ` · save ${formatPrix(plan.economie, plan.devise)}`)
                      : ''}
                  </Text>
                </View>
                <Text style={s.recapPrix}>{formatPrix(plan.prix, plan.devise)}</Text>
              </View>
              {actif && !!finDroits && (
                <Text style={s.note}>
                  {tr(
                    `La nouvelle période commencera le ${formaterDate(finDroits, langue)}, à la fin de vos droits actuels.`,
                    `The new period will start on ${formaterDate(finDroits, langue)}, when your current access ends.`
                  )}
                </Text>
              )}
              {moyens.length > 1 && (
                <ChoixMoyenPaiement
                  moyens={moyens}
                  valeur={moyen}
                  onChange={changerMoyen}
                  montant={plan.prix}
                  devise={plan.devise}
                  desactive={enCours}
                  style={{ marginTop: 14, marginBottom: 0 }}
                />
              )}
              {moyen === 'djomy' ? (
                <FormField
                  label={tr('Numéro Mobile Money', 'Mobile Money number')}
                  required
                  error={erreurTel}
                  hint={tr(
                    'Le numéro qui validera le paiement. Vous serez redirigé vers la page de paiement Djomy.',
                    'The number that will approve the payment. You will be redirected to the Djomy payment page.'
                  )}
                  style={{ marginTop: 14 }}
                >
                  <FormInput
                    {...clavier.champ('telephone', { onSubmitEditing: payer })}
                    value={telephone}
                    onChangeText={(v) => {
                      setTelephone(v);
                      if (erreurTel) setErreurTel('');
                    }}
                    leftIcon="phone-portrait-outline"
                    placeholder={tr('ex : 620 00 00 00', 'e.g. 620 00 00 00')}
                    keyboardType="phone-pad"
                    maxLength={20}
                    editable={!enCours}
                    error={!!erreurTel}
                    accessibilityLabel={tr('Numéro Mobile Money', 'Mobile Money number')}
                    testID="champ-telephone-paiement"
                  />
                </FormField>
              ) : (
                <Text style={[s.note, { marginTop: 14 }]}>
                  {tr(
                    `Vous choisirez votre opérateur Mobile Money ou votre carte bancaire sur la page sécurisée ${nomMoyen}.`,
                    `You will choose your Mobile Money operator or bank card on the secure ${nomMoyen} page.`
                  )}
                </Text>
              )}
              <MentionPaiementSecurise moyens={[moyen]} pastille />
            </FormSection>
          )}

          {paiement.etat === 'ouverture' && (
            <FormAlert type="info" message={tr('Ouverture de la page de paiement sécurisée…', 'Opening the secure payment page…')} />
          )}
          {paiement.etat === 'verification' && (
            <FormAlert
              type="info"
              title={tr('Vérification du paiement…', 'Checking the payment…')}
              message={
                tr(
                  'Validez le paiement sur votre téléphone si on vous le demande. La confirmation arrive en quelques secondes.',
                  'Approve the payment on your phone if asked. Confirmation arrives within a few seconds.'
                ) + (ligneDebite ? `\n${ligneDebite}` : '')
              }
              action={
                <FormButton
                  title={tr('Arrêter la vérification', 'Stop checking')}
                  size="small"
                  variant="secondary"
                  onPress={paiement.reinitialiser}
                />
              }
            />
          )}
          {paiement.etat === 'reussi' && (
            <FormAlert
              type="success"
              title={tr('Paiement confirmé', 'Payment confirmed')}
              message={
                (paiement.souscription?.date_fin
                  ? tr(
                      `Votre abonnement « ${paiement.souscription.libelle} » est actif jusqu'au ${formaterDate(paiement.souscription.date_fin, langue)}. Merci !`,
                      `Your “${paiement.souscription.libelle}” subscription is active until ${formaterDate(paiement.souscription.date_fin, langue)}. Thank you!`
                    )
                  : tr('Votre abonnement est activé. Merci !', 'Your subscription is activated. Thank you!')) +
                (ligneDebite ? `\n${ligneDebite}` : '')
              }
            />
          )}
          {(paiement.etat === 'echoue' || paiement.etat === 'annule') && (
            <FormAlert
              type={paiement.etat === 'annule' ? 'warning' : 'danger'}
              title={
                paiement.etat === 'annule'
                  ? tr('Paiement non finalisé', 'Payment not completed')
                  : tr('Paiement non abouti', 'Payment failed')
              }
              message={paiement.erreur || tr("Le paiement n'a pas abouti.", 'The payment did not go through.')}
            />
          )}

          <FormSection title={tr('Historique', 'History')} divider={false}>
            {historique.length === 0 ? (
              <Text style={s.vide}>{tr('Aucune souscription pour le moment.', 'No subscriptions yet.')}</Text>
            ) : (
              historique.map((h) => {
                const st = STATUTS[h.statut] ?? STATUTS.expire;
                return (
                  <View key={h.id_souscription} style={s.ligne}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.ligneTitre}>{h.libelle}</Text>
                      <Text style={s.ligneDetail}>
                        {h.date_debut && h.date_fin
                          ? tr(
                              `Du ${formaterDate(h.date_debut, langue)} au ${formaterDate(h.date_fin, langue)}`,
                              `From ${formaterDate(h.date_debut, langue)} to ${formaterDate(h.date_fin, langue)}`
                            )
                          : tr(`Créée le ${formaterDate(h.created_at, langue)}`, `Created on ${formaterDate(h.created_at, langue)}`)}
                      </Text>
                      <Text style={s.ligneReference}>
                        {tr('Réf.', 'Ref.')} {h.reference}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Text style={s.ligneMontant}>{formatPrix(h.montant, h.devise)}</Text>
                      <View style={[s.badge, { backgroundColor: st.fond }]}>
                        <Text style={[s.badgeTexte, { color: st.couleur }]}>
                          {h.en_cours && h.statut === 'actif' ? tr('En cours', 'Current') : tr(st.fr, st.en)}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </FormSection>
        </>
      )}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  statut: { padding: 16 },
  statutActif: { backgroundColor: FORM_COLORS.successBg, borderColor: '#ABEFC6' },
  statutInactif: { backgroundColor: FORM_COLORS.warningBg, borderColor: '#FEDF89' },
  statutHaut: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statutIcone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  statutTitre: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text },
  statutSousTitre: { fontSize: 13, color: FORM_COLORS.label, marginTop: 2, lineHeight: 18 },
  chiffres: { flexDirection: 'row', gap: 10, marginTop: 14 },
  chiffre: { flex: 1, backgroundColor: '#fff', borderRadius: FORM_RADIUS.input, padding: 12 },
  chiffreValeur: { fontSize: 18, fontWeight: '800', color: FORM_COLORS.text },
  chiffreLibelle: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 2 },
  barre: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.9)', marginTop: 12, overflow: 'hidden' },
  barreRemplie: { height: '100%', borderRadius: 4 },
  note: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 10, lineHeight: 17 },
  avantage: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  avantageTexte: { flex: 1, fontSize: 14, color: FORM_COLORS.text, lineHeight: 20 },
  recap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: FORM_COLORS.screen,
    borderRadius: FORM_RADIUS.input,
    padding: 12,
  },
  recapNom: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  recapDetail: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 2 },
  recapPrix: { fontSize: 17, fontWeight: '800', color: FORM_COLORS.text },
  vide: { color: FORM_COLORS.muted, fontSize: 13.5 },
  ligne: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FORM_COLORS.divider,
  },
  ligneTitre: { fontSize: 14, fontWeight: '600', color: FORM_COLORS.text },
  ligneDetail: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  ligneReference: { fontSize: 11, color: FORM_COLORS.placeholder, marginTop: 2 },
  ligneMontant: { fontSize: 14, fontWeight: '700', color: FORM_COLORS.text },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTexte: { fontSize: 11, fontWeight: '700' },
});
