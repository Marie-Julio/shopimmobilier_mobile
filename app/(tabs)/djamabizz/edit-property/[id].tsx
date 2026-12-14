import {
  FORM_COLORS,
  FORM_RADIUS,
  FormButton,
  FormChips,
  FormDateInput,
  FormField,
  FormFooter,
  FormInput,
  FormRow,
  FormScreen,
  FormSection,
  FormSegmented,
  FormSelect,
  FormSwitch,
} from '@/components/form';
import useDjamabizzGuard, { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { deleteResource, getResource, postFile } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

const apiUrl = process.env.EXPO_PUBLIC_STORAGE_URL || process.env.EXPO_PUBLIC_API_URI_BASE;
const RETOUR_TABLEAU_DE_BORD = '/djamabizz/dashboard' as Href;

type Tr = (fr: string, en: string) => string;
type OptionTraduite = { fr: string; en: string; value: string };

/** Options d'un sélecteur dans la langue courante (résolu dans le composant). */
const traduire = (options: OptionTraduite[], tr: Tr) => options.map((o) => ({ label: tr(o.fr, o.en), value: o.value }));

// Options pour les sélecteurs
const TYPE_OPTIONS: OptionTraduite[] = [
  { fr: 'Appartement', en: 'Apartment', value: 'appartement' },
  { fr: 'Maison', en: 'House', value: 'maison' },
  { fr: 'Terrain', en: 'Land', value: 'terrain' },
  { fr: 'Commerce', en: 'Retail space', value: 'commerce' },
  { fr: 'Bureau', en: 'Office', value: 'bureau' },
  { fr: 'Entrepôt', en: 'Warehouse', value: 'entrepot' },
  { fr: 'Autre', en: 'Other', value: 'autre' },
];

const OPERATION_OPTIONS: OptionTraduite[] = [
  { fr: 'À vendre', en: 'For sale', value: 'vente' },
  { fr: 'À louer', en: 'For rent', value: 'location' },
  { fr: 'Location saisonnière', en: 'Holiday rental', value: 'location_saisonniere' },
  { fr: 'Échange', en: 'Exchange', value: 'echange' },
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

export default function EditProperty() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const onglets = useEspaceOngletsDjamabizz();
  const { tr } = useLangue();

  // États généraux
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [idAgent, setIdAgent] = useState<number | null>(null);
  const [property, setProperty] = useState<any>(null);

  // États du formulaire
  const [formData, setFormData] = useState({
    titre: '',
    description: '',
    type: 'appartement',
    operation: 'vente',
    etat: 'bon',
    prix: '',
    devise: 'GNF',
    surface: '',
    chambres: '',
    salles_de_bain: '',
    adresse: '',
    ville: '',
    quartier: '',
    meuble: false,
    climatisation: false,
    chauffage: false,
    internet: false,
    piscine: false,
    jardin: false,
    terrasse: false,
    parking: false,
    ascenseur: false,
    gardiennage: false,
    camera: false,
    statut: 'disponible',
    featured: false,
    expire_le: '',
    delete_images: [] as number[],
    new_images: [] as ImagePicker.ImagePickerAsset[],
    video: null as ImagePicker.ImagePickerAsset | null,
    delete_video: false,
  });

  // Remontée du champ au-dessus du clavier + « Entrée » = champ suivant.
  const clavier = useFormulaireClavier(['titre', 'description', 'prix', 'surface', 'chambres', 'salles_de_bain', 'adresse', 'ville', 'quartier']);

  const [existingImages, setExistingImages] = useState<any[]>([]);
  const [existingVideo, setExistingVideo] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Récupération de l'agent
  const fetchAgent = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/djamabizz?view=login');
        return null;
      }
      const decoded: any = jwtDecode(token);
      const agentRes = await getResource(`/agents-utilisateur/${decoded.id_utilisateur}`);
      return agentRes.data.id_agent;
    } catch (error) {
      console.error('Erreur fetchAgent:', error);
      return null;
    }
  };

  // Chargement de la propriété
  const fetchProperty = async () => {
    try {
      setLoading(true);
      const agentId = await fetchAgent();
      if (!agentId) return;
      setIdAgent(agentId);

      const response = await getResource(`/proprietes/${id}`);
      const data = response.data;
      setProperty(data);

      setFormData({
        titre: data.titre || '',
        description: data.description || '',
        type: data.type || 'appartement',
        operation: data.operation || 'vente',
        etat: data.etat || 'bon',
        prix: data.prix ? String(data.prix) : '',
        devise: data.devise || 'GNF',
        surface: data.surface ? String(data.surface) : '',
        chambres: data.chambres ? String(data.chambres) : '',
        salles_de_bain: data.salles_de_bain ? String(data.salles_de_bain) : '',
        adresse: data.adresse || '',
        ville: data.ville || '',
        quartier: data.quartier || '',
        meuble: Boolean(data.meuble),
        climatisation: Boolean(data.climatisation),
        chauffage: Boolean(data.chauffage),
        internet: Boolean(data.internet),
        piscine: Boolean(data.piscine),
        jardin: Boolean(data.jardin),
        terrasse: Boolean(data.terrasse),
        parking: Boolean(data.parking),
        ascenseur: Boolean(data.ascenseur),
        gardiennage: Boolean(data.gardiennage),
        camera: Boolean(data.camera),
        statut: data.statut || 'disponible',
        featured: Boolean(data.featured),
        expire_le: data.expire_le ? data.expire_le.split('T')[0] : '',
        delete_images: [],
        new_images: [],
        video: null,
        delete_video: false,
      });

      if (data.images) setExistingImages(data.images);
      if (data.video) setExistingVideo(data.video);
    } catch (error) {
      console.error('Erreur chargement propriété:', error);
      // trad() : appelé depuis l'effet de chargement, évalué au moment de l'erreur.
      showAlert(trad('Erreur', 'Error'), trad('Impossible de charger la propriété', 'Unable to load the property'));
      router.back();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperty();
  }, [id]);

  // Vérification d'autorisation
  if (!loading && property && idAgent !== property.id_agent) {
    return (
      <View style={styles.flex} onLayout={onglets.onLayout}>
        <FormScreen title={tr('Modifier', 'Edit')} variant="espace" leftIcon="back" fallbackHref={RETOUR_TABLEAU_DE_BORD}>
          <View style={styles.center}>
            <Ionicons name="lock-closed" size={48} color={FORM_COLORS.danger} />
            <Text style={styles.unauthorizedText}>
              {tr("Vous n'êtes pas autorisé à modifier cette propriété.", 'You are not allowed to edit this property.')}
            </Text>
          </View>
        </FormScreen>
      </View>
    );
  }

  const handleChange = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const toggleCheckbox = (name: string) => {
    setFormData((prev) => ({ ...prev, [name]: !prev[name as keyof typeof prev] }));
  };

  // ==================== IMAGES ====================
  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert(tr('Permission refusée', 'Permission denied'), tr('Autorisez l\'accès à la galerie', 'Allow access to your photo library'));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      base64: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      const totalImages =
        existingImages.length -
        formData.delete_images.length +
        formData.new_images.length +
        result.assets.length;
      if (totalImages > 40) {
        showAlert(tr('Limite atteinte', 'Limit reached'), tr('Maximum 40 images autorisées.', 'Maximum 40 images allowed.'));
        return;
      }

      const oversized = result.assets.filter(
        (asset) => (asset.fileSize || 0) > 5 * 1024 * 1024
      );
      if (oversized.length > 0) {
        showAlert(tr('Fichier trop volumineux', 'File too large'), tr('Certaines images dépassent 5MB.', 'Some images exceed 5 MB.'));
        return;
      }

      setFormData((prev) => ({
        ...prev,
        new_images: [...prev.new_images, ...result.assets],
      }));
      setErrors((prev) => ({ ...prev, images: '' }));
    }
  };

  const removeNewImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      new_images: prev.new_images.filter((_, i) => i !== index),
    }));
  };

  const markImageForDeletion = (imageId: number) => {
    if (!formData.delete_images.includes(imageId)) {
      setFormData((prev) => ({
        ...prev,
        delete_images: [...prev.delete_images, imageId],
      }));
    }
  };

  const unmarkImageForDeletion = (imageId: number) => {
    setFormData((prev) => ({
      ...prev,
      delete_images: prev.delete_images.filter((id) => id !== imageId),
    }));
  };

  const getImageUrl = (image: any) => {
    if (image.url) {
      return `${apiUrl}/storage/${image.url}`;
    }
    return undefined;
  };

  // ==================== VIDÉO ====================
  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert(tr('Permission refusée', 'Permission denied'), tr('Autorisez l\'accès à la galerie', 'Allow access to your photo library'));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      const videoAsset = result.assets[0];
      if (videoAsset.fileSize && videoAsset.fileSize > 300 * 1024 * 1024) {
        showAlert(tr('Trop volumineux', 'File too large'), tr('La vidéo ne doit pas dépasser 300MB', 'The video must not exceed 300 MB'));
        return;
      }
      const mimeType = videoAsset.mimeType || '';
      const allowed = ['video/mp4', 'video/avi', 'video/mpeg', 'video/quicktime', 'video/x-msvideo'];
      if (!allowed.some((type) => mimeType.includes(type))) {
        showAlert(tr('Format non supporté', 'Unsupported format'), tr('Formats acceptés: MP4, AVI, MPEG, MOV', 'Accepted formats: MP4, AVI, MPEG, MOV'));
        return;
      }
      setFormData((prev) => ({
        ...prev,
        video: videoAsset,
        delete_video: false,
      }));
    }
  };

  const removeVideo = () => {
    setFormData((prev) => ({
      ...prev,
      video: null,
      delete_video: true,
    }));
  };

  // ==================== VALIDATION ====================
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.titre.trim()) newErrors.titre = tr('Le titre est requis', 'Title is required');
    if (!formData.description.trim()) newErrors.description = tr('La description est requise', 'Description is required');
    if (!formData.prix) newErrors.prix = tr('Le prix est requis', 'Price is required');
    if (formData.prix && parseFloat(formData.prix) < 0) newErrors.prix = tr('Le prix doit être positif', 'Price must be positive');
    if (!formData.adresse.trim()) newErrors.adresse = tr('L\'adresse est requise', 'Address is required');
    if (!formData.ville.trim()) newErrors.ville = tr('La ville est requise', 'City is required');

    const totalImages =
      existingImages.length - formData.delete_images.length + formData.new_images.length;
    if (totalImages === 0) newErrors.images = tr('Au moins une image est requise', 'At least one image is required');
    else if (totalImages > 40) newErrors.images = tr('Maximum 40 images autorisées', 'Maximum 40 images allowed');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ==================== SOUMISSION ====================
  const handleSubmit = async () => {
    if (!validateForm()) {
      showAlert(tr('Erreur', 'Error'), tr('Veuillez corriger les champs en rouge.', 'Please correct the fields in red.'));
      return;
    }

    setSaving(true);
    try {
      const queryParams = new URLSearchParams();
      const excludeKeys = ['new_images', 'delete_images', 'video', 'delete_video'];
      Object.keys(formData).forEach((key) => {
        if (!excludeKeys.includes(key)) {
          const val = formData[key as keyof typeof formData];
          if (val !== '' && val !== null && val !== undefined) {
            queryParams.append(key, String(val));
          }
        }
      });
      const booleanFields = [
        'meuble',
        'climatisation',
        'chauffage',
        'internet',
        'piscine',
        'jardin',
        'terrasse',
        'parking',
        'ascenseur',
        'gardiennage',
        'camera',
        'featured',
      ];
      booleanFields.forEach((field) => {
        queryParams.append(field, formData[field as keyof typeof formData] ? '1' : '0');
      });

      if (formData.delete_images.length > 0) {
        // Le serveur valide `delete_images` comme un TABLEAU. L'ancien envoi
        // JSON.stringify([...]) donnait une chaine => 422 « must be an array » :
        // la suppression de photo echouait a chaque fois (teste contre le backend).
        formData.delete_images.forEach((idImage) => {
          queryParams.append('delete_images[]', String(idImage));
        });
      }
      if (formData.delete_video) {
        queryParams.append('delete_video', '1');
      }
      queryParams.append('id', id);

      const formDataToSend = new FormData();
      formData.new_images.forEach((asset) => {
        // @ts-ignore - FormData accepte les objets avec uri
        formDataToSend.append('new_images[]', {
          uri: asset.uri,
          name: asset.fileName || 'image.jpg',
          type: asset.mimeType || 'image/jpeg',
        });
      });
      if (formData.video) {
        // @ts-ignore
        formDataToSend.append('video', {
          uri: formData.video.uri,
          name: formData.video.fileName || 'video.mp4',
          type: formData.video.mimeType || 'video/mp4',
        });
      }

      const endpoint = `/updateproprietes?${queryParams.toString()}`;
      const res = await postFile(endpoint, formDataToSend);

      // L'intercepteur axios renvoie les 4xx comme des réponses normales :
      // sans ce contrôle, une erreur de validation affichait « Succès ».
      if (res.status !== 200 && res.status !== 201) {
        const details = res.data?.errors
          ? Object.values(res.data.errors as Record<string, string[]>).flat().join('\n')
          : res.data?.message;
        showAlert(
          tr('Erreur', 'Error'),
          details || tr(`Mise à jour refusée (code ${res.status}).`, `Update refused (code ${res.status}).`)
        );
        return;
      }

      showAlert(tr('Succès', 'Success'), tr('Propriété mise à jour avec succès', 'Property updated successfully'));
      router.back();
    } catch (error: any) {
      console.error('Erreur mise à jour:', error?.response?.status, error?.response?.data ?? error);
      const detail = error?.response?.data?.message || error?.message;
      showAlert(
        tr('Erreur', 'Error'),
        `${tr('Impossible de mettre à jour la propriété', 'Unable to update the property')}${detail ? `\n(${detail})` : ''}`
      );
    } finally {
      setSaving(false);
    }
  };

  // ==================== SUPPRESSION ====================
  const confirmDelete = () => {
    showAlert(
      tr('Confirmer la suppression', 'Confirm deletion'),
      tr(
        'Êtes-vous sûr de vouloir supprimer cette propriété ? Cette action est irréversible.',
        'Are you sure you want to delete this property? This action cannot be undone.'
      ),
      [
        { text: tr('Annuler', 'Cancel'), style: 'cancel' },
        { text: tr('Supprimer', 'Delete'), style: 'destructive', onPress: handleDelete },
      ]
    );
  };

  const handleDelete = async () => {
    try {
      await deleteResource(`/proprietes/${id}`);
      showAlert(tr('Succès', 'Success'), tr('Propriété supprimée', 'Property deleted'));
      router.back();
    } catch {
      showAlert(tr('Erreur', 'Error'), tr('Impossible de supprimer la propriété', 'Unable to delete the property'));
    }
  };

  // ==================== RENDU ====================
  if (loading) {
    return (
      <View style={styles.flex} onLayout={onglets.onLayout}>
        <FormScreen
          title={tr('Modifier la propriété', 'Edit property')}
          variant="espace"
          leftIcon="back"
          fallbackHref={RETOUR_TABLEAU_DE_BORD}
        >
          <View style={styles.center}>
            <ActivityIndicator size="large" color={FORM_COLORS.primary} />
            <Text style={styles.loadingText}>{tr('Chargement...', 'Loading...')}</Text>
          </View>
        </FormScreen>
      </View>
    );
  }

  const videoPresente = (existingVideo && !formData.delete_video) || formData.video;
  const typeOptions = traduire(TYPE_OPTIONS, tr);
  const operationOptions = traduire(OPERATION_OPTIONS, tr);
  const etatOptions = traduire(ETAT_OPTIONS, tr);
  const statutOptions = traduire(STATUT_OPTIONS, tr);
  const optionsEquipements = EQUIPEMENTS.map((e) => ({ label: tr(e.fr, e.en), value: e.key, icon: e.icon }));

  return (
    <View style={styles.flex} onLayout={onglets.onLayout}>
      <FormScreen
        title={tr('Modifier la propriété', 'Edit property')}
        variant="espace"
        leftIcon="back"
        fallbackHref={RETOUR_TABLEAU_DE_BORD}
        rightIcon="trash-outline"
        onRightPress={confirmDelete}
        rightAccessibilityLabel={tr('Supprimer la propriété', 'Delete property')}
        scrollViewProps={clavier.propsScrollView}
        footer={
          <>
            <FormFooter>
              <FormButton
                title={tr('Enregistrer', 'Save')}
                icon="save-outline"
                onPress={handleSubmit}
                loading={saving}
                style={styles.flex}
              />
            </FormFooter>
            <View style={{ height: onglets.espaceBas }} />
          </>
        }
      >
        <FormSection title={tr('Informations de base', 'Basic information')}>
          <FormField label={tr('Titre', 'Title')} required error={errors.titre}>
            <FormInput
              {...clavier.champ('titre')}
              value={formData.titre}
              onChangeText={(text) => handleChange('titre', text)}
              placeholder={tr('Ex: Magnifique appartement 3 chambres', 'E.g. Beautiful 3-bedroom apartment')}
              error={errors.titre}
            />
          </FormField>

          <FormField label="Description" required error={errors.description}>
            <FormInput
              {...clavier.champ('description', { multiligne: true })}
              value={formData.description}
              onChangeText={(text) => handleChange('description', text)}
              placeholder={tr('Description détaillée...', 'Detailed description...')}
              numberOfLines={6}
              error={errors.description}
            />
          </FormField>

          <FormField label="Type">
            <FormSelect
              value={formData.type}
              options={typeOptions}
              onChange={(value) => handleChange('type', value)}
              title={tr('Type de bien', 'Property type')}
            />
          </FormField>

          <FormField label={tr('Opération', 'Transaction')}>
            <FormSelect
              value={formData.operation}
              options={operationOptions}
              onChange={(value) => handleChange('operation', value)}
              title={tr('Opération', 'Transaction')}
            />
          </FormField>

          <FormField label={tr('État', 'Condition')}>
            <FormSelect
              value={formData.etat}
              options={etatOptions}
              onChange={(value) => handleChange('etat', value)}
              title={tr('État du bien', 'Condition')}
            />
          </FormField>
        </FormSection>

        <FormSection title={tr('Prix', 'Price')}>
          <FormField label={tr('Prix', 'Price')} required error={errors.prix}>
            <FormInput
              {...clavier.champ('prix')}
              value={formData.prix}
              onChangeText={(text) => handleChange('prix', text)}
              placeholder="0"
              keyboardType="numeric"
              suffix={formData.devise}
              error={errors.prix}
            />
          </FormField>
          <FormField label={tr('Devise', 'Currency')}>
            <FormSegmented
              options={DEVISE_OPTIONS}
              value={formData.devise}
              onChange={(value) => handleChange('devise', value)}
            />
          </FormField>
        </FormSection>

        <FormSection title={tr('Caractéristiques', 'Features')}>
          <FormField label={tr('Surface', 'Area')}>
            <FormInput
              {...clavier.champ('surface')}
              value={formData.surface}
              onChangeText={(text) => handleChange('surface', text)}
              placeholder="0"
              keyboardType="numeric"
              suffix="m²"
            />
          </FormField>
          <FormRow>
            <FormField label={tr('Chambres', 'Bedrooms')} style={styles.flex}>
              <FormInput
                {...clavier.champ('chambres')}
                value={formData.chambres}
                onChangeText={(text) => handleChange('chambres', text)}
                placeholder="0"
                keyboardType="numeric"
              />
            </FormField>
            <FormField label={tr('Salles de bain', 'Bathrooms')} style={styles.flex}>
              <FormInput
                {...clavier.champ('salles_de_bain')}
                value={formData.salles_de_bain}
                onChangeText={(text) => handleChange('salles_de_bain', text)}
                placeholder="0"
                keyboardType="numeric"
              />
            </FormField>
          </FormRow>
        </FormSection>

        <FormSection title={tr('Localisation', 'Location')}>
          <FormField label={tr('Adresse', 'Address')} required error={errors.adresse}>
            <FormInput
              {...clavier.champ('adresse')}
              value={formData.adresse}
              onChangeText={(text) => handleChange('adresse', text)}
              placeholder={tr('Ex: Rue 12, Quartier', 'E.g. Street 12, Neighbourhood')}
              leftIcon="location-outline"
              error={errors.adresse}
            />
          </FormField>
          <FormRow>
            <FormField label={tr('Ville', 'City')} required error={errors.ville} style={{ flex: 2 }}>
              <FormInput
                {...clavier.champ('ville')}
                value={formData.ville}
                onChangeText={(text) => handleChange('ville', text)}
                placeholder={tr('Ex: Conakry', 'E.g. Conakry')}
                error={errors.ville}
              />
            </FormField>
            <FormField label={tr('Quartier', 'Neighbourhood')} style={{ flex: 1.6 }}>
              <FormInput
                {...clavier.champ('quartier')}
                value={formData.quartier}
                onChangeText={(text) => handleChange('quartier', text)}
                placeholder={tr('Ex: Sonfonia', 'E.g. Sonfonia')}
              />
            </FormField>
          </FormRow>
        </FormSection>

        <FormSection
          title={tr('Équipements', 'Amenities')}
          description={tr('Touchez un équipement pour le sélectionner.', 'Tap an amenity to select it.')}
        >
          <FormChips
            options={optionsEquipements}
            values={EQUIPEMENTS.filter((e) => formData[e.key as keyof typeof formData]).map((e) => e.key)}
            onToggle={toggleCheckbox}
          />
        </FormSection>

        <FormSection title="Images *" description={tr('40 images au maximum, 5 Mo par image.', 'Up to 40 images, 5 MB per image.')}>
          {errors.images ? <Text style={styles.errorText}>{errors.images}</Text> : null}

          {/* Images existantes */}
          {existingImages.length > 0 && (
            <View style={styles.imageSection}>
              <Text style={styles.sectionSubtitle}>
                {tr(`Images existantes (${existingImages.length})`, `Existing images (${existingImages.length})`)}
              </Text>
              <View style={styles.imageGrid}>
                {existingImages.map((img) => {
                  const isMarked = formData.delete_images.includes(img.id_image);
                  return (
                    <View key={img.id_image} style={styles.imageItem}>
                      <Image source={{ uri: getImageUrl(img) }} style={styles.imageThumb} />
                      {isMarked && (
                        <View style={styles.imageOverlay}>
                          <Text style={styles.imageOverlayText}>{tr('Supprimée', 'Deleted')}</Text>
                        </View>
                      )}
                      <Pressable
                        style={[styles.imageAction, isMarked ? styles.imageActionUndo : styles.imageActionDelete]}
                        onPress={() =>
                          isMarked
                            ? unmarkImageForDeletion(img.id_image)
                            : markImageForDeletion(img.id_image)
                        }
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isMarked ? tr('Conserver la photo', 'Keep photo') : tr('Supprimer la photo', 'Delete photo')
                        }
                      >
                        <Ionicons
                          name={isMarked ? 'arrow-undo-outline' : 'trash-outline'}
                          size={15}
                          color="#fff"
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* Nouvelles images */}
          {formData.new_images.length > 0 && (
            <View style={styles.imageSection}>
              <Text style={styles.sectionSubtitle}>
                {tr(`Nouvelles images (${formData.new_images.length})`, `New images (${formData.new_images.length})`)}
              </Text>
              <View style={styles.imageGrid}>
                {formData.new_images.map((asset, index) => (
                  <View key={`${asset.uri}-${index}`} style={styles.imageItem}>
                    <Image source={{ uri: asset.uri }} style={styles.imageThumb} />
                    <Pressable
                      style={[styles.imageAction, styles.imageActionDelete]}
                      onPress={() => removeNewImage(index)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={tr('Retirer la photo', 'Remove photo')}
                    >
                      <Ionicons name="close-outline" size={15} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          )}

          <FormButton
            title={tr('Ajouter des images', 'Add images')}
            variant="secondary"
            icon="cloud-upload-outline"
            onPress={pickImages}
            style={styles.ajoutBtn}
          />
        </FormSection>

        <FormSection title={tr('Vidéo de présentation (facultatif)', 'Presentation video (optional)')}>
          {videoPresente ? (
            <View style={styles.videoPreview}>
              <Ionicons name="videocam" size={26} color={FORM_COLORS.muted} />
              <Text style={styles.videoText} numberOfLines={1}>
                {formData.video
                  ? tr(
                    `Nouvelle vidéo: ${formData.video.fileName || 'video'}`,
                    `New video: ${formData.video.fileName || 'video'}`
                  )
                  : tr('Vidéo existante', 'Existing video')}
              </Text>
              <Pressable
                onPress={removeVideo}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={tr('Supprimer la vidéo', 'Delete video')}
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

        <FormSection title={tr('Paramètres additionnels', 'Additional settings')} divider={false}>
          <FormField label={tr('Statut', 'Status')}>
            <FormSelect
              value={formData.statut}
              options={statutOptions}
              onChange={(value) => handleChange('statut', value)}
              title={tr('Statut', 'Status')}
            />
          </FormField>

          <FormSwitch
            label={tr('Mettre en vedette', 'Feature this listing')}
            value={formData.featured}
            onValueChange={() => toggleCheckbox('featured')}
          />

          <FormField label={tr("Date d'expiration", 'Expiry date')} hint={tr('Facultatif', 'Optional')}>
            <FormDateInput
              value={formData.expire_le || null}
              onChange={(iso) => handleChange('expire_le', iso || '')}
              placeholder={tr('JJ/MM/AAAA', 'DD/MM/YYYY')}
            />
          </FormField>
        </FormSection>

        {clavier.espaceClavier}
      </FormScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  loadingText: { marginTop: 12, color: FORM_COLORS.muted },
  unauthorizedText: { marginTop: 16, fontSize: 16, color: FORM_COLORS.danger, textAlign: 'center' },
  errorText: { color: FORM_COLORS.danger, fontSize: 12, marginBottom: 8 },
  imageSection: { marginBottom: 12 },
  sectionSubtitle: { fontSize: 13, fontWeight: '600', color: FORM_COLORS.label, marginBottom: 8 },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  imageItem: {
    width: 80,
    height: 80,
    borderRadius: FORM_RADIUS.input,
    overflow: 'hidden',
    backgroundColor: FORM_COLORS.chip,
  },
  imageThumb: { width: '100%', height: '100%' },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageOverlayText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  imageAction: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageActionDelete: { backgroundColor: FORM_COLORS.danger },
  imageActionUndo: { backgroundColor: FORM_COLORS.success },
  ajoutBtn: { marginTop: 4 },
  videoPreview: {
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
  videoText: { flex: 1, fontSize: 14, color: FORM_COLORS.text },
});
