/**
 * Paiement d'une formule choisie : récapitulatif, choix du moyen (Djomy /
 * FedaPay, logos officiels), numéro Mobile Money (Djomy), bouton « Payer avec … »,
 * mention « Paiement sécurisé par … » + logo, suivi de la vérification et résultat.
 *
 *   <PaiementPlan plan={plan} onAnnuler={() => setPlan(null)} onPaye={recharger} />
 */
import ChoixMoyenPaiement from '@/components/abonnement/ChoixMoyenPaiement';
import { MentionPaiementSecurise } from '@/components/abonnement/LogosPaiement';
import useMoyensPaiement, { NOMS_MOYENS, phraseMontantFacture } from '@/components/abonnement/useMoyensPaiement';
import usePaiementAbonnement from '@/components/abonnement/usePaiementAbonnement';
import { COULEURS_COMPTE } from '@/components/compte/outils';
import { FORM_COLORS, FORM_RADIUS, FormAlert, FormButton, FormField, FormInput } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import {
  dateAbonnement,
  dureeAbonnement,
  estimerMontant,
  formatMontantFacture,
  formatPrix,
  nomSouscription,
} from '@/services/abonnements';
import type { MoyenPaiement, PlanAbonnement, Souscription } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export interface PaiementPlanProps {
  plan: PlanAbonnement;
  /** « Changer de formule » (masqué si absent). */
  onAnnuler?: () => void;
  onPaye?: (souscription: Souscription | null) => void;
}

