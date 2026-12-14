import AbonnementRequis from '@/components/abonnement/AbonnementRequis';
import { BadgeStatutDemande, demandeOuverte, ilYA, lieuDemande, nomClient } from '@/components/artisan-espace/demandes';
import { alerterErreur, alerterReponse, confirmer, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { formaterDate, route } from '@/components/artisan-espace/format';
import { Encadre, LigneInfo } from '@/components/artisan-espace/formulaire';
import { iconeMetier } from '@/components/artisan-espace/icones';
import {
  FORM_COLORS,
  FormAlert,
  FormButton,
  FormField,
  FormFooter,
  FormInput,
  FormLink,
  FormScreen,
  FormSection,
} from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { changerStatutDemande, estAbonnementRequis, estOk, getDemandeRecue } from '@/services/abonnements';
import type { DemandeRecue, PlanAbonnement } from '@/types/abonnement';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

type Action = 'en_cours' | 'terminee' | 'refusee';

const MAX_REPONSE = 2000;

const ouvrirLien = (url: string) =>
  Linking.openURL(url).catch(() =>
    showAlert(trad('Action impossible', 'Action failed'), trad("Aucune application n'a pu ouvrir ce lien.", 'No app was able to open this link.'))
  );

/** Détail d'une demande reçue : lecture (passe en « vue »), acceptation, réponse, fin ou refus. */
export default function DetailDemande() {
  const { tr, langue, champ } = useLangue();
  const { autorise } = useArtisanGuard();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const idDemande = Number(id);
  const [demande, setDemande] = useState<DemandeRecue | null>(null);
  const [abonnementActif, setAbonnementActif] = useState(true);
  const [reponse, setReponse] = useState('');
  const [erreurReponse, setErreurReponse] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [abonnementRequis, setAbonnementRequis] = useState<{ message?: string; plans?: PlanAbonnement[] } | null>(null);
  const clavier = useFormulaireClavier(['reponse']);

  const quitter = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(route('/artisan-espace/demandes'));
  }, []);

  const appliquer = useCallback((d: DemandeRecue, actif?: boolean) => {
    setDemande(d);
    if (typeof actif === 'boolean') setAbonnementActif(actif);
    setReponse(d.statut === 'en_cours' ? d.reponse ?? '' : '');
  }, []);

  const charger = useCallback(async () => {
    // trad() plutôt que tr : un changement de langue ne doit pas relancer le chargement (brouillon de réponse conservé).
    if (!Number.isFinite(idDemande)) {
      showAlert(trad('Introuvable', 'Not found'), trad("Cette demande n'existe pas.", 'This request does not exist.'));
      quitter();
      return;
    }
    try {
      const res = await getDemandeRecue(idDemande);
      if (estOk(res)) {
        appliquer(res.data.data, res.data.abonnement_actif !== false);
      } else {
        alerterReponse(res, trad('Demande indisponible', 'Request unavailable'));
        quitter();
      }
    } catch (e) {
      alerterErreur(e, trad('Chargement impossible', 'Unable to load'));
      quitter();
    }
  }, [idDemande, quitter, appliquer]);

  useEffect(() => {
    if (autorise) charger();
  }, [autorise, charger]);

  const agir = async (statut: Action) => {
    if (!demande || action) return;
    const texte = reponse.trim();
    if (statut === 'en_cours' && demande.statut === 'en_cours' && !texte) {
      setErreurReponse(tr('Écrivez le message à envoyer au client.', 'Write the message to send to the client.'));
      return;
    }
    if (statut === 'refusee') {
      const ok = await confirmer(
        tr('Refuser la demande', 'Decline request'),
        tr('Le client sera prévenu que vous ne pouvez pas réaliser ce travail.', 'The client will be notified that you cannot carry out this work.'),
        tr('Refuser', 'Decline')
      );
      if (!ok) return;
    }
    if (statut === 'terminee') {
      const ok = await confirmer(
        tr('Terminer la demande', 'Complete request'),
        tr(
          'Marquer ces travaux comme terminés ? Le client sera invité à laisser un avis.',
          'Mark this work as completed? The client will be invited to leave a review.'
        ),
        tr('Terminer', 'Complete')
      );
      if (!ok) return;
    }

    setAction(statut);
    try {
      const res = await changerStatutDemande(demande.id_demande, statut, texte || undefined);
      if (estOk(res)) {
        if (res.data?.data) appliquer(res.data.data as DemandeRecue, res.data.abonnement_actif);
        else await charger();
        setErreurReponse('');
        setAbonnementRequis(null);
        toastSucces(res.data?.message || tr('Demande mise à jour', 'Request updated'));
        return;
      }
      if (estAbonnementRequis(res)) {
        setAbonnementActif(false);
        setAbonnementRequis({ message: res.data?.message, plans: Array.isArray(res.data?.plans) ? res.data.plans : undefined });
        clavier.revenirEnHaut();
        toastErreur(
          tr('Abonnement requis', 'Subscription required'),
          tr('Abonnez-vous pour accepter cette demande et répondre au client.', 'Subscribe to accept this request and reply to the client.')
        );
        return;
      }
      if (res.status === 409) {
        alerterReponse(res, tr('Action impossible', 'Action failed'));
        await charger();
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      if (champs.reponse) setErreurReponse(champs.reponse);
      else alerterReponse(res, tr('Action impossible', 'Action failed'));
    } catch (e: any) {
      alerterErreur(e, tr('Action impossible', 'Action failed'));
      // 409 (transition impossible, ex. demande annulée entre-temps) : l'axios mobile la lève.
      if (e?.response?.status === 409) await charger();
    } finally {
      setAction(null);
    }
  };

  const apresPaiement = () => {
    setAbonnementRequis(null);
    charger();
  };

  const ouverte = demande ? demandeOuverte(demande.statut) : false;
  const enCours = demande?.statut === 'en_cours';
  const lieu = demande ? lieuDemande(demande) : '';
  const client = demande?.client;
  const telephone = client?.telephone?.replace(/[^\d+]/g, '') ?? '';
  const whatsapp = telephone.replace(/\D/g, '');

  const pied =
    demande && ouverte ? (
      enCours ? (
        <FormFooter>
          <FormButton
            title={tr('Terminer', 'Complete')}
            icon="checkmark-done"
            variant="secondary"
            onPress={() => agir('terminee')}
            loading={action === 'terminee'}
            disabled={!!action}
            style={{ flex: 1 }}
            testID="bouton-terminer-demande"
          />
          <FormButton
            title={tr('Envoyer', 'Send')}
            icon="send"
            onPress={() => agir('en_cours')}
            loading={action === 'en_cours'}
            disabled={!!action || !reponse.trim() || reponse.trim() === (demande.reponse ?? '').trim()}
            style={{ flex: 1.3 }}
            testID="bouton-envoyer-reponse"
          />
        </FormFooter>
      ) : (
        <FormFooter>
          <FormButton
            title={tr('Refuser', 'Decline')}
            icon="close"
            variant="secondary"
            onPress={() => agir('refusee')}
            loading={action === 'refusee'}
            disabled={!!action}
            style={{ flex: 1 }}
            testID="bouton-refuser-demande"
          />
          <FormButton
            title={tr('Accepter', 'Accept')}
            icon="checkmark"
            onPress={() => agir('en_cours')}
            loading={action === 'en_cours'}
            disabled={!!action}
            style={{ flex: 1.3 }}
            testID="bouton-accepter-demande"
          />
        </FormFooter>
      )
    ) : undefined;

  return (
    <FormScreen
      title={tr('Demande de devis', 'Quote request')}
      subtitle={demande ? tr(`Reçue ${ilYA(demande.created_at, langue)}`, `Received ${ilYA(demande.created_at, langue)}`) : undefined}
      leftIcon="back"
      fallbackHref={route('/artisan-espace/demandes')}
      loading={!autorise || !demande}
      scrollViewProps={clavier.propsScrollView}
      variant="espace"
      footer={pied}
    >
      {demande && client && (
        <>
          {abonnementRequis && (
            <AbonnementRequis cible="artisan" message={abonnementRequis.message} plans={abonnementRequis.plans} onPaye={apresPaiement} />
          )}

          <View style={s.haut}>
            <BadgeStatutDemande statut={demande.statut} />
            {!!demande.metier && (
              <View style={s.metier}>
                <Ionicons name={iconeMetier(demande.metier)} size={13} color={FORM_COLORS.text} />
                <Text style={s.metierTexte}>{champ(demande.metier, 'nom')}</Text>
              </View>
            )}
          </View>
          <Text style={s.titre}>{demande.titre}</Text>
          <Text style={s.description}>{demande.description}</Text>

          <FormSection title={tr('Détails', 'Details')} style={{ marginTop: 18 }}>
            <LigneInfo icone="location-outline" libelle={tr('Lieu', 'Location')} valeur={lieu} />
            <LigneInfo icone="calendar-outline" libelle={tr('Date souhaitée', 'Preferred date')} valeur={formaterDate(demande.date_souhaitee, langue)} />
            <LigneInfo icone="cash-outline" libelle={tr('Budget', 'Budget')} valeur={demande.budget} />
            <LigneInfo icone="time-outline" libelle={tr('Reçue le', 'Received on')} valeur={formaterDate(demande.created_at, langue)} dernier />
          </FormSection>

          <FormSection title={tr('Client', 'Client')}>
            <LigneInfo icone="person-outline" libelle={tr('Nom', 'Name')} valeur={nomClient(demande, langue)} />
            {demande.contact_visible ? (
              <>
                <LigneInfo
                  icone="call-outline"
                  libelle={tr('Téléphone', 'Phone')}
                  valeur={client.telephone}
                  onPress={telephone ? () => ouvrirLien(`tel:${telephone}`) : undefined}
                />
                <LigneInfo
                  icone="mail-outline"
                  libelle={tr('E-mail', 'Email')}
                  valeur={client.email}
                  onPress={client.email ? () => ouvrirLien(`mailto:${client.email}`) : undefined}
                />
                <LigneInfo icone="home-outline" libelle={tr('Adresse', 'Address')} valeur={client.adresse} dernier />
                {(!!telephone || !!client.email) && (
                  <View style={s.contacts}>
                    {!!telephone && (
                      <FormButton
                        title={tr('Appeler', 'Call')}
                        icon="call"
                        size="small"
                        variant="secondary"
                        onPress={() => ouvrirLien(`tel:${telephone}`)}
                        style={{ flex: 1 }}
                      />
                    )}
                    {whatsapp.length >= 8 && (
                      <FormButton title="WhatsApp" icon="logo-whatsapp" size="small" variant="secondary" onPress={() => ouvrirLien(`https://wa.me/${whatsapp}`)} style={{ flex: 1 }} />
                    )}
                    {!!client.email && (
                      <FormButton
                        title={tr('E-mail', 'Email')}
                        icon="mail"
                        size="small"
                        variant="secondary"
                        onPress={() => ouvrirLien(`mailto:${client.email}`)}
                        style={{ flex: 1 }}
                      />
                    )}
                  </View>
                )}
              </>
            ) : (
              <>
                <LigneInfo icone="call-outline" libelle={tr('Téléphone', 'Phone')} valeur={tr('Masqué', 'Hidden')} />
                <LigneInfo icone="mail-outline" libelle={tr('E-mail', 'Email')} valeur={tr('Masqué', 'Hidden')} />
                <LigneInfo icone="home-outline" libelle={tr('Adresse', 'Address')} valeur={tr('Masquée', 'Hidden')} dernier />
                {!abonnementRequis && (
                  <View style={{ marginTop: 12 }}>
                    <AbonnementRequis
                      cible="artisan"
                      message={
                        demande.message_incitation ||
                        tr(
                          'Abonnez-vous pour voir les coordonnées complètes de ce client et lui répondre.',
                          "Subscribe to see this client's full contact details and reply to them."
                        )
                      }
                      onPaye={apresPaiement}
                    />
                  </View>
                )}
              </>
            )}
          </FormSection>

          <FormSection title={tr('Votre réponse', 'Your reply')} divider={false}>
            {!!demande.reponse && (!ouverte || enCours) && (
              <Encadre>
                <View style={s.reponseHaut}>
                  <Ionicons name="return-down-forward" size={14} color={FORM_COLORS.muted} />
                  <Text style={s.reponseTitre}>{tr('Dernier message envoyé', 'Last message sent')}</Text>
                  {!!demande.repondu_at && <Text style={s.reponseDate}>{formaterDate(demande.repondu_at, langue)}</Text>}
                </View>
                <Text style={s.reponseTexte}>{demande.reponse}</Text>
              </Encadre>
            )}

            {ouverte ? (
              <>
                <FormField
                  label={enCours ? tr('Message au client', 'Message to the client') : tr('Message (facultatif)', 'Message (optional)')}
                  error={erreurReponse}
                  hint={
                    enCours
                      ? tr(
                          `Précisez un devis, une date de passage… (${reponse.length} / ${MAX_REPONSE})`,
                          `Specify a quote, a visit date… (${reponse.length} / ${MAX_REPONSE})`
                        )
                      : tr(
                          `Accompagne votre acceptation ou votre refus. (${reponse.length} / ${MAX_REPONSE})`,
                          `Sent along with your acceptance or refusal. (${reponse.length} / ${MAX_REPONSE})`
                        )
                  }
                >
                  <FormInput
                    {...clavier.champ('reponse', { multiligne: true })}
                    value={reponse}
                    onChangeText={(v) => {
                      setReponse(v);
                      if (erreurReponse) setErreurReponse('');
                    }}
                    placeholder={
                      enCours
                        ? tr(
                            'ex : Je passe jeudi à 10 h pour le diagnostic. Devis : 250 000 GNF fournitures comprises.',
                            'e.g. I will come by on Thursday at 10 am for the assessment. Quote: 250,000 GNF including supplies.'
                          )
                        : tr(
                            'ex : Bonjour, je suis disponible cette semaine. Je vous appelle pour fixer un rendez-vous.',
                            'e.g. Hello, I am available this week. I will call you to set up an appointment.'
                          )
                    }
                    maxLength={MAX_REPONSE}
                    error={!!erreurReponse}
                    testID="champ-reponse-demande"
                  />
                </FormField>
                {!abonnementActif && (
                  <FormAlert
                    type="info"
                    message={tr(
                      "Refuser une demande reste possible sans abonnement. Pour l'accepter ou répondre, un abonnement artisan est nécessaire.",
                      'You can still decline a request without a subscription. To accept it or reply, an artisan subscription is required.'
                    )}
                  />
                )}
                {enCours && (
                  <View style={{ alignItems: 'flex-start' }}>
                    <FormLink
                      label={tr('Refuser cette demande', 'Decline this request')}
                      icon="close-circle-outline"
                      color={FORM_COLORS.danger}
                      onPress={() => agir('refusee')}
                    />
                  </View>
                )}
              </>
            ) : (
              <FormAlert
                type={demande.statut === 'terminee' ? 'success' : 'info'}
                message={
                  demande.statut === 'terminee'
                    ? tr(
                        'Travaux terminés. Le client a été invité à laisser un avis sur votre profil.',
                        'Work completed. The client has been invited to leave a review on your profile.'
                      )
                    : demande.statut === 'refusee'
                      ? tr('Vous avez refusé cette demande.', 'You declined this request.')
                      : tr('Le client a annulé cette demande.', 'The client cancelled this request.')
                }
              />
            )}
          </FormSection>
          {clavier.espaceClavier}
        </>
      )}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  haut: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  metier: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  metierTexte: { fontSize: 11.5, fontWeight: '700', color: FORM_COLORS.text },
  titre: { fontSize: 19, fontWeight: '700', color: FORM_COLORS.text, marginTop: 12 },
  description: { fontSize: 14.5, color: FORM_COLORS.label, lineHeight: 21, marginTop: 8 },
  contacts: { flexDirection: 'row', gap: 8, marginTop: 12 },
  reponseHaut: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reponseTitre: { flex: 1, fontSize: 12.5, fontWeight: '700', color: FORM_COLORS.label },
  reponseDate: { fontSize: 12, color: FORM_COLORS.muted },
  reponseTexte: { fontSize: 14, color: FORM_COLORS.text, lineHeight: 20, marginTop: 6 },
});
