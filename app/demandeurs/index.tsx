import {
  FORM_COLORS,
  FORM_RADIUS,
  FormButton,
  FormChips,
  FormField,
  FormFooter,
  FormInput,
  FormNavigation,
  FormScreen,
  FormSection,
  FormSegmented,
  FormStepper,
  FormSwitch,
  type OptionChoix,
} from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { postResource } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Keyboard, StyleSheet, Text, View } from 'react-native';

type IconName = keyof typeof Ionicons.glyphMap;

interface FormDataType {
  nom_prenom: string;
  email: string;
  contact: string;
  lieux_recherches: string;
  provenance: string;
  ethnie: string;
  statut_familial: string;
  type_logement: string;
  type_logement_autre: string;
  nombre_chambres: string;
  besoin_parking: boolean;
  enfants: boolean;
  nombre_enfants: string;
  preference_proprietaire: string;
  budget_max: string;
  devise_budget: string;
  duree_location: string;
  autres_criteres: string;
  id_propriete: number | null;
}

type Step = 1 | 2 | 3 | 4;
type Tr = (fr: string, en: string) => string;

const etapes = (tr: Tr) => [
  tr('Identité', 'Identity'),
  tr('Recherche', 'Search'),
  tr('Préférences', 'Preferences'),
  tr('Budget', 'Budget'),
];

const FORMULAIRE_VIDE: FormDataType = {
  nom_prenom: '',
  email: '',
  contact: '',
  lieux_recherches: '',
  provenance: '',
  ethnie: '',
  statut_familial: 'celibataire',
  type_logement: 'appartement',
  type_logement_autre: '',
  nombre_chambres: '',
  besoin_parking: false,
  enfants: false,
  nombre_enfants: '',
  preference_proprietaire: 'indifferent',
  budget_max: '',
  devise_budget: 'GNF',
  duree_location: 'long_terme',
  autres_criteres: '',
  id_propriete: null,
};

const statutsFamiliaux = (tr: Tr): OptionChoix<string>[] => [
  { value: 'celibataire', label: tr('Célibataire', 'Single') },
  { value: 'en_couple', label: tr('En couple', 'In a relationship') },
  { value: 'marie', label: tr('Marié(e)', 'Married') },
  { value: 'marie_en_devenir', label: tr('Bientôt marié(e)', 'Engaged') },
];

const typesLogement = (tr: Tr): OptionChoix<string>[] => [
  { value: 'appartement', label: tr('Appartement', 'Apartment'), icon: 'business-outline' },
  { value: 'studio', label: tr('Studio', 'Studio'), icon: 'bed-outline' },
  { value: 'maison', label: tr('Maison', 'House'), icon: 'home-outline' },
  { value: 'autre', label: tr('Autre', 'Other'), icon: 'add-circle-outline' },
];

const NOMBRES_CHAMBRES: OptionChoix<string>[] = ['1', '2', '3', '4', '5+'].map((n) => ({ value: n, label: n }));

const dureesLocation = (tr: Tr): OptionChoix<string>[] => [
  { value: 'court_terme', label: tr('Court terme', 'Short term') },
  { value: 'moyen_terme', label: tr('Moyen terme', 'Medium term') },
  { value: 'long_terme', label: tr('Long terme', 'Long term') },
];

const preferencesProprietaire = (tr: Tr): OptionChoix<string>[] => [
  { value: 'oui', label: tr('Avec propriétaire', 'Owner on site') },
  { value: 'non', label: tr('Sans propriétaire', 'No owner on site') },
  { value: 'indifferent', label: tr('Indifférent', 'No preference') },
];

const DEVISES: OptionChoix<string>[] = ['GNF', 'USD', 'EUR'].map((d) => ({ value: d, label: d }));

/** En-tête d'étape : pictogramme, titre et sous-titre. */
function Intro({ icon, titre, sousTitre }: { icon: IconName; titre: string; sousTitre: string }) {
  return (
    <View style={styles.intro}>
      <View style={styles.introIcon}>
        <Ionicons name={icon} size={24} color={FORM_COLORS.info} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.introTitre}>{titre}</Text>
        <Text style={styles.introSousTitre}>{sousTitre}</Text>
      </View>
    </View>
  );
}

