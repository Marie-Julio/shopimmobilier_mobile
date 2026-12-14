import AbonnementRequis from '@/components/abonnement/AbonnementRequis';
import { lienTelephone, lienWhatsapp } from '@/components/artisans/utils';
import BandeauQuota from '@/components/compte/BandeauQuota';
import GardeConnexion from '@/components/compte/GardeConnexion';
import { aujourdhuiIso, COULEURS_COMPTE, erreursChamps, marquerArtisanContacte, messageErreur } from '@/components/compte/outils';
import { AvatarCompte, Carte, EtatVide } from '@/components/compte/ui';
import {
  FORM_COLORS,
  FormAlert,
  FormButton,
  FormDateInput,
  FormField,
  FormFooter,
  FormInput,
  FormRow,
  FormScreen,
  FormSection,
  FormSelect,
} from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { rafraichirSession, useSession } from '@/hooks/useSession';
import { trad, useLangue } from '@/i18n';
import { obtenirArtisan } from '@/services/artisansPublic';
import { creerDemande, estAbonnementRequis, estOk, getQuotaDemandes } from '@/services/abonnements';
import type { DemandeClient, PlanAbonnement, QuotaDemandes } from '@/types/abonnement';
import type { ArtisanDetail } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

type Champ = 'titre' | 'description' | 'ville' | 'commune' | 'quartier' | 'adresse' | 'budget' | 'telephone';

type Formulaire = Record<Champ, string> & { id_metier: number | null; date_souhaitee: string | null };

const MIN_DESCRIPTION = 20;
const MAX_DESCRIPTION = 3000;

function ContactArtisan({ demande }: { demande: DemandeClient }) {
  const { tr } = useLangue();
  const c = demande.contact_artisan;
  const boutons: { cle: string; libelle: string; icone: keyof typeof Ionicons.glyphMap; couleur: string; url: string }[] = [];
  if (c?.telephone) boutons.push({ cle: 'tel', libelle: tr('Appeler', 'Call'), icone: 'call', couleur: COULEURS_COMPTE.primaire, url: lienTelephone(c.telephone) });
  if (c?.whatsapp) {
    boutons.push({
      cle: 'wa',
      libelle: 'WhatsApp',
      icone: 'logo-whatsapp',
      couleur: COULEURS_COMPTE.whatsapp,
      url: lienWhatsapp(
        c.whatsapp,
        tr(
          `Bonjour, je viens de vous envoyer une demande de devis « ${demande.titre} » sur ShopImmobilier.`,
          `Hello, I have just sent you a quote request “${demande.titre}” on ShopImmobilier.`
        )
      ),
    });
  }
  if (c?.email_pro) {
    boutons.push({
      cle: 'mail',
      libelle: tr('E-mail', 'Email'),
      icone: 'mail',
      couleur: COULEURS_COMPTE.accent,
      url: `mailto:${c.email_pro}?subject=${encodeURIComponent(tr(`Demande de devis : ${demande.titre}`, `Quote request: ${demande.titre}`))}`,
    });
  }
  if (!boutons.length) return null;
  return (
    <Carte>
      <Text style={s.blocTitre}>{tr('Coordonnées de l’artisan', 'Artisan’s contact details')}</Text>
      <Text style={s.blocTexte}>{tr('Vous pouvez aussi le contacter directement :', 'You can also contact them directly:')}</Text>
      <View style={s.contacts}>
        {boutons.map((b) => (
          <Pressable key={b.cle} onPress={() => Linking.openURL(b.url).catch(() => {})} style={s.contact} accessibilityRole="button" accessibilityLabel={b.libelle}>
            <View style={[s.contactIcone, { backgroundColor: b.couleur }]}>
              <Ionicons name={b.icone} size={18} color="#fff" />
            </View>
            <Text style={s.contactTexte}>{b.libelle}</Text>
          </Pressable>
        ))}
      </View>
    </Carte>
  );
}

