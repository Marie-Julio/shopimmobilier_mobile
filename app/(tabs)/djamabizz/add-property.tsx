import {
  FORM_COLORS,
  FORM_RADIUS,
  FormAlert,
  FormButton,
  FormChips,
  FormDateInput,
  FormField,
  FormInput,
  FormNavigation,
  FormRow,
  FormScreen,
  FormSection,
  FormSegmented,
  FormSelect,
  FormStepper,
  formatDateCourte,
} from '@/components/form';
import useDjamabizzGuard, { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { postFile } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { BackHandler, Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

type Tr = (fr: string, en: string) => string;
type OptionTraduite = { fr: string; en: string; value: string };

/** Options d'un sélecteur dans la langue courante (résolu dans le composant). */
const traduire = (options: OptionTraduite[], tr: Tr) => options.map((o) => ({ label: tr(o.fr, o.en), value: o.value }));

// Mêmes listes que l'écran « Modifier une propriété », pour que les deux
// formulaires proposent exactement les mêmes choix.
const TYPE_OPTIONS: OptionTraduite[] = [
  { fr: 'Appartement', en: 'Apartment', value: 'appartement' },
  { fr: 'Maison', en: 'House', value: 'maison' },
  { fr: 'Terrain', en: 'Land', value: 'terrain' },
  { fr: 'Commerce', en: 'Retail space', value: 'commerce' },
  { fr: 'Bureau', en: 'Office', value: 'bureau' },
];
const OPERATION_OPTIONS: OptionTraduite[] = [
  { fr: 'À vendre', en: 'For sale', value: 'vente' },
  { fr: 'À louer', en: 'For rent', value: 'location' },
];
const ETAT_OPTIONS: OptionTraduite[] = [
  { fr: 'Neuf', en: 'New', value: 'neuf' },
  { fr: 'Excellent', en: 'Excellent', value: 'excellent' },
  { fr: 'Bon', en: 'Good', value: 'bon' },
  { fr: 'À rénover', en: 'Needs renovation', value: 'renovation' },
  { fr: 'À rénover complètement', en: 'Needs full renovation', value: 'a_renover' },
];
const DEVISE_OPTIONS = [
  { label: 'GNF', value: 'GNF' },
  { label: 'USD', value: 'USD' },
  { label: 'EUR', value: 'EUR' },
  { label: 'XOF', value: 'XOF' },
];
// « Mettre en vedette » est volontairement absent : réservé au web.
const STATUT_OPTIONS: OptionTraduite[] = [
  { fr: 'Disponible', en: 'Available', value: 'disponible' },
  { fr: 'Réservé', en: 'Reserved', value: 'reserve' },
  { fr: 'Vendu', en: 'Sold', value: 'vendu' },
  { fr: 'Loué', en: 'Rented', value: 'loue' },
  { fr: 'Archivé', en: 'Archived', value: 'archived' },
];
const EQUIPEMENTS: { key: string; fr: string; en: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'meuble', fr: 'Meublé', en: 'Furnished', icon: 'bed-outline' },
  { key: 'climatisation', fr: 'Climatisation', en: 'Air conditioning', icon: 'snow-outline' },
  { key: 'chauffage', fr: 'Chauffage', en: 'Heating', icon: 'flame-outline' },
  { key: 'internet', fr: 'Internet', en: 'Internet', icon: 'wifi-outline' },
  { key: 'piscine', fr: 'Piscine', en: 'Swimming pool', icon: 'water-outline' },
  { key: 'jardin', fr: 'Jardin', en: 'Garden', icon: 'leaf-outline' },
  { key: 'terrasse', fr: 'Terrasse', en: 'Terrace', icon: 'sunny-outline' },
  { key: 'parking', fr: 'Parking', en: 'Parking', icon: 'car-outline' },
  { key: 'ascenseur', fr: 'Ascenseur', en: 'Lift', icon: 'swap-vertical-outline' },
  { key: 'gardiennage', fr: 'Gardiennage', en: 'Security guard', icon: 'shield-outline' },
  { key: 'camera', fr: 'Caméra', en: 'Security camera', icon: 'camera-outline' },
];

const ETAPES = {
  fr: ['Informations', 'Caractéristiques', 'Localisation', 'Photos et vidéo', 'Publication'],
  en: ['Details', 'Features', 'Location', 'Photos & video', 'Publishing'],
};
const ETAPE_LOCALISATION = 2;
const ETAPE_PHOTOS = 3;
const DERNIERE_ETAPE = ETAPES.fr.length - 1;
// Champs obligatoires vérifiés avant de quitter chaque étape.
const CHAMPS_REQUIS: Record<number, string[]> = {
  0: ['titre', 'description', 'prix'],
  [ETAPE_LOCALISATION]: ['adresse', 'ville'],
};
const MESSAGE_CHAMPS_REQUIS = {
  fr: 'Titre, description, prix, adresse et ville sont obligatoires.',
  en: 'Title, description, price, address and city are required.',
};

// Ordre de passage du clavier : « Entrée » suit cette liste, puis referme.
const ORDRE_CHAMPS = [
  'titre', 'description', 'prix', 'surface', 'chambres', 'salles_de_bain',
  'cuisines', 'salons', 'garages', 'etage', 'etages_immeuble',
  'annee_construction', 'adresse', 'ville', 'quartier',
];

const formatPrix = (v: string, locale: string) => {
  const n = Number(v);
  return v !== '' && Number.isFinite(n) ? new Intl.NumberFormat(locale).format(n) : v;
};

const libelle = (options: { label: string; value: string }[], valeur: string) =>
  options.find((o) => o.value === valeur)?.label || valeur;

export default function AddProperty() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const router = useRouter();
  const { tr, langue, locale } = useLangue();
  const onglets = useEspaceOngletsDjamabizz();
  const clavier = useFormulaireClavier(ORDRE_CHAMPS);
  const { revenirEnHaut } = clavier;
  const [etape, setEtape] = useState(0);
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<any[]>([]);
  const [video, setVideo] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    // Informations de base
    titre: '', description: '', type: 'appartement', operation: 'vente',
    prix: '', devise: 'GNF',
    // IMPORTANT : la colonne `etat` est un ENUM strict côté base
    // ('neuf','excellent','bon','renovation','a_renover') — toute autre
    // valeur (ex: 'Bon état') fait échouer l'insertion SQL.
    etat: 'bon',
    // Caractéristiques de la propriété
    surface: '', chambres: '', salles_de_bain: '', cuisines: '', salons: '',
    garages: '', etage: '', etages_immeuble: '', annee_construction: '',
    // Localisation
    adresse: '', ville: '', quartier: '',
    // Paramètres additionnels (sans « mettre en vedette », réservé au web)
    statut: 'disponible', expire_le: '',
  });

  const [equipements, setEquipements] = useState<Record<string, boolean>>({});

  // Libellés dans la langue courante.
  const typeOptions = traduire(TYPE_OPTIONS, tr);
  const operationOptions = traduire(OPERATION_OPTIONS, tr);
  const etatOptions = traduire(ETAT_OPTIONS, tr);
  const statutOptions = traduire(STATUT_OPTIONS, tr);
  const optionsEquipements = EQUIPEMENTS.map((e) => ({ label: tr(e.fr, e.en), value: e.key, icon: e.icon }));
  const etapes = ETAPES[langue];
  const messageChampsRequis = tr(MESSAGE_CHAMPS_REQUIS.fr, MESSAGE_CHAMPS_REQUIS.en);

  const set = (k: string, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (erreurs[k]) setErreurs((p) => ({ ...p, [k]: '' }));
  };
  const basculer = (k: string) => setEquipements((p) => ({ ...p, [k]: !p[k] }));

  // ── Navigation entre les étapes ──────────────────────────────────────────
  const allerA = useCallback((i: number) => {
    Keyboard.dismiss();
    setEtape(i);
    revenirEnHaut();
  }, [revenirEnHaut]);

  // Bouton « retour » d'Android : revient d'abord à l'étape précédente.
  useFocusEffect(
    useCallback(() => {
      const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
        if (etape === 0) return false;
        allerA(etape - 1);
        return true;
      });
      return () => abonnement.remove();
    }, [etape, allerA])
  );

  /** Contrôle des champs obligatoires d'une étape avant de passer à la suivante. */
  const verifierEtape = (i: number) => {
    const valeurs = form as Record<string, string>;
    const manquants = (CHAMPS_REQUIS[i] || []).filter((k) => !valeurs[k]);
    if (manquants.length) {
      setErreurs((p) => ({ ...p, ...Object.fromEntries(manquants.map((k) => [k, tr('Champ obligatoire', 'Required field')])) }));
      showAlert(tr('Champs requis', 'Required fields'), messageChampsRequis);
      return false;
    }
    if (i === ETAPE_PHOTOS && images.length === 0) {
      showAlert(tr('Images requises', 'Images required'), tr('Ajoutez au moins une image.', 'Add at least one image.'));
      return false;
    }
    return true;
  };

  const pickImages = async () => {
    // Sur Android il faut la permission d'acces a la mediatheque : sans elle,
    // launchImageLibraryAsync revient « canceled » sans explication.
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAlert(
        tr('Autorisation refusée', 'Permission denied'),
        tr(
          "Autorisez l'accès à vos photos dans les réglages du téléphone pour pouvoir illustrer votre annonce.",
          'Allow access to your photos in your phone settings so you can illustrate your listing.'
        )
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      // `MediaTypeOptions` est deprecie depuis expo-image-picker 16 et supprime
      // en 17 (SDK 54, la version utilisee ici) : `ImagePicker.MediaTypeOptions`
      // valait donc `undefined`. Le nouveau format est un simple tableau.
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!result.canceled) {
      setImages((prev) => [...prev, ...result.assets]);
    }
  };

  const removeImage = (i: number) => setImages((prev) => prev.filter((_, idx) => idx !== i));

  // Mêmes limites que l'écran « Modifier » : 300 Mo et formats acceptés par
  // le serveur (mp4, avi, mpeg, mov).
  const pickVideo = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAlert(tr('Autorisation refusée', 'Permission denied'), tr("Autorisez l'accès à votre galerie.", 'Allow access to your photo library.'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1,
      allowsEditing: false,
    });
    if (result.canceled || !result.assets.length) return;

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 300 * 1024 * 1024) {
      showAlert(tr('Trop volumineux', 'File too large'), tr('La vidéo ne doit pas dépasser 300 Mo.', 'The video must not exceed 300 MB.'));
      return;
    }
    const mime = asset.mimeType || '';
    const acceptes = ['video/mp4', 'video/avi', 'video/mpeg', 'video/quicktime', 'video/x-msvideo'];
    if (!acceptes.some((t) => mime.includes(t))) {
      showAlert(tr('Format non supporté', 'Unsupported format'), tr('Formats acceptés : MP4, AVI, MPEG, MOV.', 'Accepted formats: MP4, AVI, MPEG, MOV.'));
      return;
    }
    setVideo(asset);
  };

  const handleSubmit = async () => {
    if (!form.titre || !form.description || !form.prix || !form.adresse || !form.ville) {
      allerA(!form.titre || !form.description || !form.prix ? 0 : ETAPE_LOCALISATION);
      showAlert(tr('Champs requis', 'Required fields'), messageChampsRequis);
      return;
    }
    if (images.length === 0) {
      allerA(ETAPE_PHOTOS);
      showAlert(tr('Images requises', 'Images required'), tr('Ajoutez au moins une image.', 'Add at least one image.'));
      return;
    }
    if (form.expire_le && !/^\d{4}-\d{2}-\d{2}$/.test(form.expire_le)) {
      showAlert(
        tr('Date invalide', 'Invalid date'),
        tr("La date d'expiration doit être au format AAAA-MM-JJ.", 'The expiry date must be in YYYY-MM-DD format.')
      );
      return;
    }

    setLoading(true);
    try {
      // Pas besoin de résoudre l'agent nous-mêmes : le serveur identifie
      // automatiquement l'agent à partir de l'utilisateur connecté
      // (token), donc aucun paramètre "idagent" n'est nécessaire ici.
      const params = new URLSearchParams();
      Object.entries(form).forEach(([k, v]) => { if (v) params.append(k, String(v)); });
      // Le serveur valide ces champs avec la règle `boolean` : on envoie
      // « 1 » / « 0 », le format qu'elle accepte dans une query string.
      EQUIPEMENTS.forEach(({ key }) => params.append(key, equipements[key] ? '1' : '0'));

      const fd = new FormData();
      images.forEach((img, i) => {
        // On reprend le type MIME et le nom REELS fournis par le selecteur
        // plutot que d'annoncer « image/jpeg » pour tout fichier.
        // NB : le serveur n'accepte que jpg, jpeg, png, webp
        // (ProprieteController::store, regle `images.*`). Une photo HEIC
        // sera refusee avec une erreur 422, desormais affichee a l'ecran.
        const extension = (img.fileName?.split('.').pop() || 'jpg').toLowerCase();
        fd.append('images[]', {
          uri: img.uri,
          name: img.fileName || `image_${i}.${extension}`,
          type: img.mimeType || 'image/jpeg',
        } as any);
      });
      if (video) {
        fd.append('video', {
          uri: video.uri,
          name: video.fileName || 'video.mp4',
          type: video.mimeType || 'video/mp4',
        } as any);
      }

      const res = await postFile(`/proprietes?${params.toString()}`, fd);

      // Le serveur repond 201 (cree) mais certaines versions renvoient 200 :
      // n'accepter que 201 affichait « Erreur inattendue » sur un succes.
      if ((res.status === 201 || res.status === 200) && res.data?.data) {
        // Controle explicite : si l'annonce revient sans aucune image, on le
        // dit clairement plutot que d'annoncer un succes complet. C'est ce
        // silence qui rendait l'ancien bug si difficile a reperer.
        const nbImages = res.data.data?.images?.length ?? 0;
        if (nbImages === 0) {
          showAlert(
            tr('Annonce créée sans photo', 'Listing created without photos'),
            tr(
              "La propriété a bien été enregistrée, mais aucune photo n'a pu être envoyée. Modifiez l'annonce pour réessayer d'ajouter vos images.",
              'The property has been saved, but none of the photos could be uploaded. Edit the listing to try adding your images again.'
            )
          );
        } else {
          showAlert(tr('Succès', 'Success'), res.data.message || tr('Propriété créée avec succès', 'Property created successfully'));
        }
        router.replace('/djamabizz/dashboard');
        return;
      }

      if (res.data?.errors) {
        // Erreur de validation (422) : on affiche le détail exact de chaque
        // champ en cause, pas un message générique.
        const details = Object.values(res.data.errors as Record<string, string[]>)
          .flat()
          .join('\n');
        showAlert(
          tr('Champs invalides', 'Invalid fields'),
          details || tr('Merci de vérifier les informations saisies.', 'Please check the information you entered.')
        );
        return;
      }

      showAlert(
        tr('Erreur', 'Error'),
        res.data?.message || res.data?.error || tr(`Erreur inattendue (code ${res.status}).`, `Unexpected error (code ${res.status}).`)
      );
    } catch (e: any) {
      // Erreur réseau ou 500 non gérée par l'intercepteur : on remonte le
      // message exact du serveur si disponible, plutôt qu'un texte générique.
      const messageServeur = e?.response?.data?.message
        || (e?.response?.data?.errors ? Object.values(e.response.data.errors).flat().join('\n') : null);
      showAlert(
        tr('Erreur', 'Error'),
        messageServeur || tr(
          'Erreur de connexion au serveur. Vérifiez votre connexion internet.',
          'Unable to reach the server. Check your internet connection.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const derniereEtape = etape === DERNIERE_ETAPE;
  const suivant = () => {
    if (derniereEtape) {
      handleSubmit();
      return;
    }
    if (verifierEtape(etape)) allerA(etape + 1);
  };

  // Fonction (et non composant) : le champ n'est pas recréé à chaque frappe
  // et garde donc le focus.
  const nombre = (nom: keyof typeof form, label: string) => (
    <FormField label={label} style={{ flex: 1 }}>
      <FormInput
        {...clavier.champ(nom, { keyboardType: 'numeric' })}
        value={form[nom]}
        onChangeText={(v: string) => set(nom, v.replace(/[^0-9]/g, ''))}
        placeholder="0"
      />
    </FormField>
  );

  return (
    <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
      <FormScreen
        title={tr('Ajouter une propriété', 'Add a property')}
        variant="espace"
        leftIcon="close"
        fallbackHref={'/djamabizz/dashboard' as Href}
        headerExtra={<FormStepper steps={etapes} current={etape} />}
        scrollViewProps={clavier.propsScrollView}
        footer={
          <>
            <FormNavigation
              onPrev={etape > 0 ? () => allerA(etape - 1) : undefined}
              onNext={suivant}
              nextLabel={derniereEtape ? tr('Publier', 'Publish') : tr('Suivant', 'Next')}
              loading={loading}
            />
            <View style={{ height: onglets.espaceBas }} />
          </>
        }
      >
        {etape === 0 && (
          <>
            <FormSection title={tr('Informations de base', 'Basic information')}>
              <FormField label={tr('Titre', 'Title')} required error={erreurs.titre}>
                <FormInput
                  {...clavier.champ('titre')}
                  value={form.titre}
                  onChangeText={(v) => set('titre', v)}
                  placeholder={tr('Ex: Appartement 3 chambres à Sonfonia', 'E.g. 3-bedroom apartment in Sonfonia')}
                  error={erreurs.titre}
                />
              </FormField>

              <FormField label="Description" required error={erreurs.description}>
                <FormInput
                  {...clavier.champ('description', { multiligne: true })}
                  value={form.description}
                  onChangeText={(v) => set('description', v)}
                  placeholder={tr('Décrivez la propriété...', 'Describe the property...')}
                  error={erreurs.description}
                />
              </FormField>

              <FormField label="Type">
                <FormSelect
                  value={form.type}
                  options={typeOptions}
                  onChange={(v) => set('type', v)}
                  title={tr('Type de bien', 'Property type')}
                />
              </FormField>

              <FormField label={tr('Opération', 'Transaction')}>
                <FormSegmented options={operationOptions} value={form.operation} onChange={(v) => set('operation', v)} />
              </FormField>
            </FormSection>

            <FormSection title={tr('Prix', 'Price')} divider={false}>
              <FormField label={tr('Prix', 'Price')} required error={erreurs.prix}>
                <FormInput
                  {...clavier.champ('prix', { keyboardType: 'numeric' })}
                  value={form.prix}
                  onChangeText={(v) => set('prix', v.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  suffix={form.devise}
                  error={erreurs.prix}
                />
              </FormField>

              <FormField label={tr('Devise', 'Currency')}>
                <FormSegmented options={DEVISE_OPTIONS} value={form.devise} onChange={(v) => set('devise', v)} />
              </FormField>
            </FormSection>
          </>
        )}

        {etape === 1 && (
          <>
            <FormSection title={tr('Caractéristiques de la propriété', 'Property features')}>
              <FormField label={tr('Surface', 'Area')}>
                <FormInput
                  {...clavier.champ('surface', { keyboardType: 'numeric' })}
                  value={form.surface}
                  onChangeText={(v) => set('surface', v.replace(/[^0-9.]/g, ''))}
                  placeholder="0"
                  suffix="m²"
                />
              </FormField>

              <FormRow>
                {nombre('chambres', tr('Chambres', 'Bedrooms'))}
                {nombre('salles_de_bain', tr('Salles de bain', 'Bathrooms'))}
              </FormRow>
              <FormRow>
                {nombre('cuisines', tr('Cuisines', 'Kitchens'))}
                {nombre('salons', tr('Salons', 'Living rooms'))}
              </FormRow>
              <FormRow>
                {nombre('garages', tr('Garages', 'Garages'))}
                {nombre('etage', tr('Étage', 'Floor'))}
              </FormRow>
              <FormRow>
                {nombre('etages_immeuble', tr('Étages immeuble', 'Building floors'))}
                {nombre('annee_construction', tr('Année construction', 'Year built'))}
              </FormRow>

              <FormField label={tr('État du bien', 'Condition')}>
                <FormSelect
                  value={form.etat}
                  options={etatOptions}
                  onChange={(v) => set('etat', v)}
                  title={tr('État du bien', 'Condition')}
                />
              </FormField>
            </FormSection>

            <FormSection
              title={tr('Équipements et commodités', 'Amenities and facilities')}
              description={tr('Touchez un équipement pour le sélectionner.', 'Tap an amenity to select it.')}
              divider={false}
            >
              <FormChips
                options={optionsEquipements}
                values={EQUIPEMENTS.filter((e) => equipements[e.key]).map((e) => e.key)}
                onToggle={basculer}
              />
            </FormSection>
          </>
        )}

        {etape === ETAPE_LOCALISATION && (
          <FormSection title={tr('Localisation', 'Location')} divider={false}>
            <FormField label={tr('Adresse', 'Address')} required error={erreurs.adresse}>
              <FormInput
                {...clavier.champ('adresse')}
                value={form.adresse}
                onChangeText={(v) => set('adresse', v)}
                placeholder={tr('Rue, quartier', 'Street, neighbourhood')}
                leftIcon="location-outline"
                error={erreurs.adresse}
              />
            </FormField>

            <FormRow>
              <FormField label={tr('Ville', 'City')} required error={erreurs.ville} style={{ flex: 1 }}>
                <FormInput
                  {...clavier.champ('ville')}
                  value={form.ville}
                  onChangeText={(v) => set('ville', v)}
                  placeholder="Conakry"
                  error={erreurs.ville}
                />
              </FormField>
              <FormField label={tr('Quartier', 'Neighbourhood')} style={{ flex: 1 }}>
                <FormInput
                  {...clavier.champ('quartier')}
                  value={form.quartier}
                  onChangeText={(v) => set('quartier', v)}
                  placeholder="Sonfonia"
                />
              </FormField>
            </FormRow>
          </FormSection>
        )}

        {etape === ETAPE_PHOTOS && (
          <>
            <FormSection title="Photos" description={tr('Au moins une photo (JPG, PNG ou WEBP).', 'At least one photo (JPG, PNG or WEBP).')}>
              <Pressable
                style={({ pressed }) => [st.zoneAjout, pressed && { opacity: 0.7 }]}
                onPress={pickImages}
                accessibilityRole="button"
                accessibilityLabel={tr('Ajouter des photos', 'Add photos')}
              >
                <Ionicons name="cloud-upload-outline" size={32} color={FORM_COLORS.muted} />
                <Text style={st.zoneAjoutTexte}>{tr('Ajouter des photos', 'Add photos')}</Text>
                {images.length > 0 ? (
                  <Text style={st.zoneAjoutAide}>
                    {tr(
                      `${images.length} photo(s) sélectionnée(s)`,
                      `${images.length} photo${images.length > 1 ? 's' : ''} selected`
                    )}
                  </Text>
                ) : null}
              </Pressable>

              {images.length > 0 && (
                <View style={st.grille}>
                  {images.map((img, i) => (
                    <View key={`${img.uri}-${i}`} style={st.vignette}>
                      <Image source={{ uri: img.uri }} style={st.vignetteImage} />
                      <Pressable
                        style={st.vignetteRetirer}
                        onPress={() => removeImage(i)}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={tr('Retirer la photo', 'Remove photo')}
                      >
                        <Ionicons name="close" size={14} color="#fff" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </FormSection>

            <FormSection title={tr('Vidéo de présentation (facultatif)', 'Presentation video (optional)')} divider={false}>
              {video ? (
                <View style={st.video}>
                  <Ionicons name="videocam" size={26} color={FORM_COLORS.muted} />
                  <Text style={st.videoTexte} numberOfLines={1}>{video.fileName || tr('Vidéo sélectionnée', 'Selected video')}</Text>
                  <Pressable
                    onPress={() => setVideo(null)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={tr('Retirer la vidéo', 'Remove video')}
                  >
                    <Ionicons name="trash-outline" size={20} color={FORM_COLORS.danger} />
                  </Pressable>
                </View>
              ) : (
                <FormButton
                  title={tr('Ajouter une vidéo', 'Add a video')}
                  variant="secondary"
                  icon="videocam-outline"
                  onPress={pickVideo}
                />
              )}
            </FormSection>
          </>
        )}

        {derniereEtape && (
          <>
            <FormSection title={tr('Paramètres additionnels', 'Additional settings')}>
              <FormField label={tr('Statut', 'Status')}>
                <FormSelect
                  value={form.statut}
                  options={statutOptions}
                  onChange={(v) => set('statut', v)}
                  title={tr('Statut', 'Status')}
                />
              </FormField>

              <FormField label={tr("Date d'expiration", 'Expiry date')} hint={tr('Facultatif', 'Optional')}>
                <FormDateInput
                  value={form.expire_le || null}
                  onChange={(iso) => set('expire_le', iso || '')}
                  placeholder={tr('JJ/MM/AAAA', 'DD/MM/YYYY')}
                />
              </FormField>
            </FormSection>

            <FormAlert
              type="info"
              title={tr('Récapitulatif', 'Summary')}
              message={[
                form.titre,
                `${libelle(typeOptions, form.type)} · ${libelle(operationOptions, form.operation)}`,
                `${formatPrix(form.prix, locale)} ${form.devise}`,
                [form.adresse, form.quartier, form.ville].filter(Boolean).join(', '),
                tr(
                  `${images.length} photo(s)${video ? ' · 1 vidéo' : ''}`,
                  `${images.length} photo${images.length > 1 ? 's' : ''}${video ? ' · 1 video' : ''}`
                ),
                form.expire_le ? tr(`Expire le ${formatDateCourte(form.expire_le)}`, `Expires on ${formatDateCourte(form.expire_le)}`) : '',
              ].filter(Boolean).join('\n')}
            />
          </>
        )}

        {clavier.espaceClavier}
      </FormScreen>
    </View>
  );
}

const st = StyleSheet.create({
  zoneAjout: {
    borderWidth: 1.5,
    borderColor: FORM_COLORS.border,
    borderStyle: 'dashed',
    borderRadius: FORM_RADIUS.card,
    paddingVertical: 24,
    alignItems: 'center',
    backgroundColor: FORM_COLORS.inputBg,
  },
  zoneAjoutTexte: { color: FORM_COLORS.text, marginTop: 6, fontSize: 14, fontWeight: '500' },
  zoneAjoutAide: { color: FORM_COLORS.muted, marginTop: 4, fontSize: 12 },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  vignette: { width: 80, height: 80 },
  vignetteImage: { width: 80, height: 80, borderRadius: FORM_RADIUS.input, backgroundColor: FORM_COLORS.chip },
  vignetteRetirer: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: FORM_COLORS.danger,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.input,
    backgroundColor: FORM_COLORS.inputBg,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  videoTexte: { flex: 1, color: FORM_COLORS.text, fontSize: 14 },
});
