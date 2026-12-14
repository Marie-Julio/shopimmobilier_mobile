import {
  FORM_COLORS,
  FORM_RADIUS,
  FormButton,
  FormChips,
  FormField,
  FormFooter,
  FormInput,
  FormNavigation,
  FormRow,
  FormScreen,
  FormSection,
  FormSegmented,
  FormStepper,
  FormSwitch,
  type OptionChoix,
} from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { postFile, postResource } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

type IconName = keyof typeof Ionicons.glyphMap;

// ---------- Types ----------
type Phase = 'owner' | 'choice' | 'property' | 'success' | 'loading';

type OwnerDataType = {
  type: 'proprietaire' | 'agence' | 'demarcheur';
  nom_prenom: string;
  telephone: string;
  ville_residence: string;
  situation_matrimoniale: string;
  vit_dans_cour: boolean;
  ville_bien: string;
  quartier_bien: string;
  type_bien: string;
  nombre_chambres: string;
  nombre_douches: string;
  cuisine: boolean;
  balcon: boolean;
  cour_interne: boolean;
  espace_parking: boolean;
  garage_accessible: boolean;
  type_batiment: string;
  etat_bien: string;
  duree_location: string;
  montant_loyer: string;
  conditions_location: string;
  colocation_autorisee: boolean;
  profession_souhaitee: string;
  type_locataire: string;
  nombre_max_occupants: string;
  criteres_specifiques: string;
  acces_eau: string;
  electricite: string;
  gardien: boolean;
  portail: boolean;
  cameras: boolean;
  accessibilite: string;
  environnement: string;
  proximite_ecoles: boolean;
  proximite_marche: boolean;
  proximite_transport: boolean;
  proximite_lieu_culte: boolean;
  animaux_autorises: boolean;
  autres_exigences: string;
};

type PropertyDataType = {
  titre: string;
  description: string;
  type: string;
  operation: string;
  prix: string;
  devise: string;
  surface: string;
  chambres: string;
  salles_de_bain: string;
  adresse: string;
  ville: string;
  quartier: string;
  pays: string;
  etat: string;
  annee_construction: string;
  meuble: boolean;
  climatisation: boolean;
  parking: boolean;
  jardin: boolean;
  terrasse: boolean;
  piscine: boolean;
  images: ImagePicker.ImagePickerAsset[];
  video: ImagePicker.ImagePickerAsset | null;
};

type EquipementProprio = 'cuisine' | 'balcon' | 'cour_interne' | 'espace_parking' | 'garage_accessible' | 'colocation_autorisee';
type SecuriteProximite =
  | 'gardien'
  | 'portail'
  | 'cameras'
  | 'proximite_ecoles'
  | 'proximite_marche'
  | 'proximite_transport'
  | 'proximite_lieu_culte'
  | 'animaux_autorises';
type EquipementAnnonce = 'meuble' | 'climatisation' | 'parking' | 'jardin' | 'terrasse' | 'piscine';

// ---------- Listes de choix (valeurs envoyées à l'API inchangées, libellés FR / EN) ----------
type Tr = (fr: string, en: string) => string;

const listesDeChoix = (tr: Tr) => ({
  ETAPES_PROPRIETAIRE: [
    tr('Propriétaire', 'Owner'),
    tr('Le bien', 'Property'),
    tr('Profil', 'Profile'),
    tr('Récap', 'Summary'),
  ],
  ETAPES_ANNONCE: [
    tr('Annonce', 'Listing'),
    tr('Localisation', 'Location'),
    tr('Médias', 'Media'),
    tr('Récap', 'Summary'),
  ],
  TYPES_ANNONCEUR: [
    { value: 'proprietaire', label: tr('Propriétaire', 'Owner') },
    { value: 'agence', label: tr('Agence', 'Agency') },
    { value: 'demarcheur', label: tr('Démarcheur', 'Broker') },
  ] as OptionChoix<OwnerDataType['type']>[],
  SITUATIONS_MATRIMONIALES: [
    { value: 'celibataire', label: tr('Célibataire', 'Single') },
    { value: 'marie', label: tr('Marié(e)', 'Married') },
  ] as OptionChoix<string>[],
  TYPES_BIEN_PROPRIETAIRE: [
    { value: 'chambre', label: tr('Chambre', 'Room') },
    { value: 'appartement', label: tr('Appartement', 'Apartment') },
    { value: 'studio', label: tr('Studio', 'Studio') },
    { value: 'villa', label: tr('Villa', 'Villa') },
  ] as OptionChoix<string>[],
  TYPES_BATIMENT: [
    { value: 'immeuble', label: tr('Immeuble', 'Apartment building') },
    { value: 'r_plus', label: tr('R+', 'Multi-storey (R+)') },
    { value: 'rez_de_chaussee', label: tr('Rez-de-chaussée', 'Ground floor') },
  ] as OptionChoix<string>[],
  ETATS_BIEN: [
    { value: 'neuf', label: tr('Neuf', 'New') },
    { value: 'bon', label: tr('Bon', 'Good') },
    { value: 'moyen', label: tr('Moyen', 'Fair') },
    { value: 'a_renover', label: tr('À rénover', 'Needs renovation') },
  ] as OptionChoix<string>[],
  DUREES_LOCATION: [
    { value: 'court_sejour', label: tr('Court séjour', 'Short stay') },
    { value: 'long_sejour', label: tr('Long séjour', 'Long stay') },
  ] as OptionChoix<string>[],
  EQUIPEMENTS_PROPRIETAIRE: [
    { value: 'cuisine', label: tr('🍳 Cuisine', '🍳 Kitchen') },
    { value: 'balcon', label: tr('🌿 Balcon', '🌿 Balcony') },
    { value: 'cour_interne', label: tr('🏡 Cour interne', '🏡 Inner courtyard') },
    { value: 'espace_parking', label: tr('🚗 Parking', '🚗 Parking') },
    { value: 'garage_accessible', label: tr('🚪 Garage', '🚪 Garage') },
    { value: 'colocation_autorisee', label: tr('👥 Colocation', '👥 Flat-sharing') },
  ] as OptionChoix<EquipementProprio>[],
  TYPES_LOCATAIRE: [
    { value: 'celibataire', label: tr('Célibataire', 'Single') },
    { value: 'couple', label: tr('Couple', 'Couple') },
    { value: 'famille', label: tr('Famille', 'Family') },
  ] as OptionChoix<string>[],
  ACCES_EAU: [
    { value: 'permanent', label: tr('Permanent', 'Permanent') },
    { value: 'forage', label: tr('Forage', 'Borehole') },
  ] as OptionChoix<string>[],
  ELECTRICITE: [
    { value: 'edg', label: 'EDG' },
    { value: 'groupe', label: tr('Groupe électrogène', 'Generator') },
    { value: 'solaire', label: tr('Solaire', 'Solar') },
  ] as OptionChoix<string>[],
  ACCESSIBILITE: [
    { value: 'route_goudronnee', label: tr('Route goudronnée', 'Paved road') },
    { value: 'facile_acces', label: tr('Accès facile', 'Easy access') },
  ] as OptionChoix<string>[],
  ENVIRONNEMENT: [
    { value: 'calme', label: tr('Calme', 'Quiet') },
    { value: 'anime', label: tr('Animé', 'Lively') },
  ] as OptionChoix<string>[],
  SECURITE_PROXIMITE: [
    { value: 'gardien', label: tr('🛡 Gardien', '🛡 Guard') },
    { value: 'portail', label: tr('🚪 Portail', '🚪 Gate') },
    { value: 'cameras', label: tr('📹 Caméras', '📹 Cameras') },
    { value: 'proximite_ecoles', label: tr('🏫 Écoles', '🏫 Schools') },
    { value: 'proximite_marche', label: tr('🛒 Marché', '🛒 Market') },
    { value: 'proximite_transport', label: tr('🚌 Transport', '🚌 Transport') },
    { value: 'proximite_lieu_culte', label: tr('🕌 Lieu de culte', '🕌 Place of worship') },
    { value: 'animaux_autorises', label: tr('🐾 Animaux', '🐾 Pets') },
  ] as OptionChoix<SecuriteProximite>[],
  TYPES_BIEN_ANNONCE: [
    { value: 'appartement', label: tr('Appartement', 'Apartment') },
    { value: 'maison', label: tr('Maison', 'House') },
    { value: 'studio', label: tr('Studio', 'Studio') },
    { value: 'villa', label: tr('Villa', 'Villa') },
    { value: 'terrain', label: tr('Terrain', 'Land') },
    { value: 'commerce', label: tr('Commerce', 'Commercial') },
  ] as OptionChoix<string>[],
  OPERATIONS: [
    { value: 'location', label: tr('Location', 'Rent') },
    { value: 'vente', label: tr('Vente', 'Sale') },
  ] as OptionChoix<string>[],
  DEVISES: ['GNF', 'USD', 'EUR'].map((d) => ({ value: d, label: d })) as OptionChoix<string>[],
  ETATS_ANNONCE: [
    { value: 'neuf', label: tr('Neuf', 'New') },
    { value: 'excellent', label: tr('Excellent', 'Excellent') },
    { value: 'bon', label: tr('Bon', 'Good') },
    { value: 'renovation', label: tr('À rénover', 'Needs renovation') },
  ] as OptionChoix<string>[],
  EQUIPEMENTS_ANNONCE: [
    { value: 'meuble', label: tr('🛋 Meublé', '🛋 Furnished') },
    { value: 'climatisation', label: tr('❄️ Clim', '❄️ A/C') },
    { value: 'parking', label: tr('🚗 Parking', '🚗 Parking') },
    { value: 'jardin', label: tr('🌳 Jardin', '🌳 Garden') },
    { value: 'terrasse', label: tr('☀️ Terrasse', '☀️ Terrace') },
    { value: 'piscine', label: tr('🏊 Piscine', '🏊 Pool') },
  ] as OptionChoix<EquipementAnnonce>[],
});

