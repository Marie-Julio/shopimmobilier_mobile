import CodeOtp from '@/components/artisan-espace/CodeOtp';
import { decrireErreur, erreursDeChamps, toastSucces } from '@/components/artisan-espace/erreurs';
import { ChampMotDePasse } from '@/components/artisan-espace/formulaire';
import {
  FORM_COLORS,
  FormButton,
  FormField,
  FormInput,
  FormLink,
  FormNavigation,
  FormScreen,
  FormSection,
  FormStepper,
} from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { demanderCodeMotDePasse, reinitialiserMotDePasse, verifierCodeMotDePasse } from '@/services/artisanEspace';
import { showAlert } from '@/utils/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Etape = 'email' | 'code' | 'nouveau';

const ETAPES: Etape[] = ['email', 'code', 'nouveau'];
const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** Mot de passe oublié en 3 étapes : e-mail → code à 6 chiffres → nouveau mot de passe. */
export default function MotDePasseOublie() {
  const router = useRouter();
  const { tr } = useLangue();
  const params = useLocalSearchParams<{ email?: string }>();
  const [etape, setEtape] = useState<Etape>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [mdp, setMdp] = useState({ password: '', password_confirmation: '' });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(false);
  const [attente, setAttente] = useState(0);
  const clavier = useFormulaireClavier(['email', 'password', 'password_confirmation']);

  useEffect(() => {
    if (attente <= 0) return;
    const t = setTimeout(() => setAttente((a) => a - 1), 1000);
    return () => clearTimeout(t);
  }, [attente]);

  const changerEtape = (e: Etape) => {
    setErreurs({});
    setEtape(e);
    clavier.revenirEnHaut();
  };

  const demanderCode = async (renvoi = false) => {
    if (!emailValide(email)) {
      setErreurs({ email: tr("Saisissez l'adresse e-mail de votre compte.", 'Enter the email address of your account.') });
      return;
    }
    if (renvoi && attente > 0) return;
    setChargement(true);
    try {
      const res = await demanderCodeMotDePasse(email);
      if (res.status < 400 && res.data?.error === 0) {
        setAttente(60);
        if (renvoi) toastSucces(tr('Code renvoyé', 'Code resent'), tr('Consultez votre boîte e-mail.', 'Check your inbox.'));
        else {
          setCode('');
          changerEtape('code');
        }
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (champs.email) setErreurs({ email: champs.email });
        else {
          showAlert(
            tr('Envoi impossible', 'Unable to send'),
            res.data?.message || tr("Impossible d'envoyer le code pour le moment.", 'Unable to send the code right now.')
          );
        }
      }
    } catch (e) {
      const { titre, message } = decrireErreur(e, tr('Envoi impossible', 'Unable to send'));
      showAlert(titre, message);
    } finally {
      setChargement(false);
    }
  };

  const verifierCode = async (valeur = code) => {
    if (valeur.length !== 6) {
      setErreurs({ code: tr('Saisissez les 6 chiffres reçus par e-mail.', 'Enter the 6 digits you received by email.') });
      return;
    }
    setChargement(true);
    try {
      const res = await verifierCodeMotDePasse(email, valeur);
      if (res.status < 400 && res.data?.error === 0) {
        setMdp({ password: '', password_confirmation: '' });
        changerEtape('nouveau');
      } else {
        setErreurs({ code: res.data?.message || tr('Ce code est invalide ou a expiré.', 'This code is invalid or has expired.') });
      }
    } catch (e) {
      const { titre, message } = decrireErreur(e, tr('Vérification impossible', 'Verification failed'));
      showAlert(titre, message);
    } finally {
      setChargement(false);
    }
  };

  const enregistrer = async () => {
    const e: Record<string, string> = {};
    if (mdp.password.length < 6) e.password = tr('Au moins 6 caractères.', 'At least 6 characters.');
    if (mdp.password !== mdp.password_confirmation) {
      e.password_confirmation = tr('Les deux mots de passe sont différents.', 'The two passwords do not match.');
    }
    setErreurs(e);
    if (Object.keys(e).length) return;
    setChargement(true);
    try {
      const res = await reinitialiserMotDePasse(email, code, mdp.password, mdp.password_confirmation);
      if (res.status < 400 && res.data?.error === 0) {
        showAlert(
          tr('Mot de passe modifié', 'Password changed'),
          tr(
            'Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.',
            'You can now sign in with your new password.'
          )
        );
        // Revient à l'écran de connexion déjà ouvert (sans l'empiler une 2e fois), e-mail pré-rempli.
        router.dismissTo({ pathname: '/artisan-espace/connexion', params: { identifiant: email.trim() } });
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (Object.keys(champs).length) setErreurs(champs);
        else {
          showAlert(
            tr('Échec', 'Failed'),
            res.data?.message || tr('Impossible de modifier le mot de passe.', 'Unable to change the password.')
          );
        }
        if (res.data?.code_invalide) changerEtape('code');
      }
    } catch (err) {
      const { titre, message } = decrireErreur(err, tr('Échec', 'Failed'));
      showAlert(titre, message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <FormScreen
      title={tr('Mot de passe oublié', 'Forgot password')}
      headerVariant="hero"
      variant="espace"
      leftIcon="back"
      fallbackHref="/artisan-espace/connexion"
      headerExtra={
        <FormStepper
          steps={[tr('Adresse e-mail', 'Email address'), tr('Code reçu', 'Code received'), tr('Nouveau mot de passe', 'New password')]}
          current={ETAPES.indexOf(etape)}
        />
      }
      scrollViewProps={clavier.propsScrollView}
    >
      {etape === 'email' && (
        <FormSection
          title={tr('Réinitialiser le mot de passe', 'Reset your password')}
          description={tr(
            "Saisissez l'adresse e-mail de votre compte. Nous vous enverrons un code à 6 chiffres.",
            "Enter your account's email address. We will send you a 6-digit code."
          )}
          divider={false}
        >
          <FormField label={tr('Adresse e-mail', 'Email address')} error={erreurs.email}>
            <FormInput
              {...clavier.champ('email', { onSubmitEditing: () => demanderCode(false) })}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setErreurs({});
              }}
              leftIcon="mail-outline"
              placeholder={tr('ex : mamadou@gmail.com', 'e.g. mamadou@gmail.com')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={!!erreurs.email}
              testID="champ-email-oubli"
            />
          </FormField>
          <FormButton
            title={tr('Recevoir le code', 'Get the code')}
            icon="send-outline"
            onPress={() => demanderCode(false)}
            loading={chargement}
            style={s.bouton}
            testID="bouton-recevoir-code"
          />
        </FormSection>
      )}

      {etape === 'code' && (
        <FormSection
          title={tr('Saisissez le code', 'Enter the code')}
          description={tr(
            `Si un compte existe pour ${email.trim()}, un code valable 15 minutes vient de lui être envoyé.`,
            `If an account exists for ${email.trim()}, a code valid for 15 minutes has just been sent to it.`
          )}
          divider={false}
        >
          <CodeOtp
            valeur={code}
            onChange={(v) => {
              setCode(v);
              if (erreurs.code) setErreurs({});
            }}
            onComplet={(v) => verifierCode(v)}
            desactive={chargement}
            erreur={!!erreurs.code}
          />
          {!!erreurs.code && <Text style={s.erreur}>{erreurs.code}</Text>}
          <View style={s.navigation}>
            <FormNavigation
              onPrev={() => changerEtape('email')}
              onNext={() => verifierCode()}
              nextLabel={tr('Vérifier le code', 'Verify the code')}
              loading={chargement}
            />
          </View>
          <View style={s.liens}>
            <FormLink
              label={attente > 0 ? tr(`Renvoyer le code dans ${attente} s`, `Resend the code in ${attente} s`) : tr('Renvoyer le code', 'Resend the code')}
              icon="refresh"
              color={attente > 0 ? FORM_COLORS.muted : FORM_COLORS.info}
              onPress={() => demanderCode(true)}
            />
          </View>
        </FormSection>
      )}

      {etape === 'nouveau' && (
        <FormSection
          title={tr('Nouveau mot de passe', 'New password')}
          description={tr("Choisissez un mot de passe d'au moins 6 caractères.", 'Choose a password with at least 6 characters.')}
          divider={false}
        >
          <FormField label={tr('Nouveau mot de passe', 'New password')} error={erreurs.password}>
            <ChampMotDePasse
              {...clavier.champ('password')}
              value={mdp.password}
              onChangeText={(v) => setMdp((p) => ({ ...p, password: v }))}
              autoComplete="new-password"
              error={!!erreurs.password}
              testID="champ-nouveau-mdp"
            />
          </FormField>
          <FormField label={tr('Confirmez le mot de passe', 'Confirm the password')} error={erreurs.password_confirmation}>
            <ChampMotDePasse
              {...clavier.champ('password_confirmation', { onSubmitEditing: enregistrer })}
              value={mdp.password_confirmation}
              onChangeText={(v) => setMdp((p) => ({ ...p, password_confirmation: v }))}
              autoComplete="new-password"
              error={!!erreurs.password_confirmation}
              testID="champ-nouveau-mdp-confirmation"
            />
          </FormField>
          <FormButton
            title={tr('Enregistrer', 'Save')}
            icon="checkmark"
            onPress={enregistrer}
            loading={chargement}
            style={s.bouton}
            testID="bouton-enregistrer-mdp"
          />
        </FormSection>
      )}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  erreur: { color: FORM_COLORS.danger, fontSize: 13, marginTop: 10, textAlign: 'center' },
  bouton: { marginTop: -4 },
  navigation: { marginTop: 16 },
  liens: { alignItems: 'center', marginTop: 16 },
});