export default function PaiementPlan({ plan, onAnnuler, onPaye }: PaiementPlanProps) {
  const { tr, langue, locale, champ } = useLangue();
  const { utilisateur } = useSession();
  const paiement = usePaiementAbonnement();
  const { moyens, moyen, detail, choisir } = useMoyensPaiement();
  const [telephone, setTelephone] = useState('');
  const [erreurTel, setErreurTel] = useState(false);
  const notifie = useRef(false);
  const enCours = paiement.etat === 'ouverture' || paiement.etat === 'verification';
  const nomMoyen = NOMS_MOYENS[moyen];
  const sousMinimum = estimerMontant(detail, plan.prix, plan.devise).sousMinimum;
  const montantDebite = formatMontantFacture(paiement.facture?.montant, paiement.facture?.devise, plan.devise, locale);
  const ligneDebite = phraseMontantFacture(tr, montantDebite, paiement.facture?.moyen);
  const messageTel = erreurTel
    ? tr(
        'Saisissez le numéro Mobile Money qui paiera (ex : 620 00 00 00).',
        'Enter the Mobile Money number that will pay (e.g. 620 00 00 00).'
      )
    : null;

  useEffect(() => {
    if (utilisateur?.telephone) setTelephone((t) => t || String(utilisateur.telephone));
  }, [utilisateur?.telephone]);

  useEffect(() => {
    if (paiement.etat === 'reussi' && !notifie.current) {
      notifie.current = true;
      onPaye?.(paiement.souscription);
    }
  }, [paiement.etat, paiement.souscription, onPaye]);

  const payer = () => {
    if (sousMinimum) return;
    if (moyen === 'djomy' && telephone.replace(/\D/g, '').length < 8) {
      setErreurTel(true);
      return;
    }
    setErreurTel(false);
    notifie.current = false;
    paiement.payer(plan, moyen === 'djomy' ? telephone : undefined, moyen);
  };

  const changerMoyen = (m: MoyenPaiement) => {
    if (enCours) return;
    choisir(m);
    setErreurTel(false);
    if (paiement.etat !== 'idle') paiement.reinitialiser();
  };

  if (paiement.etat === 'reussi') {
    const s = paiement.souscription;
    const nom = s ? nomSouscription(s, [plan], langue) : '';
    const debut = dateAbonnement(s?.date_debut, locale);
    const fin = dateAbonnement(s?.date_fin, locale);
    const confirmation = s?.date_fin
      ? tr(
          `Votre abonnement « ${nom} » est actif du ${debut} au ${fin}. Merci !`,
          `Your “${nom}” subscription is active from ${debut} to ${fin}. Thank you!`
        )
      : tr('Votre abonnement est activé. Merci !', 'Your subscription is now active. Thank you!');
    return (
      <FormAlert
        type="success"
        title={tr('Paiement confirmé', 'Payment confirmed')}
        message={ligneDebite ? `${confirmation}\n${ligneDebite}` : confirmation}
      />
    );
  }

  const economie = formatPrix(plan.economie, plan.devise, locale);
  const prix = formatPrix(plan.prix, plan.devise, locale);

  return (
    <View style={st.panneau} testID="paiement-plan">
      <View style={st.recap}>
        <View style={{ flex: 1 }}>
          <Text style={st.recapNom}>{champ(plan, 'nom')}</Text>
          <Text style={st.recapDetail}>
            {dureeAbonnement(plan.duree_jours, langue)}
            {Number(plan.economie) > 0 ? tr(` · économie ${economie}`, ` · save ${economie}`) : ''}
          </Text>
        </View>
        <Text style={st.recapPrix}>{prix}</Text>
      </View>
      {onAnnuler && !enCours ? (
        <Pressable
          onPress={() => {
            paiement.reinitialiser();
            onAnnuler();
          }}
          hitSlop={8}
          style={st.changer}
        >
          <Ionicons name="swap-horizontal" size={14} color={COULEURS_COMPTE.primaire} />
          <Text style={st.changerTexte}>{tr('Changer de formule', 'Change plan')}</Text>
        </Pressable>
      ) : (
        <View style={{ height: 12 }} />
      )}

      {moyens.length > 1 ? (
        <ChoixMoyenPaiement
          moyens={moyens}
          valeur={moyen}
          onChange={changerMoyen}
          montant={plan.prix}
          devise={plan.devise}
          desactive={enCours}
        />
      ) : null}

      {moyen === 'djomy' ? (
        <FormField
          label={tr('Numéro Mobile Money', 'Mobile Money number')}
          required
          error={messageTel}
          hint={tr(
            'Orange Money ou MTN MoMo. Vous validerez le paiement sur la page sécurisée Djomy.',
            'Orange Money or MTN MoMo. You will confirm the payment on the secure Djomy page.'
          )}
        >
          <FormInput
            value={telephone}
            onChangeText={(v) => {
              setTelephone(v);
              if (erreurTel) setErreurTel(false);
            }}
            placeholder={tr('ex : 620 00 00 00', 'e.g. 620 00 00 00')}
            keyboardType="phone-pad"
            leftIcon="phone-portrait-outline"
            editable={!enCours}
            error={messageTel}
            maxLength={20}
            testID="abonnement-telephone"
          />
        </FormField>
      ) : (
        <Text style={st.consigne}>
          {tr(
            `Vous choisirez votre opérateur Mobile Money ou votre carte bancaire sur la page sécurisée ${nomMoyen}.`,
            `You will choose your Mobile Money operator or bank card on the secure ${nomMoyen} page.`
          )}
        </Text>
      )}

      {paiement.etat === 'ouverture' ? (
        <FormAlert type="info" message={tr('Ouverture de la page de paiement sécurisée…', 'Opening the secure payment page…')} />
      ) : null}
      {paiement.etat === 'verification' ? (
        <FormAlert
          type="info"
          title={tr('Vérification du paiement…', 'Checking the payment…')}
          message={
            tr(
              'Validez le paiement sur votre téléphone si on vous le demande. La confirmation arrive en quelques secondes.',
              'Approve the payment on your phone if prompted. Confirmation arrives within a few seconds.'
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
      ) : null}
      {paiement.etat === 'echoue' || paiement.etat === 'annule' ? (
        <FormAlert
          type={paiement.etat === 'annule' ? 'warning' : 'danger'}
          title={
            paiement.etat === 'annule'
              ? tr('Paiement non finalisé', 'Payment not completed')
              : tr('Paiement non abouti', 'Payment failed')
          }
          message={paiement.erreur || tr('Le paiement n’a pas abouti.', 'The payment did not go through.')}
        />
      ) : null}

      <FormButton
        title={
          paiement.etat === 'echoue' || paiement.etat === 'annule'
            ? tr(`Réessayer avec ${nomMoyen}`, `Retry with ${nomMoyen}`)
            : tr(`Payer avec ${nomMoyen}`, `Pay with ${nomMoyen}`)
        }
        variant="accent"
        icon="lock-closed"
        loading={enCours}
        disabled={sousMinimum}
        onPress={payer}
        testID="bouton-payer-abonnement"
      />
      <MentionPaiementSecurise moyens={[moyen]} />
    </View>
  );
}

const st = StyleSheet.create({
  panneau: { backgroundColor: '#fff', borderRadius: FORM_RADIUS.input, padding: 14 },
  recap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recapNom: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  recapDetail: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 2 },
  recapPrix: { fontSize: 17, fontWeight: '800', color: FORM_COLORS.text },
  changer: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 6, marginBottom: 14 },
  changerTexte: { fontSize: 12.5, fontWeight: '700', color: COULEURS_COMPTE.primaire },
  consigne: { fontSize: 12.5, color: FORM_COLORS.muted, lineHeight: 17, marginBottom: 14 },
});
