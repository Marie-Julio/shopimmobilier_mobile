import { lienTelephone, lienWhatsapp } from '@/components/artisans/utils';
import GardeConnexion from '@/components/compte/GardeConnexion';
import {
  COULEURS_COMPTE,
  dateHeure,
  dateLongue,
  messageErreur,
  STATUTS_DEMANDE,
  STATUTS_DEMANDE_OUVERTS,
} from '@/components/compte/outils';
import { AvatarCompte, Carte, EtatVide, Pastille } from '@/components/compte/ui';
import { FORM_COLORS, FormAlert, FormButton, FormScreen } from '@/components/form';
import { rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { annulerDemande, estOk, getMaDemande } from '@/services/abonnements';
import type { DemandeClient } from '@/types/abonnement';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

type NomIcone = keyof typeof Ionicons.glyphMap;

function Info({ icone, libelle, valeur }: { icone: NomIcone; libelle: string; valeur?: string | null }) {
  if (!valeur) return null;
  return (
    <View style={s.info}>
      <Ionicons name={icone} size={17} color={COULEURS_COMPTE.accent} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={s.infoLibelle}>{libelle}</Text>
        <Text style={s.infoValeur}>{valeur}</Text>
      </View>
    </View>
  );
}

function BoutonContact({ icone, libelle, couleur, url }: { icone: NomIcone; libelle: string; couleur: string; url: string }) {
  const { tr } = useLangue();
  return (
    <Pressable
      onPress={() => Linking.openURL(url).catch(() => showAlert(tr('Impossible d’ouvrir', 'Unable to open'), url))}
      style={({ pressed }) => [s.contact, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel={libelle}
    >
      <View style={[s.contactIcone, { backgroundColor: couleur }]}>
        <Ionicons name={icone} size={18} color="#fff" />
      </View>
      <Text style={s.contactTexte}>{libelle}</Text>
    </Pressable>
  );
}

function DetailDemande() {
  const { tr, champ, locale } = useLangue();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [demande, setDemande] = useState<DemandeClient | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annulation, setAnnulation] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const res = await getMaDemande(Number(id));
      if (estOk(res)) setDemande(res.data.data);
      else {
        if (res.status === 401) rafraichirSession();
        setErreur(
          res.status === 404
            ? tr('Cette demande est introuvable.', 'This request could not be found.')
            : messageErreur(res, tr('Impossible de charger cette demande.', 'Unable to load this request.'))
        );
      }
    } catch (e) {
      setErreur(messageErreur(e, tr('Impossible de charger cette demande.', 'Unable to load this request.')));
    } finally {
      setChargement(false);
    }
  }, [id, tr]);

  useEffect(() => {
    charger();
  }, [charger]);

  const annuler = () =>
    showAlert(
      tr('Annuler la demande', 'Cancel the request'),
      tr(
        'L’artisan ne pourra plus y répondre. Confirmez-vous l’annulation ?',
        'The tradesperson will no longer be able to reply. Do you confirm the cancellation?'
      ),
      [
        { text: tr('Non', 'No'), style: 'cancel' },
        {
          text: tr('Annuler la demande', 'Cancel the request'),
          style: 'destructive',
          onPress: async () => {
            setAnnulation(true);
            try {
              const res = await annulerDemande(Number(id));
              if (estOk(res)) {
                Toast.show({ type: 'success', text1: tr('Demande annulée', 'Request cancelled'), visibilityTime: 2000 });
                await charger();
              } else {
                showAlert(
                  tr('Annulation impossible', 'Unable to cancel'),
                  messageErreur(res, tr('Cette demande ne peut plus être annulée.', 'This request can no longer be cancelled.'))
                );
              }
            } catch (e) {
              showAlert(tr('Annulation impossible', 'Unable to cancel'), messageErreur(e));
            } finally {
              setAnnulation(false);
            }
          },
        },
      ]
    );

  const ouverte = !!demande && STATUTS_DEMANDE_OUVERTS.includes(demande.statut);
  const statut = demande ? STATUTS_DEMANDE[demande.statut] ?? STATUTS_DEMANDE.nouvelle : null;
  const contact = demande?.contact_artisan;
  const aContact = !!(contact?.telephone || contact?.whatsapp || contact?.email_pro);

  return (
    <FormScreen
      title={tr('Ma demande', 'My request')}
      subtitle={demande ? tr(`N° ${demande.id_demande}`, `No. ${demande.id_demande}`) : undefined}
      leftIcon="back"
      fallbackHref={'/compte/demandes' as Href}
      variant="list"
      loading={chargement}
      footer={
        ouverte ? (
          <FormButton
            title={tr('Annuler la demande', 'Cancel the request')}
            variant="danger"
            icon="close-circle-outline"
            onPress={annuler}
            loading={annulation}
            testID="bouton-annuler-demande"
          />
        ) : undefined
      }
    >
      {erreur || !demande ? (
        <EtatVide
          icone="alert-circle-outline"
          titre={tr('Demande indisponible', 'Request unavailable')}
          texte={erreur ?? undefined}
          action={<FormButton title={tr('Réessayer', 'Try again')} onPress={charger} />}
        />
      ) : (
        <>
          <Carte onPress={demande.artisan?.slug ? () => router.push(`/artisans/${demande.artisan.slug}` as Href) : undefined}>
            <View style={s.ligne}>
              <AvatarCompte nom={demande.artisan?.nom_affiche || tr('Artisan', 'Tradesperson')} photo={demande.artisan?.photo_profil} taille={48} />
              <View style={{ flex: 1 }}>
                <View style={s.nomLigne}>
                  <Text style={s.artisan} numberOfLines={1}>{demande.artisan?.nom_affiche}</Text>
                  {demande.artisan?.verifie ? <Ionicons name="checkmark-circle" size={15} color={COULEURS_COMPTE.primaire} /> : null}
                </View>
                <Text style={s.meta} numberOfLines={1}>
                  {[champ(demande.artisan?.metier_principal, 'nom'), demande.artisan?.ville].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.muted} />
            </View>
            {aContact ? (
              <View style={s.contacts}>
                {contact?.telephone ? (
                  <BoutonContact
                    icone="call"
                    libelle={tr('Appeler', 'Call')}
                    couleur={COULEURS_COMPTE.primaire}
                    url={lienTelephone(contact.telephone)}
                  />
                ) : null}
                {contact?.whatsapp ? (
                  <BoutonContact
                    icone="logo-whatsapp"
                    libelle="WhatsApp"
                    couleur={COULEURS_COMPTE.whatsapp}
                    url={lienWhatsapp(
                      contact.whatsapp,
                      tr(
                        `Bonjour, je vous contacte au sujet de ma demande « ${demande.titre} » sur ShopImmobilier.`,
                        `Hello, I am contacting you about my request “${demande.titre}” on ShopImmobilier.`
                      )
                    )}
                  />
                ) : null}
                {contact?.email_pro ? (
                  <BoutonContact
                    icone="mail"
                    libelle={tr('E-mail', 'Email')}
                    couleur={COULEURS_COMPTE.accent}
                    url={`mailto:${contact.email_pro}?subject=${encodeURIComponent(
                      tr(`Demande de devis : ${demande.titre}`, `Quote request: ${demande.titre}`)
                    )}`}
                  />
                ) : null}
              </View>
            ) : null}
          </Carte>

          <Carte>
            <View style={s.entete}>
              {statut ? <Pastille libelle={statut.libelle} couleur={statut.couleur} fond={statut.fond} /> : null}
              {demande.gratuite ? (
                <Pastille libelle={tr('Demande gratuite', 'Free request')} couleur={FORM_COLORS.muted} fond={COULEURS_COMPTE.grisPale} />
              ) : null}
            </View>
            <Text style={s.titre}>{demande.titre}</Text>
            <Text style={s.date}>
              {tr(`Envoyée le ${dateHeure(demande.created_at, locale)}`, `Sent on ${dateHeure(demande.created_at, locale)}`)}
            </Text>
            <Text style={s.description}>{demande.description}</Text>
            <View style={s.infos}>
              <Info icone="construct-outline" libelle={tr('Métier', 'Trade')} valeur={champ(demande.metier, 'nom')} />
              <Info
                icone="location-outline"
                libelle={tr('Lieu', 'Location')}
                valeur={[demande.quartier, demande.commune, demande.ville].filter(Boolean).join(', ')}
              />
              <Info icone="home-outline" libelle={tr('Adresse', 'Address')} valeur={demande.adresse} />
              <Info
                icone="calendar-outline"
                libelle={tr('Date souhaitée', 'Preferred date')}
                valeur={dateLongue(demande.date_souhaitee, locale)}
              />
              <Info icone="cash-outline" libelle={tr('Budget', 'Budget')} valeur={demande.budget} />
              <Info icone="call-outline" libelle={tr('Téléphone communiqué', 'Phone number provided')} valeur={demande.telephone} />
              <Info
                icone="eye-outline"
                libelle={tr('Vue par l’artisan', 'Seen by the tradesperson')}
                valeur={demande.vue_at ? dateHeure(demande.vue_at, locale) : null}
              />
            </View>
          </Carte>

          {demande.reponse ? (
            <Carte style={s.reponse}>
              <View style={s.reponseEntete}>
                <Ionicons name="chatbubble-ellipses" size={16} color={COULEURS_COMPTE.succes} />
                <Text style={s.reponseTitre}>{tr('Réponse de l’artisan', 'Reply from the tradesperson')}</Text>
                {demande.repondu_at ? <Text style={s.date}>· {dateHeure(demande.repondu_at, locale)}</Text> : null}
              </View>
              <Text style={s.description}>{demande.reponse}</Text>
            </Carte>
          ) : ouverte ? (
            <FormAlert
              type="info"
              message={tr(
                'L’artisan a été prévenu de votre demande. Vous recevrez une notification dès qu’il y répondra.',
                'The tradesperson has been notified of your request. You will get a notification as soon as they reply.'
              )}
            />
          ) : null}
        </>
      )}
    </FormScreen>
  );
}