/** Libellé (traduit) d'une valeur choisie dans une liste, pour le récapitulatif. */
const libelleDe = (options: OptionChoix<string>[], valeur: string, vide = '–') =>
  valeur ? options.find((o) => o.value === valeur)?.label ?? valeur : vide;

/** Libellé d'une puce sans son pictogramme de tête (« 🛋 Meublé » → « Meublé »). */
const sansPictogramme = (libelle: string) => libelle.replace(/^\S+\s+/, '');

// ---------- Composant principal ----------
export default function PublierPropriete() {
  const { tr } = useLangue();
  const {
    ETAPES_PROPRIETAIRE,
    ETAPES_ANNONCE,
    TYPES_ANNONCEUR,
    SITUATIONS_MATRIMONIALES,
    TYPES_BIEN_PROPRIETAIRE,
    TYPES_BATIMENT,
    ETATS_BIEN,
    DUREES_LOCATION,
    EQUIPEMENTS_PROPRIETAIRE,
    TYPES_LOCATAIRE,
    ACCES_EAU,
    ELECTRICITE,
    ACCESSIBILITE,
    ENVIRONNEMENT,
    SECURITE_PROXIMITE,
    TYPES_BIEN_ANNONCE,
    OPERATIONS,
    DEVISES,
    ETATS_ANNONCE,
    EQUIPEMENTS_ANNONCE,
  } = listesDeChoix(tr);
  const sousTitre = tr('Vendre ou louer votre bien', 'Sell or rent your property');

  // États de phase et navigation
  const [phase, setPhase] = useState<Phase>('owner');
  const [ownerStep, setOwnerStep] = useState(1);
  const [propertyStep, setPropertyStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Message de succès affiché (traduit au rendu) : prise en charge par un agent ou annonce publiée.
  const [typeSucces, setTypeSucces] = useState<'agent' | 'annonce'>('annonce');
  const [choixCreation, setChoixCreation] = useState<'moi' | 'agent'>('moi');

  // Données propriétaire
  const [ownerData, setOwnerData] = useState<OwnerDataType>({
    type: 'proprietaire',
    nom_prenom: '',
    telephone: '',
    ville_residence: '',
    situation_matrimoniale: '',
    vit_dans_cour: false,
    ville_bien: '',
    quartier_bien: '',
    type_bien: '',
    nombre_chambres: '',
    nombre_douches: '',
    cuisine: false,
    balcon: false,
    cour_interne: false,
    espace_parking: false,
    garage_accessible: false,
    type_batiment: '',
    etat_bien: '',
    duree_location: '',
    montant_loyer: '',
    conditions_location: '',
    colocation_autorisee: false,
    profession_souhaitee: '',
    type_locataire: '',
    nombre_max_occupants: '',
    criteres_specifiques: '',
    acces_eau: '',
    electricite: '',
    gardien: false,
    portail: false,
    cameras: false,
    accessibilite: '',
    environnement: '',
    proximite_ecoles: false,
    proximite_marche: false,
    proximite_transport: false,
    proximite_lieu_culte: false,
    animaux_autorises: false,
    autres_exigences: '',
  });

  // Remontée du champ au-dessus du clavier + « Entrée » = champ suivant.
  // Une suite par phase : chacune a sa propre zone de défilement.
  const clavier = useFormulaireClavier(['nom_prenom', 'telephone', 'ville_residence', 'ville_bien', 'quartier_bien', 'montant_loyer', 'nombre_chambres', 'nombre_douches', 'conditions_location', 'profession_souhaitee', 'nombre_max_occupants', 'criteres_specifiques', 'autres_exigences']);
  const clavierAnnonce = useFormulaireClavier(['titre', 'description', 'prix', 'surface', 'chambres', 'salles_de_bain', 'adresse', 'ville', 'quartier', 'annee_construction', 'pays']);

  // Données annonce
  const [propertyData, setPropertyData] = useState<PropertyDataType>({
    titre: '',
    description: '',
    type: 'appartement',
    operation: 'location',
    prix: '',
    devise: 'GNF',
    surface: '',
    chambres: '',
    salles_de_bain: '',
    adresse: '',
    ville: '',
    quartier: '',
    pays: 'Guinée',
    etat: 'bon',
    annee_construction: '',
    meuble: false,
    climatisation: false,
    parking: false,
    jardin: false,
    terrasse: false,
    piscine: false,
    images: [],
    video: null,
  });

  // Helpers
  const handleOwnerChange = (name: keyof OwnerDataType, value: any) => {
    setOwnerData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleOwnerNumber = (name: keyof OwnerDataType, text: string) => {
    if (text === '' || /^\d+$/.test(text)) {
      handleOwnerChange(name, text);
    }
  };

  const handlePropertyChange = (name: keyof PropertyDataType, value: any) => {
    setPropertyData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets) {
      setPropertyData((prev) => ({
        ...prev,
        images: [...prev.images, ...result.assets],
      }));
    }
  };

  const removeImage = (index: number) => {
    setPropertyData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const pickVideo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPropertyData((prev) => ({ ...prev, video: result.assets[0] }));
    }
  };

  const removeVideo = () => {
    setPropertyData((prev) => ({ ...prev, video: null }));
  };

  const populatePropertyFromOwner = () => {
    setPropertyData((prev) => ({
      ...prev,
      ville: ownerData.ville_bien,
      quartier: ownerData.quartier_bien,
      type: ownerData.type_bien || 'appartement',
      chambres: ownerData.nombre_chambres,
      salles_de_bain: ownerData.nombre_douches,
      prix: ownerData.montant_loyer,
      parking: ownerData.espace_parking,
    }));
  };

  // Validations
  const validateOwnerStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};
    if (step === 1) {
      if (ownerData.type === 'proprietaire' && !ownerData.nom_prenom.trim())
        newErrors.nom_prenom = tr('Nom requis', 'Name required');
      if (!ownerData.telephone.trim()) newErrors.telephone = tr('Téléphone requis', 'Phone required');
      if (!ownerData.ville_residence.trim())
        newErrors.ville_residence = tr('Ville requise', 'City required');
    }
    if (step === 2) {
      if (!ownerData.ville_bien.trim()) newErrors.ville_bien = tr('Ville du bien requise', 'Property city required');
      if (!ownerData.quartier_bien.trim()) newErrors.quartier_bien = tr('Quartier requis', 'Neighbourhood required');
      if (!ownerData.type_bien) newErrors.type_bien = tr('Type de bien requis', 'Property type required');
      if (!ownerData.montant_loyer) newErrors.montant_loyer = tr('Montant requis', 'Amount required');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validatePropertyStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};
    if (step === 1) {
      if (!propertyData.titre.trim()) newErrors.titre = tr('Titre requis', 'Title required');
      if (!propertyData.description.trim())
        newErrors.description = tr('Description requise', 'Description required');
      if (!propertyData.prix) newErrors.prix = tr('Prix requis', 'Price required');
    }
    if (step === 2) {
      if (!propertyData.adresse.trim()) newErrors.adresse = tr('Adresse requise', 'Address required');
      if (!propertyData.ville.trim()) newErrors.ville = tr('Ville requise', 'City required');
    }
    if (step === 3) {
      if (propertyData.images.length === 0)
        newErrors.images = tr('Au moins une image requise', 'At least one image required');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Soumission propriétaire
  const submitOwnerData = async (): Promise<number | null> => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(ownerData).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== '') {
          params.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : v);
        }
      });
      const res = await postResource(`/proprietaires?${params.toString()}`, null);
      if (res.status === 200 || res.status === 201) {
        const id = res.data.data?.id_proprietaire;
        setOwnerId(id);
        return id;
      }
      throw new Error('Réponse inattendue');
    } catch {
      Alert.alert(tr('Erreur', 'Error'), tr("Erreur lors de l'enregistrement du propriétaire", 'Error while saving the owner'));
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Choix agent
  const handleAgencyCreate = async () => {
    setPhase('loading');
    const id = await submitOwnerData();
    if (id) {
      setTypeSucces('agent');
      setPhase('success');
    } else {
      setPhase('choice');
    }
  };

  // Choix soi-même
  const handleSelfCreate = async () => {
    setPhase('loading');
    const id = await submitOwnerData();
    if (id) {
      Alert.alert(
        tr('Succès', 'Success'),
        tr('Propriétaire enregistré ! Créez maintenant votre annonce.', 'Owner saved! Now create your listing.')
      );
      populatePropertyFromOwner();
      setPropertyStep(1);
      setPhase('property');
    } else {
      setPhase('choice');
    }
  };

  // Soumission finale annonce
  const handleSubmitProperty = async () => {
    if (!ownerId) {
      Alert.alert(tr('Erreur', 'Error'), tr('Identifiant propriétaire manquant.', 'Missing owner ID.'));
      return;
    }
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      queryParams.append('id_proprietaire', ownerId.toString());
      queryParams.append('idagent', '6');

      Object.keys(propertyData).forEach((key) => {
        if (key !== 'images' && key !== 'video') {
          const value = propertyData[key as keyof PropertyDataType];
          if (typeof value === 'boolean') {
            queryParams.append(key, value ? '1' : '0');
          } else if (value && typeof value === 'string' && value.trim() !== '') {
            queryParams.append(key, value);
          } else if (value && typeof value === 'number') {
            queryParams.append(key, value);
          }
        }
      });

      const formData = new FormData();
      propertyData.images.forEach((img, idx) => {
        formData.append('images[]', {
          uri: img.uri,
          type: img.mimeType || 'image/jpeg',
          name: img.fileName || `photo_${idx}.jpg`,
        } as any);
      });
      if (propertyData.video) {
        formData.append('video', {
          uri: propertyData.video.uri,
          type: propertyData.video.mimeType || 'video/mp4',
          name: propertyData.video.fileName || 'video.mp4',
        } as any);
      }

      const endpoint = `/proprieteproprietaire?${queryParams.toString()}`;
      const res = await postFile(endpoint, formData);
      if (res && (res.status === 200 || res.status === 201)) {
        setTypeSucces('annonce');
        setPhase('success');
      } else {
        throw new Error();
      }
    } catch {
      Alert.alert(tr('Erreur', 'Error'), tr("Erreur lors de la publication de l'annonce", 'Error while publishing the listing'));
    } finally {
      setLoading(false);
    }
  };

  // Navigation propriétaire
  // Chaque nouvelle étape s'affiche depuis le haut, clavier refermé.
  const allerEtapeProprietaire = (etape: number) => {
    Keyboard.dismiss();
    setOwnerStep(etape);
    clavier.revenirEnHaut();
  };
  const allerEtapeAnnonce = (etape: number) => {
    Keyboard.dismiss();
    setPropertyStep(etape);
    clavierAnnonce.revenirEnHaut();
  };

  const alerteChampsRequis = () =>
    Alert.alert(
      tr('Champ requis', 'Required field'),
      tr('Veuillez remplir les champs obligatoires', 'Please fill in the required fields')
    );

  const ownerNext = () => {
    if (ownerStep < 3) {
      if (validateOwnerStep(ownerStep)) allerEtapeProprietaire(ownerStep + 1);
      else alerteChampsRequis();
    } else if (ownerStep === 3) {
      allerEtapeProprietaire(4);
    }
  };
  const ownerPrev = () => allerEtapeProprietaire(Math.max(1, ownerStep - 1));

  // Navigation annonce
  const propertyNext = () => {
    if (propertyStep < 3) {
      if (validatePropertyStep(propertyStep)) allerEtapeAnnonce(propertyStep + 1);
      else alerteChampsRequis();
    } else if (propertyStep === 3) {
      if (validatePropertyStep(3)) allerEtapeAnnonce(4);
      else alerteChampsRequis();
    }
  };
  const propertyPrev = () => allerEtapeAnnonce(Math.max(1, propertyStep - 1));

  const retourAccueil = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Puces à choix unique / multiple branchées sur les données du propriétaire
  const choixProprio = (name: keyof OwnerDataType, options: OptionChoix<string>[]) => (
    <FormChips
      options={options}
      values={ownerData[name] ? [ownerData[name] as string] : []}
      onToggle={(v) => handleOwnerChange(name, v)}
    />
  );
  const casesProprio = <K extends keyof OwnerDataType>(options: OptionChoix<K & string>[]) => (
    <FormChips
      options={options}
      values={options.filter((o) => ownerData[o.value] === true).map((o) => o.value)}
      onToggle={(v) => handleOwnerChange(v, !ownerData[v])}
    />
  );

  // Rendu des étapes propriétaire
  const renderOwnerStep = () => {
    switch (ownerStep) {
      case 1:
        return (
          <FormSection
            title={tr('Informations du propriétaire', 'Owner information')}
            description={tr('Ces données restent confidentielles', 'This information remains confidential')}
            divider={false}
          >
            <FormField label={tr('Type', 'Type')} required>
              <FormSegmented
                options={TYPES_ANNONCEUR}
                value={ownerData.type}
                onChange={(t) => handleOwnerChange('type', t)}
              />
            </FormField>

            <FormField
              label={
                ownerData.type === 'agence'
                  ? tr("Nom de l'agence & agent", 'Agency & agent name')
                  : ownerData.type === 'demarcheur'
                  ? tr('Nom du démarcheur', 'Broker name')
                  : tr('Nom et prénom', 'Full name')
              }
              required={ownerData.type === 'proprietaire'}
              error={errors.nom_prenom}
            >
              <FormInput
                {...clavier.champ('nom_prenom')}
                error={!!errors.nom_prenom}
                value={ownerData.nom_prenom}
                onChangeText={(text) => handleOwnerChange('nom_prenom', text)}
                placeholder={tr('Ex: Mamadou Diallo', 'e.g. Mamadou Diallo')}
              />
            </FormField>

            <FormField label={tr('Téléphone', 'Phone')} required error={errors.telephone}>
              <FormInput
                {...clavier.champ('telephone')}
                error={!!errors.telephone}
                leftIcon="call-outline"
                value={ownerData.telephone}
                onChangeText={(text) => handleOwnerChange('telephone', text)}
                placeholder="+224 6XX XXX XXX"
                keyboardType="phone-pad"
              />
            </FormField>

            <FormField label={tr('Ville de résidence', 'City of residence')} required error={errors.ville_residence}>
              <FormInput
                {...clavier.champ('ville_residence')}
                error={!!errors.ville_residence}
                value={ownerData.ville_residence}
                onChangeText={(text) => handleOwnerChange('ville_residence', text)}
                placeholder="Conakry"
              />
            </FormField>

            <FormField label={tr('Situation matrimoniale', 'Marital status')}>
              <FormSegmented
                options={SITUATIONS_MATRIMONIALES}
                value={ownerData.situation_matrimoniale}
                onChange={(opt) => handleOwnerChange('situation_matrimoniale', opt)}
              />
            </FormField>

            <FormSwitch
              label={tr('Le propriétaire vit dans la cour', 'The owner lives on the premises')}
              value={ownerData.vit_dans_cour}
              onValueChange={(val) => handleOwnerChange('vit_dans_cour', val)}
            />
          </FormSection>
        );

      case 2:
        return (
          <FormSection
            title={tr('Informations sur le bien', 'Property information')}
            description={tr('Décrivez le bien à louer', 'Describe the property for rent')}
            divider={false}
          >
            <FormRow>
              <FormField label={tr('Ville du bien', 'Property city')} required error={errors.ville_bien} style={styles.flex1}>
                <FormInput
                  {...clavier.champ('ville_bien')}
                  error={!!errors.ville_bien}
                  value={ownerData.ville_bien}
                  onChangeText={(text) => handleOwnerChange('ville_bien', text)}
                  placeholder="Conakry"
                />
              </FormField>
              <FormField label={tr('Quartier', 'Neighbourhood')} required error={errors.quartier_bien} style={styles.flex1}>
                <FormInput
                  {...clavier.champ('quartier_bien')}
                  error={!!errors.quartier_bien}
                  value={ownerData.quartier_bien}
                  onChangeText={(text) => handleOwnerChange('quartier_bien', text)}
                  placeholder="Kaloum, Ratoma…"
                />
              </FormField>
            </FormRow>

            <FormField label={tr('Type de bien', 'Property type')} required error={errors.type_bien}>
              {choixProprio('type_bien', TYPES_BIEN_PROPRIETAIRE)}
            </FormField>

            <FormField label={tr('Montant du loyer', 'Rent amount')} required error={errors.montant_loyer}>
              <FormInput
                {...clavier.champ('montant_loyer')}
                error={!!errors.montant_loyer}
                value={ownerData.montant_loyer}
                onChangeText={(text) => handleOwnerNumber('montant_loyer', text)}
                placeholder={tr('Ex: 2000000', 'e.g. 2000000')}
                keyboardType="numeric"
                suffix="GNF"
              />
            </FormField>

            <FormRow>
              <FormField label={tr('Nb. chambres', 'Bedrooms')} style={styles.flex1}>
                <FormInput
                  {...clavier.champ('nombre_chambres')}
                  value={ownerData.nombre_chambres}
                  onChangeText={(text) => handleOwnerNumber('nombre_chambres', text)}
                  placeholder="0"
                  keyboardType="numeric"
                />
              </FormField>
              <FormField label={tr('Nb. douches', 'Showers')} style={styles.flex1}>
                <FormInput
                  {...clavier.champ('nombre_douches')}
                  value={ownerData.nombre_douches}
                  onChangeText={(text) => handleOwnerNumber('nombre_douches', text)}
                  placeholder="0"
                  keyboardType="numeric"
                />
              </FormField>
            </FormRow>

            <FormField label={tr('Type de bâtiment', 'Building type')}>{choixProprio('type_batiment', TYPES_BATIMENT)}</FormField>
            <FormField label={tr('État du bien', 'Property condition')}>{choixProprio('etat_bien', ETATS_BIEN)}</FormField>

            <FormField label={tr('Durée de location', 'Rental duration')}>
              <FormSegmented
                options={DUREES_LOCATION}
                value={ownerData.duree_location}
                onChange={(d) => handleOwnerChange('duree_location', d)}
              />
            </FormField>

            <FormField label={tr('Conditions de location', 'Rental terms')}>
              <FormInput
                {...clavier.champ('conditions_location', { multiligne: true })}
                value={ownerData.conditions_location}
                onChangeText={(text) => handleOwnerChange('conditions_location', text)}
                placeholder={tr('Caution, avance…', 'Deposit, advance payment…')}
                numberOfLines={3}
              />
            </FormField>

            <FormField label={tr('Équipements disponibles', 'Available amenities')}>{casesProprio(EQUIPEMENTS_PROPRIETAIRE)}</FormField>
          </FormSection>
        );

      case 3:
        return (
          <FormSection
            title={tr('Profil locataire & environnement', 'Tenant profile & surroundings')}
            description={tr('Précisez vos préférences (optionnel)', 'Specify your preferences (optional)')}
            divider={false}
          >
            <FormField label={tr('Profession souhaitée', 'Preferred occupation')}>
              <FormInput
                {...clavier.champ('profession_souhaitee')}
                value={ownerData.profession_souhaitee}
                onChangeText={(text) => handleOwnerChange('profession_souhaitee', text)}
                placeholder={tr('Fonctionnaire, étudiant…', 'Civil servant, student…')}
              />
            </FormField>

            <FormField label={tr('Type de locataire', 'Tenant type')}>
              <FormSegmented
                options={TYPES_LOCATAIRE}
                value={ownerData.type_locataire}
                onChange={(l) => handleOwnerChange('type_locataire', l)}
              />
            </FormField>

            <FormField label={tr("Nombre max d'occupants", 'Max. number of occupants')}>
              <FormInput
                {...clavier.champ('nombre_max_occupants')}
                value={ownerData.nombre_max_occupants}
                onChangeText={(text) => handleOwnerNumber('nombre_max_occupants', text)}
                placeholder={tr('Ex: 4', 'e.g. 4')}
                keyboardType="numeric"
              />
            </FormField>

            <FormField label={tr('Accès eau', 'Water supply')}>
              <FormSegmented
                options={ACCES_EAU}
                value={ownerData.acces_eau}
                onChange={(w) => handleOwnerChange('acces_eau', w)}
              />
            </FormField>

            <FormField label={tr('Électricité', 'Electricity')}>{choixProprio('electricite', ELECTRICITE)}</FormField>

            <FormField label={tr('Accessibilité', 'Accessibility')}>
              <FormSegmented
                options={ACCESSIBILITE}
                value={ownerData.accessibilite}
                onChange={(a) => handleOwnerChange('accessibilite', a)}
              />
            </FormField>

            <FormField label={tr('Environnement', 'Surroundings')}>
              <FormSegmented
                options={ENVIRONNEMENT}
                value={ownerData.environnement}
                onChange={(env) => handleOwnerChange('environnement', env)}
              />
            </FormField>

            <FormField label={tr('Sécurité & proximité', 'Security & nearby')}>{casesProprio(SECURITE_PROXIMITE)}</FormField>

            <FormField label={tr('Critères spécifiques', 'Specific criteria')}>
              <FormInput
                {...clavier.champ('criteres_specifiques', { multiligne: true })}
                value={ownerData.criteres_specifiques}
                onChangeText={(text) => handleOwnerChange('criteres_specifiques', text)}
                numberOfLines={3}
              />
            </FormField>

            <FormField label={tr('Autres exigences', 'Other requirements')}>
              <FormInput
                {...clavier.champ('autres_exigences', { multiligne: true })}
                value={ownerData.autres_exigences}
                onChangeText={(text) => handleOwnerChange('autres_exigences', text)}
                numberOfLines={3}
              />
            </FormField>
          </FormSection>
        );

      case 4:
        return (
          <FormSection
            title={tr('Récapitulatif', 'Summary')}
            description={tr('Vérifiez vos informations avant de continuer', 'Check your information before continuing')}
            divider={false}
          >
            <RecapCard titre={tr('Propriétaire', 'Owner')} icone="person-outline">
              <RecapRow
                label={tr('Type', 'Type')}
                value={
                  ownerData.type === 'proprietaire'
                    ? tr('Propriétaire', 'Owner')
                    : ownerData.type === 'agence'
                    ? tr('Agence immobilière', 'Real estate agency')
                    : tr('Démarcheur/Mandataire', 'Broker/Agent')
                }
              />
              <RecapRow label={tr('Nom / Raison sociale', 'Name / Company name')} value={ownerData.nom_prenom || tr('Non renseigné', 'Not provided')} />
              <RecapRow label={tr('Téléphone', 'Phone')} value={ownerData.telephone} />
              <RecapRow label={tr('Ville résidence', 'City of residence')} value={ownerData.ville_residence} />
              <RecapRow
                label={tr('Situation matrimoniale', 'Marital status')}
                value={libelleDe(SITUATIONS_MATRIMONIALES, ownerData.situation_matrimoniale)}
              />
              <RecapRow
                label={tr('Vit dans la cour', 'Lives on the premises')}
                value={ownerData.vit_dans_cour ? tr('Oui', 'Yes') : tr('Non', 'No')}
                dernier
              />
            </RecapCard>

            <RecapCard titre={tr('Bien immobilier', 'Property')} icone="home-outline">
              <RecapRow label={tr('Lieu', 'Location')} value={`${ownerData.quartier_bien}, ${ownerData.ville_bien}`} />
              <RecapRow label={tr('Type', 'Type')} value={libelleDe(TYPES_BIEN_PROPRIETAIRE, ownerData.type_bien)} />
              <RecapRow label={tr('Loyer', 'Rent')} value={`${ownerData.montant_loyer} GNF`} />
              <RecapRow
                label={tr('Chambres / Douches', 'Bedrooms / Showers')}
                value={`${ownerData.nombre_chambres || 0} / ${ownerData.nombre_douches || 0}`}
              />
              <RecapRow label={tr('État', 'Condition')} value={libelleDe(ETATS_BIEN, ownerData.etat_bien)} dernier />
            </RecapCard>
          </FormSection>
        );

      default:
        return null;
    }
  };

  // Rendu des étapes annonce
  const renderPropertyStep = () => {
    switch (propertyStep) {
      case 1:
        return (
          <FormSection title={tr("Informations générales de l'annonce", 'General listing information')} divider={false}>
            <FormField label={tr("Titre de l'annonce", 'Listing title')} required error={errors.titre}>
              <FormInput
                {...clavierAnnonce.champ('titre')}
                error={!!errors.titre}
                value={propertyData.titre}
                onChangeText={(text) => handlePropertyChange('titre', text)}
                placeholder={tr('Ex: Bel appartement 3 pièces à Kaloum', 'e.g. Nice 3-room apartment in Kaloum')}
              />
            </FormField>

            <FormField label={tr('Description', 'Description')} required error={errors.description}>
              <FormInput
                {...clavierAnnonce.champ('description', { multiligne: true })}
                error={!!errors.description}
                value={propertyData.description}
                onChangeText={(text) => handlePropertyChange('description', text)}
                placeholder={tr('Décrivez le bien en détail…', 'Describe the property in detail…')}
                numberOfLines={4}
              />
            </FormField>

            <FormField label={tr('Type de bien', 'Property type')}>
              <FormChips
                options={TYPES_BIEN_ANNONCE}
                values={[propertyData.type]}
                onToggle={(t) => handlePropertyChange('type', t)}
              />
            </FormField>

            <FormField label={tr('Opération', 'Transaction')}>
              <FormSegmented
                options={OPERATIONS}
                value={propertyData.operation}
                onChange={(op) => handlePropertyChange('operation', op)}
              />
            </FormField>

            <FormField label={tr('Prix', 'Price')} required error={errors.prix}>
              <FormInput
                {...clavierAnnonce.champ('prix')}
                error={!!errors.prix}
                value={propertyData.prix}
                onChangeText={(text) => handlePropertyChange('prix', text)}
                placeholder="0"
                keyboardType="numeric"
                suffix={propertyData.devise}
              />
            </FormField>

            <FormField label={tr('Devise', 'Currency')}>
              <FormSegmented
                options={DEVISES}
                value={propertyData.devise}
                onChange={(dev) => handlePropertyChange('devise', dev)}
              />
            </FormField>

            <FormField label={tr('Surface', 'Area')}>
              <FormInput
                {...clavierAnnonce.champ('surface')}
                value={propertyData.surface}
                onChangeText={(text) => handlePropertyChange('surface', text)}
                placeholder="0"
                keyboardType="numeric"
                suffix="m²"
              />
            </FormField>

            <FormRow>
              <FormField label={tr('Chambres', 'Bedrooms')} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('chambres')}
                  value={propertyData.chambres}
                  onChangeText={(text) => handlePropertyChange('chambres', text)}
                  placeholder="0"
                  keyboardType="numeric"
                />
              </FormField>
              <FormField label={tr('Salles de bain', 'Bathrooms')} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('salles_de_bain')}
                  value={propertyData.salles_de_bain}
                  onChangeText={(text) => handlePropertyChange('salles_de_bain', text)}
                  placeholder="0"
                  keyboardType="numeric"
                />
              </FormField>
            </FormRow>
          </FormSection>
        );

      case 2:
        return (
          <FormSection title={tr('Localisation & état du bien', 'Location & condition')} divider={false}>
            <FormField label={tr('Adresse', 'Address')} required error={errors.adresse}>
              <FormInput
                {...clavierAnnonce.champ('adresse')}
                error={!!errors.adresse}
                leftIcon="location-outline"
                value={propertyData.adresse}
                onChangeText={(text) => handlePropertyChange('adresse', text)}
                placeholder={tr('Rue, numéro…', 'Street, number…')}
              />
            </FormField>

            <FormRow>
              <FormField label={tr('Ville', 'City')} required error={errors.ville} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('ville')}
                  error={!!errors.ville}
                  value={propertyData.ville}
                  onChangeText={(text) => handlePropertyChange('ville', text)}
                  placeholder="Conakry"
                />
              </FormField>
              <FormField label={tr('Quartier', 'Neighbourhood')} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('quartier')}
                  value={propertyData.quartier}
                  onChangeText={(text) => handlePropertyChange('quartier', text)}
                  placeholder="Ratoma…"
                />
              </FormField>
            </FormRow>

            <FormField label={tr('État', 'Condition')}>
              <FormChips
                options={ETATS_ANNONCE}
                values={[propertyData.etat]}
                onToggle={(et) => handlePropertyChange('etat', et)}
              />
            </FormField>

            <FormRow>
              <FormField label={tr('Année de construction', 'Year built')} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('annee_construction')}
                  value={propertyData.annee_construction}
                  onChangeText={(text) => handlePropertyChange('annee_construction', text)}
                  placeholder="2020"
                  keyboardType="numeric"
                />
              </FormField>
              <FormField label={tr('Pays', 'Country')} style={styles.flex1}>
                <FormInput
                  {...clavierAnnonce.champ('pays')}
                  value={propertyData.pays}
                  onChangeText={(text) => handlePropertyChange('pays', text)}
                />
              </FormField>
            </FormRow>
          </FormSection>
        );

      case 3:
        return (
          <FormSection
            title={tr('Équipements & médias', 'Amenities & media')}
            description={tr('Ajoutez au moins une photo', 'Add at least one photo')}
            divider={false}
          >
            <FormField label={tr('Équipements', 'Amenities')}>
              <FormChips
                options={EQUIPEMENTS_ANNONCE}
                values={EQUIPEMENTS_ANNONCE.filter((o) => propertyData[o.value]).map((o) => o.value)}
                onToggle={(eq) => handlePropertyChange(eq, !propertyData[eq])}
              />
            </FormField>

            <FormField label={tr('Photos du bien', 'Property photos')} required error={errors.images}>
              <Pressable
                style={({ pressed }) => [styles.upload, !!errors.images && styles.uploadErreur, pressed && { opacity: 0.7 }]}
                onPress={pickImages}
                accessibilityRole="button"
                accessibilityLabel={tr('Ajouter des photos', 'Add photos')}
              >
                <Ionicons name="camera-outline" size={26} color={FORM_COLORS.text} />
                <Text style={styles.uploadTexte}>{tr('Ajouter des photos', 'Add photos')}</Text>
                <Text style={styles.uploadAide}>
                  {propertyData.images.length > 0
                    ? tr(
                        `${propertyData.images.length} photo(s) sélectionnée(s)`,
                        `${propertyData.images.length} photo${propertyData.images.length > 1 ? 's' : ''} selected`
                      )
                    : tr('Depuis votre galerie, plusieurs à la fois', 'From your gallery, several at once')}
                </Text>
              </Pressable>
              {propertyData.images.length > 0 && (
                <View style={styles.miniatures}>
                  {propertyData.images.map((img, idx) => (
                    <View key={`${img.uri}-${idx}`} style={styles.miniature}>
                      <Image source={{ uri: img.uri }} style={styles.miniatureImage} />
                      <Pressable
                        style={styles.retirerImage}
                        onPress={() => removeImage(idx)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={tr(`Retirer la photo ${idx + 1}`, `Remove photo ${idx + 1}`)}
                      >
                        <Ionicons name="close" size={14} color="#fff" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </FormField>

            <FormField label={tr('Vidéo (optionnel)', 'Video (optional)')}>
              <Pressable
                style={({ pressed }) => [styles.upload, pressed && { opacity: 0.7 }]}
                onPress={pickVideo}
                accessibilityRole="button"
                accessibilityLabel={tr('Ajouter une vidéo', 'Add a video')}
              >
                <Ionicons name="videocam-outline" size={26} color={FORM_COLORS.text} />
                <Text style={styles.uploadTexte}>{tr('Ajouter une vidéo', 'Add a video')}</Text>
              </Pressable>
              {propertyData.video && (
                <View style={styles.video}>
                  <Ionicons name="film-outline" size={20} color={FORM_COLORS.text} />
                  <Text style={styles.videoNom} numberOfLines={1}>
                    {propertyData.video.fileName || 'video.mp4'}
                  </Text>
                  <Pressable
                    onPress={removeVideo}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={tr('Retirer la vidéo', 'Remove the video')}
                  >
                    <Ionicons name="trash-outline" size={20} color={FORM_COLORS.danger} />
                  </Pressable>
                </View>
              )}
            </FormField>
          </FormSection>
        );

      case 4:
        return (
          <FormSection
            title={tr("Récapitulatif de l'annonce", 'Listing summary')}
            description={tr('Vérifiez avant de publier', 'Check before publishing')}
            divider={false}
          >
            <RecapCard titre={tr('Annonce', 'Listing')} icone="document-text-outline">
              <RecapRow label={tr('Titre', 'Title')} value={propertyData.titre} />
              <RecapRow
                label={tr('Type / Opération', 'Type / Transaction')}
                value={`${libelleDe(TYPES_BIEN_ANNONCE, propertyData.type)} – ${libelleDe(OPERATIONS, propertyData.operation)}`}
              />
              <RecapRow label={tr('Prix', 'Price')} value={`${propertyData.prix} ${propertyData.devise}`} />
              <RecapRow label={tr('Surface', 'Area')} value={propertyData.surface ? `${propertyData.surface} m²` : '–'} />
              <RecapRow
                label={tr('Chambres / SDB', 'Bedrooms / Bathrooms')}
                value={`${propertyData.chambres || 0} / ${propertyData.salles_de_bain || 0}`}
              />
              <RecapRow
                label={tr('Adresse', 'Address')}
                value={`${propertyData.adresse}, ${propertyData.quartier} ${propertyData.ville}`}
              />
              <RecapRow label={tr('État', 'Condition')} value={libelleDe(ETATS_ANNONCE, propertyData.etat)} />
              <RecapRow
                label={tr('Images', 'Photos')}
                value={tr(
                  `${propertyData.images.length} photo(s)`,
                  `${propertyData.images.length} photo${propertyData.images.length > 1 ? 's' : ''}`
                )}
              />
              <RecapRow label={tr('Vidéo', 'Video')} value={propertyData.video ? tr('Oui', 'Yes') : tr('Non', 'No')} />
              <RecapRow
                label={tr('Équipements', 'Amenities')}
                value={
                  EQUIPEMENTS_ANNONCE.filter((o) => propertyData[o.value] === true)
                    .map((o) => sansPictogramme(o.label))
                    .join(', ') || tr('Aucun', 'None')
                }
                dernier
              />
            </RecapCard>
          </FormSection>
        );

      default:
        return null;
    }
  };

  // Affichage principal selon phase.
  // En-tête photo (« hero ») comme « Nouvelle demande » ; `key` : chaque phase repart du haut.
  if (phase === 'loading') {
    return (
      <FormScreen
        key="loading"
        title={tr('Publier une annonce', 'Post a listing')}
        subtitle={sousTitre}
        headerVariant="hero"
        leftIcon="none"
      >
        <View style={styles.chargement}>
          <ActivityIndicator size="large" color={FORM_COLORS.primary} />
          <Text style={styles.chargementTexte}>{tr('Traitement en cours…', 'Processing…')}</Text>
        </View>
      </FormScreen>
    );
  }

  if (phase === 'success') {
    return (
      <FormScreen
        key="success"
        title={tr('Publier une annonce', 'Post a listing')}
        subtitle={sousTitre}
        headerVariant="hero"
        onLeftPress={retourAccueil}
        footer={
          <FormFooter>
            <FormButton
              title={tr("Retour à l'accueil", 'Back to home')}
              icon="home-outline"
              onPress={retourAccueil}
              style={styles.flex1}
            />
          </FormFooter>
        }
      >
        <View style={styles.succes}>
          <View style={styles.succesIcone}>
            <Ionicons name="checkmark-circle" size={72} color={FORM_COLORS.success} />
          </View>
          <Text style={styles.succesTitre}>{tr('Succès !', 'Success!')}</Text>
          <Text style={styles.succesMessage}>
            {typeSucces === 'agent'
              ? tr(
                  'Propriétaire enregistré avec succès ! Un agent vous contactera très prochainement pour créer votre annonce.',
                  'Owner saved successfully! An agent will contact you very soon to create your listing.'
                )
              : tr(
                  'Félicitations ! Votre annonce a été publiée avec succès. Elle sera visible après validation.',
                  'Congratulations! Your listing has been published successfully. It will be visible once approved.'
                )}
          </Text>
        </View>
      </FormScreen>
    );
  }

  if (phase === 'choice') {
    const options: { id: 'moi' | 'agent'; icone: IconName; titre: string; description: string }[] = [
      {
        id: 'moi',
        icone: 'create-outline',
        titre: tr("Créer l'annonce moi-même", 'Create the listing myself'),
        description: tr(
          "Vous renseignez l'annonce et ajoutez les photos. Elle sera visible après validation.",
          'You fill in the listing and add the photos. It will be visible once approved.'
        ),
      },
      {
        id: 'agent',
        icone: 'call-outline',
        titre: tr("Laisser un agent créer l'annonce", 'Let an agent create the listing'),
        description: tr(
          "Vos informations sont transmises : un agent vous contacte pour créer l'annonce.",
          'Your details are passed on: an agent will contact you to create the listing.'
        ),
      },
    ];
    return (
      <FormScreen
        key="choice"
        title={tr('Publier une annonce', 'Post a listing')}
        subtitle={sousTitre}
        headerVariant="hero"
        footer={
          <FormNavigation
            onPrev={() => setPhase('owner')}
            prevLabel={tr('Modifier', 'Edit')}
            onNext={choixCreation === 'moi' ? handleSelfCreate : handleAgencyCreate}
            nextLabel={tr('Continuer', 'Continue')}
          />
        }
      >
        <FormSection
          title={tr('Que souhaitez-vous faire ?', 'What would you like to do?')}
          description={tr("Choisissez comment créer l'annonce", 'Choose how to create the listing')}
          divider={false}
        >
          {options.map((o) => {
            const actif = choixCreation === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => setChoixCreation(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: actif }}
                accessibilityLabel={o.titre}
                style={({ pressed }) => [styles.choix, actif && styles.choixActif, pressed && { opacity: 0.85 }]}
              >
                <View style={[styles.choixIcone, actif && styles.choixIconeActive]}>
                  <Ionicons name={o.icone} size={22} color={actif ? '#fff' : FORM_COLORS.text} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.choixTitre}>{o.titre}</Text>
                  <Text style={styles.choixDescription}>{o.description}</Text>
                </View>
                <Ionicons
                  name={actif ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={actif ? FORM_COLORS.primary : FORM_COLORS.muted}
                />
              </Pressable>
            );
          })}
        </FormSection>
      </FormScreen>
    );
  }

  if (phase === 'property') {
    return (
      <FormScreen
        key="property"
        title={tr("Publier l'annonce", 'Publish the listing')}
        subtitle={sousTitre}
        headerVariant="hero"
        headerExtra={<FormStepper steps={ETAPES_ANNONCE} current={propertyStep - 1} />}
        scrollViewProps={{ ...clavierAnnonce.propsScrollView, showsVerticalScrollIndicator: false }}
        footer={
          propertyStep < 4 ? (
            <FormNavigation
              onPrev={propertyStep > 1 ? propertyPrev : undefined}
              onNext={propertyNext}
              nextLabel={propertyStep === 3 ? tr('Voir le récapitulatif', 'View summary') : tr('Suivant', 'Next')}
            />
          ) : (
            <FormNavigation
              onPrev={() => allerEtapeAnnonce(3)}
              prevLabel={tr('Modifier', 'Edit')}
              onNext={handleSubmitProperty}
              nextLabel={tr("Publier l'annonce", 'Publish listing')}
              loading={loading}
            />
          )
        }
      >
        {renderPropertyStep()}
        {clavierAnnonce.espaceClavier}
      </FormScreen>
    );
  }

  // Phase propriétaire par défaut
  return (
    <FormScreen
      key="owner"
      title={tr('Publier une annonce', 'Post a listing')}
      subtitle={sousTitre}
      headerVariant="hero"
      headerExtra={<FormStepper steps={ETAPES_PROPRIETAIRE} current={ownerStep - 1} />}
      scrollViewProps={{ ...clavier.propsScrollView, showsVerticalScrollIndicator: false }}
      footer={
        ownerStep < 4 ? (
          <FormNavigation
            onPrev={ownerStep > 1 ? ownerPrev : undefined}
            onNext={ownerNext}
            nextLabel={ownerStep === 3 ? tr('Voir le récapitulatif', 'View summary') : tr('Suivant', 'Next')}
          />
        ) : (
          <FormNavigation
            onPrev={() => allerEtapeProprietaire(3)}
            prevLabel={tr('Modifier', 'Edit')}
            onNext={() => setPhase('choice')}
            nextLabel={tr('Confirmer et continuer', 'Confirm and continue')}
          />
        )
      }
    >
      {renderOwnerStep()}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

// Composants auxiliaires du récapitulatif
const RecapCard = ({ titre, icone, children }: { titre: string; icone: IconName; children: React.ReactNode }) => (
  <View style={styles.recapCard}>
    <View style={styles.recapEntete}>
      <Ionicons name={icone} size={18} color={FORM_COLORS.info} />
      <Text style={styles.recapTitre}>{titre}</Text>
    </View>
    {children}
  </View>
);

const RecapRow = ({ label, value, dernier }: { label: string; value: string; dernier?: boolean }) => (
  <View style={[styles.recapRow, dernier && styles.recapRowDernier]}>
    <Text style={styles.recapLabel}>{label}</Text>
    <Text style={styles.recapValue}>{value}</Text>
  </View>
);

// Styles
const styles = StyleSheet.create({
  flex1: { flex: 1 },

  // Médias
  upload: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: FORM_COLORS.secondaryBorder,
    borderRadius: FORM_RADIUS.card,
    paddingVertical: 20,
    paddingHorizontal: 12,
    backgroundColor: FORM_COLORS.inputDisabled,
  },
  uploadErreur: { borderColor: FORM_COLORS.danger },
  uploadTexte: { marginTop: 6, fontSize: 14.5, fontWeight: '600', color: FORM_COLORS.text },
  uploadAide: { marginTop: 3, fontSize: 12, color: FORM_COLORS.muted },
  miniatures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  miniature: { width: 78, height: 78 },
  miniatureImage: {
    width: 78,
    height: 78,
    borderRadius: FORM_RADIUS.input,
    backgroundColor: FORM_COLORS.chip,
  },
  retirerImage: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: FORM_COLORS.danger,
    borderWidth: 2,
    borderColor: '#fff',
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
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 12,
  },
  videoNom: { flex: 1, fontSize: 14, color: FORM_COLORS.text },

  // Récapitulatif
  recapCard: {
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.card,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
    marginBottom: 16,
  },
  recapEntete: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  recapTitre: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  recapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FORM_COLORS.divider,
  },
  recapRowDernier: { borderBottomWidth: 0 },
  recapLabel: { color: FORM_COLORS.muted, fontSize: 13.5 },
  recapValue: { flexShrink: 1, color: FORM_COLORS.text, fontWeight: '600', fontSize: 13.5, textAlign: 'right' },

  // Choix du mode de création
  choix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.card,
    padding: 14,
    marginBottom: 12,
  },
  choixActif: { borderColor: FORM_COLORS.borderFocus, backgroundColor: FORM_COLORS.infoBg },
  choixIcone: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: FORM_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choixIconeActive: { backgroundColor: FORM_COLORS.primary },
  choixTitre: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  choixDescription: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 3, lineHeight: 17 },

  // Chargement / succès
  chargement: { alignItems: 'center', paddingTop: 80 },
  chargementTexte: { marginTop: 16, fontSize: 15, color: FORM_COLORS.text },
  succes: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 8 },
  succesIcone: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: FORM_COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  succesTitre: { fontSize: 24, fontWeight: '700', color: FORM_COLORS.text, marginBottom: 10 },
  succesMessage: { fontSize: 15, color: FORM_COLORS.text, textAlign: 'center', lineHeight: 21 },
});
