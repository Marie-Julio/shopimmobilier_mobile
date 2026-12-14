import {
  FORM_COLORS,
  FormAlert,
  FormButton,
  FormField,
  FormFooter,
  FormInput,
  FormScreen,
  FormSection,
  FormSegmented,
} from '@/components/form';
import LangueSelecteur from '@/components/LangueSelecteur';
import useDjamabizzGuard, { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import useAuth from '@/hooks/useAuth';
import { useLangue } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { deleteResource, getResource, patchResource, postFile, postResource, putResource } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const apiUrl = process.env.EXPO_PUBLIC_STORAGE_URL || process.env.EXPO_PUBLIC_API_URI_BASE;

type Onglet = 'perso' | 'pro' | 'securite';

const MOT_DE_PASSE_VIDE = { current_password: '', new_password: '', confirm_password: '' };

export default function DjamabizzProfile() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const router = useRouter();
  const onglets = useEspaceOngletsDjamabizz();
  const { tr } = useLangue();

  const { logout } = useAuth();

  // États
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [utilisateurInfo, setUtilisateurInfo] = useState<any>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  // Formulaire affiché : informations personnelles, professionnelles ou sécurité.
  const [onglet, setOnglet] = useState<Onglet>('perso');

  // Profil agent rattaché au compte djamabizz : un djamabizz est un agent
  // comme un autre, il gère donc aussi titre, bio, spécialité, coordonnées
  // professionnelles et réseaux sociaux affichés publiquement.
  const [agentInfo, setAgentInfo] = useState<any>(null);
  const [agentForm, setAgentForm] = useState({
    titre: '',
    biographie: '',
    specialite: '',
    annees_experience: '',
    telephone_bureau: '',
    whatsapp: '',
    facebook: '',
    linkedin: '',
    twitter: '',
    instagram: '',
  });

  // État du formulaire profil
  const [profileForm, setProfileForm] = useState({
    nom: '',
    prenom: '',
    email: '',
    telephone: '',
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});

  // Confirmation de suppression du compte
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // État du formulaire mot de passe
  const [passwordForm, setPasswordForm] = useState(MOT_DE_PASSE_VIDE);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  // Confort de saisie : « Entrée » enchaîne les champs du formulaire affiché.
  const clavier = useFormulaireClavier([
    'profile_prenom', 'profile_nom', 'profile_email', 'profile_telephone',
    'agent_titre', 'agent_specialite', 'agent_annees_experience', 'agent_biographie',
    'agent_telephone_bureau', 'agent_whatsapp', 'agent_facebook', 'agent_linkedin',
    'agent_twitter', 'agent_instagram',
    'current_password', 'new_password', 'confirm_password',
  ]);

  // Récupération du token et decode
  const getTokenAndDecode = async () => {
    const token = await AsyncStorage.getItem('token');
    if (!token) {
      router.replace('/djamabizz?view=login');
      return null;
    }
    try {
      return jwtDecode(token) as any;
    } catch {
      router.replace('/djamabizz?view=login');
      return null;
    }
  };

  // Charger les données utilisateur + le profil agent rattaché
  const fetchUserData = async () => {
    try {
      setLoading(true);
      const decoded = await getTokenAndDecode();
      if (!decoded) return;

      const response = await getResource(`/me?id=${decoded.id_utilisateur}`);
      if (response.data) {
        setUtilisateurInfo(response.data);
        setProfileForm({
          nom: response.data.nom || '',
          prenom: response.data.prenom || '',
          email: response.data.email || '',
          telephone: response.data.telephone || '',
        });
        if (response.data.photo_profil) {
          const url = `${apiUrl}/storage/${response.data.photo_profil}`;
          setImagePreview(url);
        }
      }

      const agentResponse = await getResource(`/agents-utilisateur/${decoded.id_utilisateur}`);
      if (agentResponse.data) {
        setAgentInfo(agentResponse.data);
        setAgentForm({
          titre: agentResponse.data.titre || '',
          biographie: agentResponse.data.biographie || '',
          specialite: agentResponse.data.specialite || '',
          annees_experience: agentResponse.data.annees_experience
            ? String(agentResponse.data.annees_experience)
            : '',
          telephone_bureau: agentResponse.data.telephone_bureau || '',
          whatsapp: agentResponse.data.whatsapp || '',
          facebook: agentResponse.data.facebook || '',
          linkedin: agentResponse.data.linkedin || '',
          twitter: agentResponse.data.twitter || '',
          instagram: agentResponse.data.instagram || '',
        });
      }
    } catch (error) {
      showAlert(tr('Erreur', 'Error'), tr('Impossible de charger les données du profil', 'Unable to load the profile data'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  // --- Gestion de l'image ---
  const handleImagePick = async () => {
    // Demander la permission
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert(
        tr('Permission refusée', 'Permission denied'),
        tr('Vous devez autoriser l\'accès à la galerie.', 'You must allow access to your photo library.')
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      // Prévisualisation locale
      setImagePreview(asset.uri);

      // Upload automatique
      try {
        setImageLoading(true);
        const decoded = await getTokenAndDecode();
        if (!decoded) return;

        const formData = new FormData();
        formData.append('photo_profil', {
          uri: asset.uri,
          name: asset.fileName || 'profile.jpg',
          type: asset.mimeType || 'image/jpeg',
        } as any);
        formData.append('_method', 'PATCH');

        const response = await postFile(`/profil-user/${decoded.id_utilisateur}`, formData);
        if (response.status === 201) {
          showAlert(tr('Succès', 'Success'), tr('Photo de profil mise à jour', 'Profile photo updated'));
          fetchUserData(); // rafraîchir pour obtenir l'URL serveur
        } else {
          // Restaurer l'ancienne image
          if (utilisateurInfo?.photo_profil) {
            setImagePreview(`${apiUrl}/storage/${utilisateurInfo.photo_profil}`);
          } else {
            setImagePreview(null);
          }
          showAlert(tr('Erreur', 'Error'), tr('Échec de la mise à jour de la photo', 'Failed to update the photo'));
        }
      } catch (error) {
        // Restaurer
        if (utilisateurInfo?.photo_profil) {
          setImagePreview(`${apiUrl}/storage/${utilisateurInfo.photo_profil}`);
        } else {
          setImagePreview(null);
        }
        showAlert(tr('Erreur', 'Error'), tr('Erreur lors de l\'upload', 'Error while uploading the photo'));
        console.error(error);
      } finally {
        setImageLoading(false);
      }
    }
  };

  // --- Mise à jour du profil ---
  const validateProfile = () => {
    const errors: Record<string, string> = {};
    if (!profileForm.nom.trim()) errors.nom = tr('Le nom est requis', 'Last name is required');
    if (!profileForm.prenom.trim()) errors.prenom = tr('Le prénom est requis', 'First name is required');
    if (!profileForm.email.trim()) errors.email = tr('L\'email est requis', 'Email is required');
    else if (!/\S+@\S+\.\S+/.test(profileForm.email)) errors.email = tr('Email invalide', 'Invalid email');
    if (!profileForm.telephone.trim()) errors.telephone = tr('Le téléphone est requis', 'Phone number is required');
    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProfileSubmit = async () => {
    if (!validateProfile()) return;
    try {
      setSaving(true);
      const decoded = await getTokenAndDecode();
      if (!decoded) return;

      // La route est déclarée en PATCH côté serveur (@OA\Patch) et le site web
      // l'appelle en PATCH. L'appeler en PUT renvoyait « 405 Method Not
      // Allowed » : c'est pour cela que « modifier un utilisateur » échouait.
      const reponse = await patchResource(
        `/modifier_utilisateur/${decoded.id_utilisateur}`,
        profileForm
      );
      if (reponse.status >= 400) {
        const details = reponse.data?.errors
          ? Object.values(reponse.data.errors as Record<string, string[]>).flat().join('\n')
          : reponse.data?.message;
        showAlert(
          tr('Erreur', 'Error'),
          details || tr(`Échec de la mise à jour (code ${reponse.status}).`, `Update failed (code ${reponse.status}).`)
        );
        return;
      }
      showAlert(tr('Succès', 'Success'), tr('Informations mises à jour', 'Information updated'));
      fetchUserData();
    } catch (error: any) {
      // On remonte le message exact du serveur plutôt qu'un texte générique.
      showAlert(
        tr('Erreur', 'Error'),
        error?.response?.data?.message
          || (error?.response?.status
            ? tr(`Échec de la mise à jour (code ${error.response.status}).`, `Update failed (code ${error.response.status}).`)
            : tr('Échec de la mise à jour', 'Update failed'))
      );
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  // --- Mise à jour du profil agent (titre, bio, coordonnées pro, réseaux) ---
  const handleAgentSubmit = async () => {
    if (!agentInfo?.id_agent) return;
    try {
      setSaving(true);
      const payload = {
        ...agentForm,
        annees_experience: agentForm.annees_experience
          ? Number(agentForm.annees_experience)
          : null,
      };
      const reponse = await putResource(`/agents/${agentInfo.id_agent}`, payload);
      if (reponse.status >= 400) {
        const details = reponse.data?.errors
          ? Object.values(reponse.data.errors as Record<string, string[]>).flat().join('\n')
          : reponse.data?.message;
        showAlert(
          tr('Erreur', 'Error'),
          details || tr(`Échec de la mise à jour (code ${reponse.status}).`, `Update failed (code ${reponse.status}).`)
        );
        return;
      }
      showAlert(tr('Succès', 'Success'), tr('Informations professionnelles mises à jour', 'Professional information updated'));
      fetchUserData();
    } catch (error: any) {
      showAlert(
        tr('Erreur', 'Error'),
        error?.response?.data?.message
          || (error?.response?.status
            ? tr(`Échec de la mise à jour (code ${error.response.status}).`, `Update failed (code ${error.response.status}).`)
            : tr('Échec de la mise à jour', 'Update failed'))
      );
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  // --- Changement de mot de passe ---
  const validatePassword = () => {
    const errors: Record<string, string> = {};
    if (!passwordForm.current_password.trim()) {
      errors.current_password = tr('Le mot de passe actuel est requis', 'Current password is required');
    }
    if (!passwordForm.new_password.trim()) {
      errors.new_password = tr('Le nouveau mot de passe est requis', 'New password is required');
    } else if (passwordForm.new_password.length < 8) {
      errors.new_password = tr('Minimum 8 caractères', 'At least 8 characters');
    } else if (!/[A-Z]/.test(passwordForm.new_password)) {
      errors.new_password = tr('Doit contenir une majuscule', 'Must contain an uppercase letter');
    } else if (!/[a-z]/.test(passwordForm.new_password)) {
      errors.new_password = tr('Doit contenir une minuscule', 'Must contain a lowercase letter');
    } else if (!/[0-9]/.test(passwordForm.new_password)) {
      errors.new_password = tr('Doit contenir un chiffre', 'Must contain a number');
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      errors.confirm_password = tr('Les mots de passe ne correspondent pas', 'Passwords do not match');
    }
    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const viderMotDePasse = () => {
    setPasswordForm(MOT_DE_PASSE_VIDE);
    setPasswordErrors({});
  };

  const handlePasswordSubmit = async () => {
    if (!validatePassword()) return;
    try {
      setSaving(true);
      const decoded = await getTokenAndDecode();
      if (!decoded) return;

      // Auparavant : POST /reset-password (route du mot de passe OUBLIÉ, qui
      // exige un `code` reçu par email) sans code ni mot de passe actuel
      // => 422 systématique. On passe par la route authentifiée dédiée.
      const payload = {
        current_password: passwordForm.current_password,
        password: passwordForm.new_password,
        password_confirmation: passwordForm.confirm_password,
      };
      const response = await postResource('/change-password', payload);
      if (response.status === 422 && response.data?.errors) {
        const errs: Record<string, string> = {};
        const e = response.data.errors as Record<string, string[]>;
        if (e.current_password) errs.current_password = e.current_password[0];
        if (e.password) errs.new_password = e.password[0];
        setPasswordErrors(errs);
        return;
      }
      // Session expiree : le serveur renvoie « Unauthenticated. » (anglais,
      // incomprehensible pour l'utilisateur). On explique et on renvoie a la connexion.
      if (response.status === 401) {
        viderMotDePasse();
        showAlert(
          tr('Session expirée', 'Session expired'),
          tr('Votre session a expiré. Reconnectez-vous puis recommencez.', 'Your session has expired. Sign in again and try again.'),
          [{ text: 'OK', onPress: handleLogout }]
        );
        return;
      }
      if (response.status === 200 && (response.data?.status === true || response.data?.error === 0)) {
        showAlert(
          tr('Succès', 'Success'),
          tr('Mot de passe changé avec succès. Vous allez être déconnecté.', 'Password changed successfully. You will now be signed out.'),
          [{ text: 'OK', onPress: handleLogout }]
        );
        viderMotDePasse();
      } else {
        showAlert(tr('Erreur', 'Error'), response.data?.message || tr('Échec du changement de mot de passe', 'Failed to change the password'));
      }
    } catch (error) {
      showAlert(tr('Erreur', 'Error'), tr('Erreur lors du changement de mot de passe', 'Error while changing the password'));
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  // --- Suppression de compte ---
  const handleDeleteAccount = async () => {
    try {
      setSaving(true);
      const decoded = await getTokenAndDecode();
      if (!decoded) return;

      await deleteResource(`/utilisateursdelete/${decoded.id_utilisateur}`);
      showAlert(
        tr('Compte supprimé', 'Account deleted'),
        tr('Votre compte a été supprimé avec succès.', 'Your account has been deleted successfully.')
      );
      handleLogout();
    } catch (error) {
      showAlert(tr('Erreur', 'Error'), tr('Impossible de supprimer le compte', 'Unable to delete the account'));
      console.error(error);
    } finally {
      setSaving(false);
      setShowDeleteModal(false);
    }
  };

  // --- Déconnexion ---
  const handleLogout = async () => {
    await logout();
  };

  const changerOnglet = (suivant: Onglet) => {
    if (suivant === onglet) return;
    Keyboard.dismiss();
    // Comme l'ancienne fenêtre « Annuler » : on ne garde pas de mot de passe saisi.
    if (onglet === 'securite') viderMotDePasse();
    setOnglet(suivant);
  };

  const ongletAffiche: Onglet = onglet === 'pro' && !agentInfo ? 'perso' : onglet;
  const optionsOnglets: { label: string; value: Onglet }[] = [
    { label: tr('Personnel', 'Personal'), value: 'perso' },
    ...(agentInfo ? [{ label: tr('Professionnel', 'Professional'), value: 'pro' as Onglet }] : []),
    { label: tr('Sécurité', 'Security'), value: 'securite' },
  ];

  const footer = (
    <>
      <FormFooter>
        {ongletAffiche === 'securite' ? (
          <FormButton
            title={tr('Changer le mot de passe', 'Change password')}
            icon="lock-closed-outline"
            onPress={handlePasswordSubmit}
            loading={saving}
            style={styles.flex}
          />
        ) : (
          <FormButton
            title={tr('Enregistrer', 'Save')}
            icon="save-outline"
            onPress={ongletAffiche === 'pro' ? handleAgentSubmit : handleProfileSubmit}
            loading={saving}
            style={styles.flex}
          />
        )}
      </FormFooter>
      <View style={{ height: onglets.espaceBas }} />
    </>
  );

  return (
    <View style={styles.flex} onLayout={onglets.onLayout}>
      <FormScreen
        title={tr('Mon profil', 'My profile')}
        variant="espace"
        leftIcon="back"
        fallbackHref={'/djamabizz/dashboard' as Href}
        rightIcon="log-out-outline"
        onRightPress={handleLogout}
        rightAccessibilityLabel={tr('Déconnexion', 'Sign out')}
        scrollViewProps={clavier.propsScrollView}
        footer={loading ? undefined : footer}
      >
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={FORM_COLORS.primary} />
            <Text style={styles.loadingText}>{tr('Chargement du profil...', 'Loading profile...')}</Text>
          </View>
        ) : (
          <>
            {/* Bloc photo de profil */}
            <View style={styles.profileImageContainer}>
              <View style={styles.imageWrapper}>
                <Image
                  source={
                    imagePreview
                      ? { uri: imagePreview }
                      : require('../../../assets/images/shopuser.png')
                  }
                  style={styles.profileImage}
                />
                <TouchableOpacity
                  style={styles.cameraBtn}
                  onPress={handleImagePick}
                  disabled={imageLoading}
                  accessibilityRole="button"
                  accessibilityLabel={tr('Changer la photo de profil', 'Change profile photo')}
                >
                  {imageLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="camera" size={18} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.userName}>
                {utilisateurInfo?.prenom} {utilisateurInfo?.nom}
              </Text>
              <Text style={styles.userEmail}>{utilisateurInfo?.email}</Text>
            </View>

            {/* Langue de l'application (FR | EN) : libellé volontairement bilingue, repérable dans les deux langues. */}
            <View style={styles.langueLigne}>
              <View style={styles.langueIcone}>
                <Ionicons name="language-outline" size={18} color={FORM_COLORS.primary} />
              </View>
              <Text style={styles.langueTexte} numberOfLines={1}>Langue / Language</Text>
              <LangueSelecteur variante="sombre" />
            </View>

            <View style={styles.onglets}>
              <FormSegmented options={optionsOnglets} value={ongletAffiche} onChange={changerOnglet} />
            </View>

            {ongletAffiche === 'perso' && (
              <FormSection title={tr('Informations personnelles', 'Personal information')} divider={false}>
                <FormField label={tr('Prénom', 'First name')} error={profileErrors.prenom}>
                  <FormInput
                    {...clavier.champ('profile_prenom')}
                    value={profileForm.prenom}
                    onChangeText={(text) => setProfileForm({ ...profileForm, prenom: text })}
                    placeholder={tr('Prénom', 'First name')}
                    error={profileErrors.prenom}
                  />
                </FormField>
                <FormField label={tr('Nom', 'Last name')} error={profileErrors.nom}>
                  <FormInput
                    {...clavier.champ('profile_nom')}
                    value={profileForm.nom}
                    onChangeText={(text) => setProfileForm({ ...profileForm, nom: text })}
                    placeholder={tr('Nom', 'Last name')}
                    error={profileErrors.nom}
                  />
                </FormField>
                <FormField label="Email" error={profileErrors.email}>
                  <FormInput
                    {...clavier.champ('profile_email')}
                    value={profileForm.email}
                    onChangeText={(text) => setProfileForm({ ...profileForm, email: text })}
                    placeholder="Email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    leftIcon="mail-outline"
                    error={profileErrors.email}
                  />
                </FormField>
                <FormField label={tr('Téléphone', 'Phone')} error={profileErrors.telephone}>
                  <FormInput
                    {...clavier.champ('profile_telephone')}
                    value={profileForm.telephone}
                    onChangeText={(text) => setProfileForm({ ...profileForm, telephone: text })}
                    placeholder={tr('Téléphone', 'Phone')}
                    keyboardType="phone-pad"
                    leftIcon="call-outline"
                    error={profileErrors.telephone}
                  />
                </FormField>
              </FormSection>
            )}

            {/* Informations professionnelles (profil agent) */}
            {ongletAffiche === 'pro' && agentInfo && (
              <>
                <FormSection title={tr('Informations professionnelles', 'Professional information')}>
                  <FormField label={tr('Titre professionnel', 'Professional title')}>
                    <FormInput
                      {...clavier.champ('agent_titre')}
                      value={agentForm.titre}
                      onChangeText={(text) => setAgentForm({ ...agentForm, titre: text })}
                      placeholder={tr('Ex: Agent immobilier', 'E.g. Real estate agent')}
                    />
                  </FormField>
                  <FormField label={tr('Spécialité', 'Specialty')}>
                    <FormInput
                      {...clavier.champ('agent_specialite')}
                      value={agentForm.specialite}
                      onChangeText={(text) => setAgentForm({ ...agentForm, specialite: text })}
                      placeholder={tr('Ex: Appartements, Maisons, Terrains', 'E.g. Apartments, Houses, Land')}
                    />
                  </FormField>
                  <FormField label={tr("Années d'expérience", 'Years of experience')}>
                    <FormInput
                      {...clavier.champ('agent_annees_experience')}
                      value={agentForm.annees_experience}
                      onChangeText={(text) => setAgentForm({ ...agentForm, annees_experience: text.replace(/[^0-9]/g, '') })}
                      placeholder="0"
                      keyboardType="number-pad"
                    />
                  </FormField>
                  <FormField label={tr('Biographie', 'Biography')}>
                    <FormInput
                      {...clavier.champ('agent_biographie', { multiligne: true })}
                      value={agentForm.biographie}
                      onChangeText={(text) => setAgentForm({ ...agentForm, biographie: text })}
                      placeholder={tr('Présentez-vous professionnellement...', 'Introduce yourself professionally...')}
                      numberOfLines={4}
                    />
                  </FormField>
                </FormSection>

                <FormSection title={tr('Coordonnées professionnelles', 'Professional contact details')}>
                  <FormField label={tr('Téléphone bureau', 'Office phone')}>
                    <FormInput
                      {...clavier.champ('agent_telephone_bureau')}
                      value={agentForm.telephone_bureau}
                      onChangeText={(text) => setAgentForm({ ...agentForm, telephone_bureau: text })}
                      placeholder="+241 XX XX XX XX"
                      keyboardType="phone-pad"
                      leftIcon="call-outline"
                    />
                  </FormField>
                  <FormField label="WhatsApp">
                    <FormInput
                      {...clavier.champ('agent_whatsapp')}
                      value={agentForm.whatsapp}
                      onChangeText={(text) => setAgentForm({ ...agentForm, whatsapp: text })}
                      placeholder="+241 XX XX XX XX"
                      keyboardType="phone-pad"
                      leftIcon="logo-whatsapp"
                    />
                  </FormField>
                </FormSection>

                <FormSection title={tr('Réseaux sociaux', 'Social media')} divider={false}>
                  <FormField label="Facebook">
                    <FormInput
                      {...clavier.champ('agent_facebook')}
                      value={agentForm.facebook}
                      onChangeText={(text) => setAgentForm({ ...agentForm, facebook: text })}
                      placeholder={tr('URL Facebook', 'Facebook URL')}
                      autoCapitalize="none"
                      leftIcon="logo-facebook"
                    />
                  </FormField>
                  <FormField label="LinkedIn">
                    <FormInput
                      {...clavier.champ('agent_linkedin')}
                      value={agentForm.linkedin}
                      onChangeText={(text) => setAgentForm({ ...agentForm, linkedin: text })}
                      placeholder={tr('URL LinkedIn', 'LinkedIn URL')}
                      autoCapitalize="none"
                      leftIcon="logo-linkedin"
                    />
                  </FormField>
                  <FormField label="Twitter">
                    <FormInput
                      {...clavier.champ('agent_twitter')}
                      value={agentForm.twitter}
                      onChangeText={(text) => setAgentForm({ ...agentForm, twitter: text })}
                      placeholder={tr('URL Twitter', 'Twitter URL')}
                      autoCapitalize="none"
                      leftIcon="logo-twitter"
                    />
                  </FormField>
                  <FormField label="Instagram">
                    <FormInput
                      {...clavier.champ('agent_instagram')}
                      value={agentForm.instagram}
                      onChangeText={(text) => setAgentForm({ ...agentForm, instagram: text })}
                      placeholder={tr('URL Instagram', 'Instagram URL')}
                      autoCapitalize="none"
                      leftIcon="logo-instagram"
                    />
                  </FormField>
                </FormSection>
              </>
            )}

            {/* Sécurité : mot de passe, déconnexion, suppression du compte */}
            {ongletAffiche === 'securite' && (
              <>
                <FormSection
                  title={tr('Changer le mot de passe', 'Change password')}
                  description={tr(
                    '8 caractères minimum, dont une majuscule, une minuscule et un chiffre. Vous serez ensuite déconnecté.',
                    'At least 8 characters, including an uppercase letter, a lowercase letter and a number. You will then be signed out.'
                  )}
                >
                  <FormField label={tr('Mot de passe actuel', 'Current password')} error={passwordErrors.current_password}>
                    <FormInput
                      {...clavier.champ('current_password')}
                      secureTextEntry
                      value={passwordForm.current_password}
                      onChangeText={(text) => setPasswordForm({ ...passwordForm, current_password: text })}
                      placeholder={tr('Entrez votre mot de passe actuel', 'Enter your current password')}
                      leftIcon="lock-closed-outline"
                      error={passwordErrors.current_password}
                    />
                  </FormField>
                  <FormField label={tr('Nouveau mot de passe', 'New password')} error={passwordErrors.new_password}>
                    <FormInput
                      {...clavier.champ('new_password')}
                      secureTextEntry
                      value={passwordForm.new_password}
                      onChangeText={(text) => setPasswordForm({ ...passwordForm, new_password: text })}
                      placeholder={tr('Nouveau mot de passe', 'New password')}
                      leftIcon="lock-closed-outline"
                      error={passwordErrors.new_password}
                    />
                  </FormField>
                  <FormField label={tr('Confirmer le mot de passe', 'Confirm password')} error={passwordErrors.confirm_password}>
                    <FormInput
                      {...clavier.champ('confirm_password')}
                      secureTextEntry
                      value={passwordForm.confirm_password}
                      onChangeText={(text) => setPasswordForm({ ...passwordForm, confirm_password: text })}
                      placeholder={tr('Confirmez le nouveau mot de passe', 'Confirm the new password')}
                      leftIcon="lock-closed-outline"
                      error={passwordErrors.confirm_password}
                    />
                  </FormField>
                </FormSection>

                <FormSection title={tr('Compte', 'Account')} divider={false}>
                  <FormButton
                    title={tr('Déconnexion', 'Sign out')}
                    variant="secondary"
                    icon="log-out-outline"
                    onPress={handleLogout}
                  />
                  <FormButton
                    title={tr('Supprimer le compte', 'Delete account')}
                    variant="danger"
                    icon="trash-outline"
                    onPress={() => setShowDeleteModal(true)}
                    style={styles.boutonSuppression}
                  />
                </FormSection>
              </>
            )}

            {clavier.espaceClavier}
          </>
        )}
      </FormScreen>

      {/* Confirmation de suppression du compte */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: FORM_COLORS.danger }]}>{tr('Supprimer le compte', 'Delete account')}</Text>
              <TouchableOpacity
                onPress={() => setShowDeleteModal(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={tr('Fermer', 'Close')}
              >
                <Ionicons name="close" size={24} color={FORM_COLORS.text} />
              </TouchableOpacity>
            </View>
            <FormAlert
              type="danger"
              title={tr('Attention ! Action irréversible', 'Warning! This action cannot be undone')}
              message={tr('Toutes vos données seront définitivement supprimées :', 'All your data will be permanently deleted:')}
            />
            <View style={styles.deleteList}>
              <Text style={styles.deleteItem}>{tr('• Vos informations personnelles', '• Your personal information')}</Text>
              <Text style={styles.deleteItem}>{tr("• Votre historique d'activité", '• Your activity history')}</Text>
              <Text style={styles.deleteItem}>{tr('• Vos préférences et paramètres', '• Your preferences and settings')}</Text>
            </View>
            <Text style={styles.deleteConfirmText}>
              {tr(
                'Êtes-vous sûr de vouloir supprimer votre compte ? Cette action ne peut pas être annulée.',
                'Are you sure you want to delete your account? This action cannot be undone.'
              )}
            </Text>
            <FormFooter>
              <FormButton
                title={tr('Annuler', 'Cancel')}
                variant="secondary"
                onPress={() => setShowDeleteModal(false)}
                disabled={saving}
                style={styles.flex}
              />
              <FormButton
                title={tr('Supprimer', 'Delete')}
                variant="danger"
                icon="trash-outline"
                onPress={handleDeleteAccount}
                loading={saving}
                style={styles.flex}
              />
            </FormFooter>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// --- Styles ---
const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { paddingVertical: 80, alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#64748b' },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  imageWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#e2e8f0',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#065483',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  userEmail: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 2,
  },
  onglets: { marginBottom: 22 },
  langueLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  langueIcone: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#e6f0fa',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langueTexte: { flex: 1, fontSize: 14.5, fontWeight: '600', color: FORM_COLORS.text },
  boutonSuppression: { marginTop: 10 },
  // Fenêtre de confirmation de suppression
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: FORM_COLORS.text,
  },
  deleteList: {
    marginLeft: 6,
    marginBottom: 10,
  },
  deleteItem: {
    fontSize: 14,
    color: FORM_COLORS.label,
    marginBottom: 4,
  },
  deleteConfirmText: {
    fontSize: 13.5,
    color: FORM_COLORS.muted,
    marginBottom: 18,
    lineHeight: 19,
  },
});