function FormulaireDevis() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { utilisateur } = useSession();
  const { tr, champ } = useLangue();
  const [artisan, setArtisan] = useState<ArtisanDetail | null>(null);
  const [etat, setEtat] = useState<'chargement' | 'pret' | 'introuvable' | 'erreur'>('chargement');
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaDemandes | null>(null);
  const [form, setForm] = useState<Formulaire>({
    titre: '',
    description: '',
    ville: '',
    commune: '',
    quartier: '',
    adresse: '',
    budget: '',
    telephone: '',
    id_metier: null,
    date_souhaitee: null,
  });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [envoi, setEnvoi] = useState(false);
  const [abonnement, setAbonnement] = useState<{ message?: string; plans?: PlanAbonnement[] } | null>(null);
  const [envoyee, setEnvoyee] = useState<DemandeClient | null>(null);
  const clavier = useFormulaireClavier<Champ>(['titre', 'description', 'ville', 'commune', 'quartier', 'adresse', 'budget', 'telephone']);

  const chargerQuota = useCallback(async () => {
    try {
      const res = await getQuotaDemandes();
      if (estOk(res)) setQuota(res.data.data);
      else if (res.status === 401) rafraichirSession();
    } catch {
      // Le quota est aussi vérifié par le serveur à l'envoi.
    }
  }, []);

  const charger = useCallback(async () => {
    setEtat('chargement');
    setErreurChargement(null);
    try {
      const a = await obtenirArtisan(String(id));
      if (!a) {
        setEtat('introuvable');
        return;
      }
      setArtisan(a);
      const principal = a.metier_principal ?? a.metiers?.find((m) => m.principal) ?? a.metiers?.[0] ?? null;
      setForm((f) => ({
        ...f,
        id_metier: f.id_metier ?? principal?.id_metier ?? null,
        ville: f.ville || a.ville || '',
      }));
      setEtat('pret');
    } catch (e: any) {
      setErreurChargement(e?.message || trad('Impossible de charger cet artisan.', 'Unable to load this artisan.'));
      setEtat('erreur');
    }
  }, [id]);

  useEffect(() => {
    charger();
    chargerQuota();
  }, [charger, chargerQuota]);

  useEffect(() => {
    if (utilisateur?.telephone) setForm((f) => (f.telephone ? f : { ...f, telephone: String(utilisateur.telephone) }));
  }, [utilisateur?.telephone]);

  const maj = (cle: Champ) => (v: string) => {
    setForm((p) => ({ ...p, [cle]: v }));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  const valider = () => {
    const e: Record<string, string> = {};
    const titre = form.titre.trim();
    const description = form.description.trim();
    if (titre.length < 5) {
      e.titre = tr(
        'Décrivez votre besoin en quelques mots (5 caractères minimum).',
        'Describe your need in a few words (at least 5 characters).'
      );
    } else if (titre.length > 150) e.titre = tr('150 caractères maximum.', '150 characters maximum.');
    if (description.length < MIN_DESCRIPTION) {
      e.description = tr(
        `Donnez plus de détails (${MIN_DESCRIPTION} caractères minimum).`,
        `Please give more details (at least ${MIN_DESCRIPTION} characters).`
      );
    } else if (description.length > MAX_DESCRIPTION) {
      e.description = tr(`${MAX_DESCRIPTION} caractères maximum.`, `${MAX_DESCRIPTION} characters maximum.`);
    }
    if (form.budget.trim().length > 120) e.budget = tr('120 caractères maximum.', '120 characters maximum.');
    if (form.telephone.trim() && form.telephone.replace(/\D/g, '').length < 8) {
      e.telephone = tr('Numéro de téléphone invalide.', 'Invalid phone number.');
    }
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const envoyer = async () => {
    if (!artisan || envoi) return;
    if (!valider()) {
      clavier.revenirEnHaut();
      return;
    }
    setEnvoi(true);
    try {
      const res = await creerDemande(artisan.id_artisan, {
        titre: form.titre.trim(),
        description: form.description.trim(),
        id_metier: form.id_metier ?? undefined,
        ville: form.ville.trim() || undefined,
        commune: form.commune.trim() || undefined,
        quartier: form.quartier.trim() || undefined,
        adresse: form.adresse.trim() || undefined,
        date_souhaitee: form.date_souhaitee || undefined,
        budget: form.budget.trim() || undefined,
        telephone: form.telephone.trim() || undefined,
      });
      if (estOk(res)) {
        setEnvoyee(res.data.data);
        if (res.data.quota) setQuota(res.data.quota);
        setAbonnement(null);
        marquerArtisanContacte(artisan.id_artisan);
        return;
      }
      if (estAbonnementRequis(res)) {
        const corps = res.data as unknown as { message?: string; plans?: PlanAbonnement[]; quota?: QuotaDemandes };
        if (corps.quota) setQuota(corps.quota);
        setAbonnement({ message: corps.message, plans: Array.isArray(corps.plans) && corps.plans.length ? corps.plans : undefined });
        clavier.revenirEnHaut();
        return;
      }
      if (res.status === 401) {
        rafraichirSession();
        showAlert(tr('Session expirée', 'Session expired'), tr('Reconnectez-vous pour envoyer votre demande.', 'Sign in again to send your request.'));
        return;
      }
      if (res.status === 422) {
        const champs = erreursChamps((res.data as any)?.errors);
        setErreurs(champs);
        if (!Object.keys(champs).length) {
          showAlert(
            tr('Demande refusée', 'Request rejected'),
            messageErreur(res, tr('Une erreur est survenue. Réessayez.', 'An error occurred. Please try again.'))
          );
        }
        clavier.revenirEnHaut();
        return;
      }
      showAlert(
        tr('Demande refusée', 'Request rejected'),
        messageErreur(res, tr("Votre demande n'a pas pu être envoyée.", 'Your request could not be sent.'))
      );
    } catch (e: any) {
      if (e?.response?.status === 409) {
        showAlert(
          tr('Demande déjà en cours', 'Request already in progress'),
          messageErreur(e, tr('Vous avez déjà une demande en cours auprès de cet artisan.', 'You already have a request in progress with this artisan.')),
          [
            { text: tr('Fermer', 'Close'), style: 'cancel' },
            { text: tr('Voir mes demandes', 'View my requests'), onPress: () => router.push('/compte/demandes' as Href) },
          ]
        );
      } else {
        showAlert(
          tr('Envoi impossible', 'Unable to send'),
          messageErreur(e, tr('Une erreur est survenue. Réessayez.', 'An error occurred. Please try again.'))
        );
      }
    } finally {
      setEnvoi(false);
    }
  };

  const surPaye = useCallback(() => {
    setAbonnement(null);
    chargerQuota();
  }, [chargerQuota]);

  // ── Demande envoyée ──────────────────────────────────────────────────────
  if (envoyee) {
    return (
      <FormScreen
        title={tr('Demande envoyée', 'Request sent')}
        headerVariant="hero"
        leftIcon="close"
        fallbackHref={'/artisans' as Href}
        variant="espace"
        footer={
          <FormFooter>
            <FormButton
              title={tr('Retour à la fiche', 'Back to profile')}
              variant="secondary"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/artisans' as Href))}
              style={{ flex: 1 }}
            />
            <FormButton
              title={tr('Suivre ma demande', 'Track my request')}
              icon="document-text-outline"
              onPress={() => router.replace(`/compte/demande/${envoyee.id_demande}` as Href)}
              style={{ flex: 1.2 }}
              testID="bouton-suivre-demande"
            />
          </FormFooter>
        }
      >
        <View style={s.succes}>
          <View style={s.succesIcone}>
            <Ionicons name="checkmark" size={40} color="#fff" />
          </View>
          <Text style={s.succesTitre}>{tr('Demande transmise !', 'Request sent!')}</Text>
          <Text style={s.succesTexte}>
            {tr(
              `${artisan?.nom_affiche ?? 'L’artisan'} a été prévenu. Vous serez notifié dès qu’il répondra à votre demande « ${envoyee.titre} ».`,
              `${artisan?.nom_affiche ?? 'The artisan'} has been notified. You will be notified as soon as they reply to your request “${envoyee.titre}”.`
            )}
          </Text>
        </View>
        <ContactArtisan demande={envoyee} />
        <BandeauQuota quota={quota} />
      </FormScreen>
    );
  }

  if (etat !== 'pret' || !artisan) {
    return (
      <FormScreen
        title={tr('Demande de devis', 'Quote request')}
        headerVariant="hero"
        leftIcon="close"
        fallbackHref={'/artisans' as Href}
        variant="espace"
        loading={etat === 'chargement'}
      >
        {etat === 'introuvable' ? (
          <EtatVide
            icone="person-remove-outline"
            titre={tr('Artisan introuvable', 'Artisan not found')}
            texte={tr('Ce profil n’existe pas ou n’est plus disponible.', 'This profile does not exist or is no longer available.')}
          />
        ) : (
          <EtatVide
            icone="cloud-offline-outline"
            titre={tr('Chargement impossible', 'Unable to load')}
            texte={erreurChargement ?? undefined}
            action={<FormButton title={tr('Réessayer', 'Try again')} onPress={charger} />}
          />
        )}
      </FormScreen>
    );
  }

  const metiers = artisan.metiers ?? [];
  const bloque = !!quota && !quota.peut_demander;
  const longueur = form.description.trim().length;

  return (
    <FormScreen
      title={tr('Demande de devis', 'Quote request')}
      subtitle={artisan.nom_affiche}
      headerVariant="hero"
      leftIcon="close"
      fallbackHref={`/artisans/${artisan.slug}` as Href}
      variant="espace"
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormButton
          title={bloque || abonnement ? tr('Abonnement requis', 'Subscription required') : tr('Envoyer ma demande', 'Send my request')}
          icon="send"
          onPress={envoyer}
          loading={envoi}
          disabled={bloque || !!abonnement}
          testID="bouton-envoyer-demande"
        />
      }
    >
      <View style={s.artisan}>
        <AvatarCompte nom={artisan.nom_affiche} photo={artisan.photo_profil} taille={46} />
        <View style={{ flex: 1 }}>
          <Text style={s.artisanNom} numberOfLines={1}>{artisan.nom_affiche}</Text>
          <Text style={s.artisanMeta} numberOfLines={1}>
            {[artisan.metier_principal ? champ(artisan.metier_principal, 'nom') : '', artisan.ville].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      {abonnement || bloque ? (
        <AbonnementRequis cible="client" message={abonnement?.message} plans={abonnement?.plans} onPaye={surPaye} />
      ) : (
        <BandeauQuota quota={quota} />
      )}

      <FormSection title={tr('Votre besoin', 'Your need')}>
        <FormField label={tr('Objet de la demande', 'Request subject')} required error={erreurs.titre}>
          <FormInput
            {...clavier.champ('titre')}
            value={form.titre}
            onChangeText={maj('titre')}
            placeholder={tr('ex : Fuite d’eau sous l’évier', 'e.g. Water leak under the sink')}
            maxLength={150}
            error={erreurs.titre}
            testID="champ-titre-demande"
          />
        </FormField>
        <FormField
          label={tr('Description', 'Description')}
          required
          error={erreurs.description}
          hint={`${longueur}/${MAX_DESCRIPTION} · ${tr('Travaux, dimensions, matériaux, urgence…', 'Work, dimensions, materials, urgency…')}`}
        >
          <FormInput
            {...clavier.champ('description', { multiligne: true })}
            value={form.description}
            onChangeText={maj('description')}
            placeholder={tr(
              'Décrivez les travaux à réaliser pour recevoir un devis précis.',
              'Describe the work to be done to receive an accurate quote.'
            )}
            multiline
            maxLength={MAX_DESCRIPTION}
            error={erreurs.description}
            testID="champ-description-demande"
          />
        </FormField>
        {metiers.length > 1 ? (
          <FormField label={tr('Métier concerné', 'Trade concerned')} error={erreurs.id_metier}>
            <FormSelect<number>
              value={form.id_metier}
              options={metiers.map((m) => ({ label: champ(m, 'nom'), value: m.id_metier }))}
              onChange={(v) => setForm((f) => ({ ...f, id_metier: v }))}
              placeholder={tr('Choisir un métier', 'Choose a trade')}
              title={tr('Métier concerné', 'Trade concerned')}
            />
          </FormField>
        ) : null}
      </FormSection>

      <FormSection title={tr('Lieu et délai', 'Location and timing')}>
        <FormRow>
          <FormField label={tr('Ville', 'City')} error={erreurs.ville} style={{ flex: 1 }}>
            <FormInput
              {...clavier.champ('ville')}
              value={form.ville}
              onChangeText={maj('ville')}
              placeholder={tr('ex : Conakry', 'e.g. Conakry')}
              autoCapitalize="words"
              error={erreurs.ville}
            />
          </FormField>
          <FormField label={tr('Commune', 'Municipality')} error={erreurs.commune} style={{ flex: 1 }}>
            <FormInput
              {...clavier.champ('commune')}
              value={form.commune}
              onChangeText={maj('commune')}
              placeholder={tr('ex : Ratoma', 'e.g. Ratoma')}
              autoCapitalize="words"
              error={erreurs.commune}
            />
          </FormField>
        </FormRow>
        <FormField label={tr('Quartier', 'Neighbourhood')} error={erreurs.quartier}>
          <FormInput
            {...clavier.champ('quartier')}
            value={form.quartier}
            onChangeText={maj('quartier')}
            placeholder={tr('ex : Kipé', 'e.g. Kipé')}
            autoCapitalize="words"
            error={erreurs.quartier}
          />
        </FormField>
        <FormField label={tr('Adresse / repère', 'Address / landmark')} error={erreurs.adresse}>
          <FormInput
            {...clavier.champ('adresse')}
            value={form.adresse}
            onChangeText={maj('adresse')}
            placeholder={tr('ex : Derrière la pharmacie, 2e rue à gauche', 'e.g. Behind the pharmacy, 2nd street on the left')}
            error={erreurs.adresse}
          />
        </FormField>
        <FormField label={tr('Date souhaitée', 'Preferred date')} error={erreurs.date_souhaitee}>
          <FormDateInput
            value={form.date_souhaitee}
            onChange={(v) => setForm((f) => ({ ...f, date_souhaitee: v }))}
            minDate={aujourdhuiIso()}
            placeholder={tr('Dès que possible', 'As soon as possible')}
            error={erreurs.date_souhaitee}
          />
        </FormField>
      </FormSection>

      <FormSection title={tr('Budget et contact', 'Budget and contact')} divider={false}>
        <FormField label={tr('Budget indicatif', 'Estimated budget')} error={erreurs.budget}>
          <FormInput
            {...clavier.champ('budget')}
            value={form.budget}
            onChangeText={maj('budget')}
            placeholder={tr('ex : 500 000', 'e.g. 500,000')}
            suffix="GNF"
            maxLength={120}
            error={erreurs.budget}
          />
        </FormField>
        <FormField
          label={tr('Téléphone pour vous joindre', 'Phone number to reach you')}
          error={erreurs.telephone}
          hint={tr('Communiqué à l’artisan avec votre demande.', 'Shared with the artisan along with your request.')}
        >
          <FormInput
            {...clavier.champ('telephone', { onSubmitEditing: envoyer })}
            value={form.telephone}
            onChangeText={maj('telephone')}
            placeholder={tr('ex : 620 00 00 00', 'e.g. 620 00 00 00')}
            keyboardType="phone-pad"
            leftIcon="call-outline"
            maxLength={30}
            error={erreurs.telephone}
          />
        </FormField>
      </FormSection>

      <FormAlert
        type="info"
        message={tr(
          'L’artisan reçoit votre demande et une notification. Vous suivez ses réponses dans « Mon compte » › « Mes demandes ».',
          'The artisan receives your request and a notification. Follow their replies in “My account” › “My requests”.'
        )}
      />
      {clavier.espaceClavier}
    </FormScreen>
  );
}

export default function DemandeDevisScreen() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Demande de devis', 'Quote request')}
      message={tr(
        'Connectez-vous ou créez gratuitement votre compte pour envoyer une demande de devis à cet artisan.',
        'Sign in or create your free account to send a quote request to this artisan.'
      )}
    >
      <FormulaireDevis />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  artisan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: FORM_COLORS.background,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  artisanNom: { fontSize: 15.5, fontWeight: '700', color: FORM_COLORS.text },
  artisanMeta: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  succes: { alignItems: 'center', paddingVertical: 18, paddingHorizontal: 10 },
  succesIcone: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COULEURS_COMPTE.succes,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  succesTitre: { fontSize: 20, fontWeight: '800', color: FORM_COLORS.text },
  succesTexte: { fontSize: 14, color: FORM_COLORS.label, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  blocTitre: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  blocTexte: { fontSize: 13, color: FORM_COLORS.muted, marginTop: 2 },
  contacts: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 14 },
  contact: { alignItems: 'center', gap: 5, minWidth: 70 },
  contactIcone: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  contactTexte: { fontSize: 12, fontWeight: '700', color: FORM_COLORS.text },
});