export default function DemandeScreen() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Ma demande', 'My request')}
      message={tr('Connectez-vous pour consulter vos demandes de devis.', 'Sign in to view your quote requests.')}
    >
      <DetailDemande />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nomLigne: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  artisan: { fontSize: 15.5, fontWeight: '700', color: FORM_COLORS.text, flexShrink: 1 },
  meta: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  contacts: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: FORM_COLORS.divider },
  contact: { alignItems: 'center', gap: 5, minWidth: 70 },
  contactIcone: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  contactTexte: { fontSize: 12, fontWeight: '700', color: FORM_COLORS.text },
  entete: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  titre: { fontSize: 18, fontWeight: '800', color: FORM_COLORS.text, marginTop: 10 },
  date: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 3 },
  description: { fontSize: 14, color: FORM_COLORS.label, lineHeight: 20, marginTop: 10 },
  infos: { gap: 12, marginTop: 14 },
  info: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  infoLibelle: { fontSize: 11, color: FORM_COLORS.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  infoValeur: { fontSize: 14, color: FORM_COLORS.text, fontWeight: '500', marginTop: 1 },
  reponse: { borderColor: '#ABEFC6', backgroundColor: COULEURS_COMPTE.succesPale },
  reponseEntete: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  reponseTitre: { fontSize: 14.5, fontWeight: '700', color: COULEURS_COMPTE.succes },
});
