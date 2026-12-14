import { demanderCodeInscriptionClient } from '@/components/compte/auth';
import { COULEURS_COMPTE, emailValide, erreursChamps, lienEcran, messageErreur } from '@/components/compte/outils';
import { FORM_COLORS, FormAlert, FormButton, FormField, FormInput, FormRow, FormScreen, FormSection } from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

type Formulaire = {
  prenom: string;
  nom: string;
  telephone: string;
  email: string;
  password: string;
  password_confirmation: string;
};

/** Inscription d'un client : un code à 6 chiffres est envoyé par e-mail (activation immédiate). */
export default function InscriptionClient() {
  const { tr } = useLangue();
  const [form, setForm] = useState<Formulaire>({
    prenom: '',
    nom: '',
    telephone: '',
    email: '',
    password: '',
    password_confirmation: '',
  });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [visible, setVisible] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const clavier = useFormulaireClavier(['prenom', 'nom', 'telephone', 'email', 'password', 'password_confirmation']);

  const maj = (cle: keyof Formulaire) => (v: string) => {
    setForm((p) => ({ ...p, [cle]: v }));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  const valider = () => {
    const e: Record<string, string> = {};
    if (!form.prenom.trim()) e.prenom = tr('Votre prénom est obligatoire.', 'Your first name is required.');
    if (!form.nom.trim()) e.nom = tr('Votre nom est obligatoire.', 'Your last name is required.');
    if (form.telephone.replace(/\D/g, '').length < 8) {
      e.telephone = tr('Saisissez un numéro de téléphone valide.', 'Enter a valid phone number.');
    }
    if (!emailValide(form.email)) e.email = tr('Saisissez une adresse e-mail valide.', 'Enter a valid email address.');
    if (form.password.length < 6) e.password = tr('Au moins 6 caractères.', 'At least 6 characters.');
    if (form.password_confirmation !== form.password) {
      e.password_confirmation = tr('Les deux mots de passe sont différents.', 'The two passwords do not match.');
    }
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const envoyer = async () => {
    if (!valider()) {
      clavier.revenirEnHaut();
      return;
    }
    setEnvoi(true);
    try {
      const res = await demanderCodeInscriptionClient({
        prenom: form.prenom.trim(),
        nom: form.nom.trim(),
        telephone: form.telephone.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      if (res.status < 400 && res.data?.error === 0) {
        router.push(lienEcran('/compte/verification', { email: form.email.trim(), prenom: form.prenom.trim() }));
        return;
      }
      const champs = erreursChamps(res.data?.errors);
      if (Object.keys(champs).length) {
        setErreurs(champs);
        clavier.revenirEnHaut();
      } else {
        showAlert(
          tr('Inscription refusée', 'Sign-up refused'),
          messageErreur(res, tr("Cette inscription n'a pas pu aboutir.", 'This sign-up could not be completed.'))
        );
      }
    } catch (e) {
      showAlert(tr('Inscription impossible', 'Unable to sign up'), messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <FormScreen
      title={tr('Créer un compte', 'Create an account')}
      subtitle={tr('Gratuit · activation immédiate', 'Free · instant activation')}
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormButton
          title={tr('Recevoir mon code', 'Get my code')}
          icon="mail-outline"
          onPress={envoyer}
          loading={envoi}
          testID="bouton-recevoir-code"
        />
      }
    >
      <FormAlert
        type="info"
        message={tr(
          'Un code de confirmation à 6 chiffres sera envoyé à votre adresse e-mail pour activer votre compte.',
          'A 6-digit confirmation code will be sent to your email address to activate your account.'
        )}
      />

      <FormSection title={tr('Vos informations', 'Your details')}>
        <FormRow>
          <FormField label={tr('Prénom', 'First name')} required error={erreurs.prenom} style={{ flex: 1 }}>
            <FormInput {...clavier.champ('prenom')} value={form.prenom} onChangeText={maj('prenom')} placeholder={tr('ex : Aminata', 'e.g. Aminata')} autoCapitalize="words" autoComplete="given-name" error={erreurs.prenom} testID="champ-prenom" />
          </FormField>
          <FormField label={tr('Nom', 'Last name')} required error={erreurs.nom} style={{ flex: 1 }}>
            <FormInput {...clavier.champ('nom')} value={form.nom} onChangeText={maj('nom')} placeholder={tr('ex : Fofana', 'e.g. Fofana')} autoCapitalize="words" autoComplete="family-name" error={erreurs.nom} testID="champ-nom" />
          </FormField>
        </FormRow>
        <FormField
          label={tr('Téléphone', 'Phone')}
          required
          error={erreurs.telephone}
          hint={tr('Utile aux artisans pour vous rappeler.', 'Helps tradespeople call you back.')}
        >
          <FormInput {...clavier.champ('telephone')} value={form.telephone} onChangeText={maj('telephone')} placeholder={tr('ex : 620 00 00 00', 'e.g. 620 00 00 00')} keyboardType="phone-pad" leftIcon="call-outline" autoComplete="tel" error={erreurs.telephone} testID="champ-telephone" />
        </FormField>
        <FormField label={tr('Adresse e-mail', 'Email address')} required error={erreurs.email}>
          <FormInput {...clavier.champ('email')} value={form.email} onChangeText={maj('email')} placeholder={tr('ex : aminata@gmail.com', 'e.g. aminata@gmail.com')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} leftIcon="mail-outline" autoComplete="email" error={erreurs.email} testID="champ-email" />
        </FormField>
      </FormSection>

      <FormSection title={tr('Sécurité', 'Security')} divider={false}>
        <FormField
          label={tr('Mot de passe', 'Password')}
          required
          error={erreurs.password}
          hint={tr('6 caractères minimum.', '6 characters minimum.')}
        >
          <FormInput
            {...clavier.champ('password')}
            value={form.password}
            onChangeText={maj('password')}
            placeholder={tr('Choisissez un mot de passe', 'Choose a password')}
            secureTextEntry={!visible}
            autoCapitalize="none"
            leftIcon="lock-closed-outline"
            rightIcon={visible ? 'eye-off-outline' : 'eye-outline'}
            onRightIconPress={() => setVisible((v) => !v)}
            autoComplete="new-password"
            error={erreurs.password}
            testID="champ-password"
          />
        </FormField>
        <FormField label={tr('Confirmez le mot de passe', 'Confirm the password')} required error={erreurs.password_confirmation}>
          <FormInput
            {...clavier.champ('password_confirmation', { onSubmitEditing: envoyer })}
            value={form.password_confirmation}
            onChangeText={maj('password_confirmation')}
            placeholder={tr('Ressaisissez le mot de passe', 'Re-enter the password')}
            secureTextEntry={!visible}
            autoCapitalize="none"
            leftIcon="lock-closed-outline"
            error={erreurs.password_confirmation}
            testID="champ-password-confirmation"
          />
        </FormField>
      </FormSection>

      <Text style={s.aide}>
        {tr('Vous êtes artisan ?', 'Are you a tradesperson?')}{' '}
        <Text style={s.lien} onPress={() => router.push('/artisan-espace/inscription' as Href)}>
          {tr('Créez plutôt votre compte artisan', 'Create your tradesperson account instead')}
        </Text>
      </Text>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/compte' as Href))} hitSlop={8} style={{ marginTop: 14 }}>
        <Text style={[s.aide, s.lien]}>{tr('J’ai déjà un compte : me connecter', 'I already have an account: sign in')}</Text>
      </Pressable>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  aide: { fontSize: 13, color: FORM_COLORS.muted, textAlign: 'center', lineHeight: 19 },
  lien: { color: COULEURS_COMPTE.primaire, fontWeight: '700' },
});