export default function DemandeursScreen() {
  const { tr } = useLangue();
  const ETAPES = etapes(tr);
  const STATUTS_FAMILIAUX = statutsFamiliaux(tr);
  const TYPES_LOGEMENT = typesLogement(tr);
  const DUREES_LOCATION = dureesLocation(tr);
  const PREFERENCES_PROPRIETAIRE = preferencesProprietaire(tr);
  const [loading, setLoading] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [formData, setFormData] = useState<FormDataType>(FORMULAIRE_VIDE);

  // Confort de saisie : remontée au-dessus du clavier et « Entrée » pour
  // passer au champ suivant. Le formulaire étant découpé en étapes, le
  // clavier se referme quand le champ suivant n'est pas encore affiché.
  const clavier = useFormulaireClavier(['nom_prenom', 'email', 'contact', 'provenance', 'nombre_enfants', 'lieux_recherches', 'type_logement_autre', 'autres_criteres', 'budget_max']);

  const handleChange = (name: keyof FormDataType, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNumberChange = (name: keyof FormDataType, text: string) => {
    if (text === '' || /^\d+$/.test(text)) {
      handleChange(name, text);
    }
  };

  const validateStep = (step: Step): boolean => {
    switch (step) {
      case 1:
        if (!formData.nom_prenom.trim()) {
          Alert.alert(tr('Champ requis', 'Required field'), tr('Veuillez saisir votre nom et prénom', 'Please enter your full name'));
          return false;
        }
        if (formData.email && !/^\S+@\S+\.\S+$/.test(formData.email)) {
          Alert.alert(tr('Email invalide', 'Invalid email'), tr('Veuillez saisir une adresse email valide', 'Please enter a valid email address'));
          return false;
        }
        if (formData.contact && !/^[0-9+\s-]+$/.test(formData.contact)) {
          Alert.alert(tr('Téléphone invalide', 'Invalid phone number'), tr('Veuillez saisir un numéro valide', 'Please enter a valid number'));
          return false;
        }
        return true;
      case 2:
        if (!formData.lieux_recherches.trim()) {
          Alert.alert(
            tr('Champ requis', 'Required field'),
            tr('Veuillez indiquer les lieux recherchés', 'Please specify the areas you are looking in')
          );
          return false;
        }
        return true;
      case 3:
      case 4:
        return true;
      default:
        return true;
    }
  };

  // Chaque nouvelle étape s'affiche depuis le haut, clavier refermé.
  const allerAEtape = (etape: Step) => {
    Keyboard.dismiss();
    setCurrentStep(etape);
    clavier.revenirEnHaut();
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      if (currentStep < 4) {
        allerAEtape((currentStep + 1) as Step);
      } else {
        handleSubmit();
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      allerAEtape((currentStep - 1) as Step);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const response = await postResource('/demandeurs', formData);
      if (response.status === 201) {
        setFormSubmitted(true);
        Alert.alert(tr('Succès', 'Success'), tr('Votre demande a été soumise avec succès !', 'Your request has been submitted successfully!'));
      }
    } catch (error: any) {
      const msg =
        error.response?.data?.errors
          ? Object.values(error.response.data.errors).flat()[0]
          : error.response?.data?.message || tr('Erreur lors de l\'envoi', 'Error while sending');
      Alert.alert(tr('Erreur', 'Error'), msg);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(FORMULAIRE_VIDE);
    setFormSubmitted(false);
    setCurrentStep(1);
  };

  const retourAccueil = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const renderStep1 = () => (
    <>
      <Intro
        icon="person-outline"
        titre={tr('Bonjour ! 👋', 'Hello! 👋')}
        sousTitre={tr('Commençons par faire connaissance', "Let's get to know each other")}
      />

      <FormSection title={tr('Vos coordonnées', 'Your contact details')}>
        <FormField label={tr('Nom et prénom', 'Full name')} required>
          <FormInput
            {...clavier.champ('nom_prenom')}
            leftIcon="person-outline"
            value={formData.nom_prenom}
            onChangeText={(text) => handleChange('nom_prenom', text)}
            placeholder={tr('Nom et prénom', 'Full name')}
            accessibilityLabel={tr('Nom et prénom', 'Full name')}
          />
        </FormField>

        <FormField label={tr('Email', 'Email')}>
          <FormInput
            {...clavier.champ('email')}
            leftIcon="mail-outline"
            value={formData.email}
            onChangeText={(text) => handleChange('email', text)}
            placeholder={tr('Email (optionnel)', 'Email (optional)')}
            keyboardType="email-address"
            autoCapitalize="none"
            accessibilityLabel={tr('Email', 'Email')}
          />
        </FormField>

        <FormField label={tr('Téléphone', 'Phone')}>
          <FormInput
            {...clavier.champ('contact')}
            leftIcon="call-outline"
            value={formData.contact}
            onChangeText={(text) => handleChange('contact', text)}
            placeholder={tr('Téléphone', 'Phone')}
            keyboardType="phone-pad"
            accessibilityLabel={tr('Téléphone', 'Phone')}
          />
        </FormField>

        <FormField label={tr("Ville / Pays d'origine", 'City / Country of origin')}>
          <FormInput
            {...clavier.champ('provenance')}
            leftIcon="location-outline"
            value={formData.provenance}
            onChangeText={(text) => handleChange('provenance', text)}
            placeholder={tr("Ville / Pays d'origine", 'City / Country of origin')}
            accessibilityLabel={tr("Ville ou pays d'origine", 'City or country of origin')}
          />
        </FormField>
      </FormSection>

      <FormSection title={tr('Situation familiale', 'Family situation')} divider={false}>
        <FormField label={tr('Statut familial', 'Family status')}>
          <FormChips
            options={STATUTS_FAMILIAUX}
            values={[formData.statut_familial]}
            onToggle={(v) => handleChange('statut_familial', v)}
          />
        </FormField>

        <FormSwitch
          label={tr('Avez-vous des enfants ?', 'Do you have children?')}
          value={formData.enfants}
          onValueChange={(val) => handleChange('enfants', val)}
        />

        {formData.enfants && (
          <FormField label={tr("Nombre d'enfants", 'Number of children')}>
            <FormInput
              {...clavier.champ('nombre_enfants')}
              leftIcon="happy-outline"
              value={formData.nombre_enfants}
              onChangeText={(text) => handleNumberChange('nombre_enfants', text)}
              placeholder={tr("Nombre d'enfants", 'Number of children')}
              keyboardType="numeric"
              accessibilityLabel={tr("Nombre d'enfants", 'Number of children')}
            />
          </FormField>
        )}
      </FormSection>
    </>
  );

  const renderStep2 = () => (
    <>
      <Intro
        icon="home-outline"
        titre={tr('Où cherchez-vous ? 🏠', 'Where are you looking? 🏠')}
        sousTitre={tr('Dites-nous ce que vous recherchez', 'Tell us what you are looking for')}
      />

      <FormSection divider={false}>
        <FormField label={tr('Lieux recherchés', 'Preferred areas')} required>
          <FormInput
            {...clavier.champ('lieux_recherches')}
            leftIcon="map-outline"
            value={formData.lieux_recherches}
            onChangeText={(text) => handleChange('lieux_recherches', text)}
            placeholder={tr('Lieux recherchés (Kaloum, Dixinn, ...)', 'Preferred areas (Kaloum, Dixinn, ...)')}
            accessibilityLabel={tr('Lieux recherchés', 'Preferred areas')}
          />
        </FormField>

        <FormField label={tr('Type de logement', 'Housing type')}>
          <FormChips
            options={TYPES_LOGEMENT}
            values={[formData.type_logement]}
            onToggle={(v) => handleChange('type_logement', v)}
          />
        </FormField>

        {formData.type_logement === 'autre' && (
          <FormField label={tr('Précisez le type', 'Specify the type')}>
            <FormInput
              {...clavier.champ('type_logement_autre')}
              leftIcon="create-outline"
              value={formData.type_logement_autre}
              onChangeText={(text) => handleChange('type_logement_autre', text)}
              placeholder={tr('Précisez le type', 'Specify the type')}
              accessibilityLabel={tr('Précisez le type de logement', 'Specify the housing type')}
            />
          </FormField>
        )}

        <FormField label={tr('Nombre de chambres', 'Number of bedrooms')}>
          <FormSegmented
            options={NOMBRES_CHAMBRES}
            value={formData.nombre_chambres}
            onChange={(num) => handleChange('nombre_chambres', num)}
          />
        </FormField>
      </FormSection>
    </>
  );

  const renderStep3 = () => (
    <>
      <Intro
        icon="options-outline"
        titre={tr('Vos préférences ✨', 'Your preferences ✨')}
        sousTitre={tr('Affinons votre recherche', "Let's refine your search")}
      />

      <FormSection divider={false}>
        <FormField label={tr('Durée de location', 'Rental duration')}>
          <FormSegmented
            options={DUREES_LOCATION}
            value={formData.duree_location}
            onChange={(duree) => handleChange('duree_location', duree)}
          />
        </FormField>

        <FormField label={tr('Préférence propriétaire', 'Owner preference')}>
          <FormChips
            options={PREFERENCES_PROPRIETAIRE}
            values={[formData.preference_proprietaire]}
            onToggle={(pref) => handleChange('preference_proprietaire', pref)}
          />
        </FormField>

        <FormSwitch
          label={tr("Besoin d'un parking", 'Parking needed')}
          value={formData.besoin_parking}
          onValueChange={(val) => handleChange('besoin_parking', val)}
        />

        <FormField label={tr('Autres critères', 'Other criteria')}>
          <FormInput
            {...clavier.champ('autres_criteres', { multiligne: true })}
            value={formData.autres_criteres}
            onChangeText={(text) => handleChange('autres_criteres', text)}
            placeholder={tr('Proximité écoles, transport, commerces...', 'Near schools, transport, shops...')}
            numberOfLines={3}
            accessibilityLabel={tr('Autres critères', 'Other criteria')}
          />
        </FormField>
      </FormSection>
    </>
  );

  const renderStep4 = () => (
    <>
      <Intro
        icon="cash-outline"
        titre={tr('Votre budget 💰', 'Your budget 💰')}
        sousTitre={tr('Pour trouver les meilleures options', 'To find the best options')}
      />

      <FormSection divider={false}>
        <FormField label={tr('Budget maximum', 'Maximum budget')}>
          <FormInput
            {...clavier.champ('budget_max')}
            leftIcon="trending-up-outline"
            value={formData.budget_max}
            onChangeText={(text) => handleNumberChange('budget_max', text)}
            placeholder={tr('Montant', 'Amount')}
            keyboardType="numeric"
            suffix={formData.devise_budget}
            accessibilityLabel={tr('Budget maximum', 'Maximum budget')}
          />
        </FormField>

        <FormField label={tr('Devise', 'Currency')}>
          <FormSegmented
            options={DEVISES}
            value={formData.devise_budget}
            onChange={(dev) => handleChange('devise_budget', dev)}
          />
        </FormField>
      </FormSection>
    </>
  );

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1: return renderStep1();
      case 2: return renderStep2();
      case 3: return renderStep3();
      case 4: return renderStep4();
      default: return null;
    }
  };

  if (formSubmitted) {
    return (
      <FormScreen
        title={tr('Demande envoyée', 'Request sent')}
        headerVariant="hero"
        onLeftPress={retourAccueil}
        footer={
          <FormFooter>
            <FormButton
              title={tr("Retour à l'accueil", 'Back to home')}
              variant="secondary"
              onPress={retourAccueil}
              style={{ flex: 1 }}
            />
            <FormButton title={tr('Nouvelle demande', 'New request')} onPress={resetForm} style={{ flex: 1 }} />
          </FormFooter>
        }
      >
        <View style={styles.succes}>
          <View style={styles.succesIcone}>
            <Ionicons name="checkmark-circle" size={72} color={FORM_COLORS.success} />
          </View>
          <Text style={styles.succesTitre}>{tr('Demande envoyée ! 🎉', 'Request sent! 🎉')}</Text>
          <Text style={styles.succesTexte}>{tr('Votre demande a bien été enregistrée.', 'Your request has been recorded.')}</Text>
          <Text style={styles.succesSousTexte}>
            {tr('Notre équipe vous contactera dans les plus brefs délais.', 'Our team will contact you as soon as possible.')}
          </Text>
        </View>
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={tr('Nouvelle demande', 'New request')}
      subtitle={tr('Je cherche à louer', "I'm looking to rent")}
      headerVariant="hero"
      headerExtra={<FormStepper steps={ETAPES} current={currentStep - 1} />}
      scrollViewProps={{ ...clavier.propsScrollView, showsVerticalScrollIndicator: false }}
      footer={
        <FormNavigation
          onPrev={currentStep > 1 ? prevStep : undefined}
          onNext={nextStep}
          nextLabel={currentStep === 4 ? tr('Envoyer', 'Send') : tr('Suivant', 'Next')}
          loading={loading}
        />
      }
    >
      {renderCurrentStep()}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: FORM_COLORS.infoBg,
    borderRadius: FORM_RADIUS.card,
    padding: 14,
    marginBottom: 22,
  },
  introIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitre: { fontSize: 17, fontWeight: '700', color: FORM_COLORS.text },
  introSousTitre: { fontSize: 13, color: FORM_COLORS.muted, marginTop: 2 },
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
  succesTitre: { fontSize: 24, fontWeight: '700', color: FORM_COLORS.text, marginBottom: 10, textAlign: 'center' },
  succesTexte: { fontSize: 15, color: FORM_COLORS.text, textAlign: 'center', marginBottom: 6 },
  succesSousTexte: { fontSize: 13.5, color: FORM_COLORS.muted, textAlign: 'center', lineHeight: 19 },
});
