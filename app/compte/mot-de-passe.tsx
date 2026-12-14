import { demanderCodeMotDePasse, reinitialiserMotDePasse, verifierCodeMotDePasse } from '@/components/compte/auth';
import CodeOtp from '@/components/compte/CodeOtp';
import { COULEURS_COMPTE, emailValide, erreursChamps, lienEcran, messageErreur } from '@/components/compte/outils';
import { FORM_COLORS, FormButton, FormField, FormInput, FormNavigation, FormScreen, FormStepper } from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Toast from 'react-native-toast-message';

type Etape = 'email' | 'code' | 'nouveau';
const ETAPES: Etape[] = ['email', 'code', 'nouveau'];

/** Mot de passe oublié : e-mail → code à 6 chiffres → nouveau mot de passe. */
export default function MotDePasseOublie() {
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
        if (renvoi) {
          Toast.show({
            type: 'success',
            text1: tr('Code renvoyé', 'Code resent'),
            text2: tr('Consultez votre boîte e-mail.', 'Check your inbox.'),
          });
        } else {
          setCode('');
          changerEtape('code');
        }
      } else {
        const champs = erreursChamps(res.data?.errors);
        if (champs.email) setErreurs({ email: champs.email });
        else {
          showAlert(
            tr('Envoi impossible', 'Unable to send'),
            messageErreur(res, tr("Impossible d'envoyer le code pour le moment.", 'Unable to send the code right now.'))
          );
        }
      }
    } catch (e) {
      showAlert(tr('Envoi impossible', 'Unable to send'), messageErreur(e));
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
        setErreurs({ code: messageErreur(res, tr('Ce code est invalide ou a expiré.', 'This code is invalid or has expired.')) });
      }
    } catch (e) {
      showAlert(tr('Vérification impossible', 'Verification failed'), messageErreur(e));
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
        router.dismissTo(lienEcran('/compte', { identifiant: email.trim() }));
      } else {
        const champs = erreursChamps(res.data?.errors);
        if (Object.keys(champs).length) setErreurs(champs);
        else {
          showAlert(
            tr('Échec', 'Failed'),
            messageErreur(res, tr('Impossible de modifier le mot de passe.', 'Unable to change the password.'))
          );
        }
        if (res.data?.code_invalide) changerEtape('code');
      }
    } catch (err) {
      showAlert(tr('Échec', 'Failed'), messageErreur(err));
    } finally {
      setChargement(false);
    }
  };

  const index = ETAPES.indexOf(etape);
  const suivant = etape === 'email' ? () => demanderCode(false) : etape === 'code' ? () => verifierCode() : enregistrer;

  return (
    <FormScreen
      title={tr('Mot de passe oublié', 'Forgot password')}
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      scrollViewProps={clavier.propsScrollView}
      headerExtra={
        <FormStepper
          steps={[tr('E-mail', 'Email'), tr('Code', 'Code'), tr('Nouveau mot de passe', 'New password')]}
          current={index}
        />
      }
      footer={
        <FormNavigation
          onPrev={index > 0 ? () => changerEtape(ETAPES[index - 1]) : undefined}
          onNext={suivant}
          nextLabel={
            etape === 'email'
              ? tr('Recevoir un code', 'Get a code')
              : etape === 'code'
                ? tr('Vérifier le code', 'Verify the code')
                : tr('Enregistrer', 'Save')
          }
          loading={chargement}
        />
      }
    >
      {etape === 'email' ? (
        <>
          <Text style={s.texte}>
            {tr(
              'Saisissez l’adresse e-mail de votre compte. Nous vous enverrons un code à 6 chiffres.',
              'Enter the email address of your account. We will send you a 6-digit code.'
            )}
          </Text>
          <FormField label={tr('Adresse e-mail', 'Email address')} required error={erreurs.email}>
            <FormInput
              {...clavier.champ('email', { onSubmitEditing: () => demanderCode(false) })}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (erreurs.email) setErreurs({});
              }}
              placeholder={tr('ex : aminata@gmail.com', 'e.g. aminata@gmail.com')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon="mail-outline"
              error={erreurs.email}
              testID="champ-email-oubli"
            />
          </FormField>
        </>
      ) : null}

      {etape === 'code' ? (
        <>
          <Text style={s.texte}>
            {tr('Si un compte existe pour ', 'If an account exists for ')}
            <Text style={{ fontWeight: '700', color: FORM_COLORS.text }}>{email.trim()}</Text>
            {tr(', un code valable 15 minutes vient de lui être envoyé.', ', a code valid for 15 minutes has just been sent to it.')}
          </Text>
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
          {erreurs.code ? <Text style={s.erreur}>{erreurs.code}</Text> : null}
          <Pressable onPress={() => demanderCode(true)} disabled={attente > 0 || chargement} style={s.lienBloc}>
            <Text style={[s.lien, (attente > 0 || chargement) && { color: FORM_COLORS.muted }]}>
              {attente > 0
                ? tr(`Renvoyer le code dans ${attente} s`, `Resend the code in ${attente} s`)
                : tr('Renvoyer le code', 'Resend the code')}
            </Text>
          </Pressable>
        </>
      ) : null}

      {etape === 'nouveau' ? (
        <>
          <Text style={s.texte}>
            {tr(
              'Choisissez votre nouveau mot de passe (6 caractères minimum).',
              'Choose your new password (6 characters minimum).'
            )}
          </Text>
          <FormField label={tr('Nouveau mot de passe', 'New password')} required error={erreurs.password}>
            <FormInput
              {...clavier.champ('password')}
              value={mdp.password}
              onChangeText={(v) => setMdp((p) => ({ ...p, password: v }))}
              secureTextEntry
              autoCapitalize="none"
              leftIcon="lock-closed-outline"
              error={erreurs.password}
              testID="champ-nouveau-mdp"
            />
          </FormField>
          <FormField label={tr('Confirmez le mot de passe', 'Confirm the password')} required error={erreurs.password_confirmation}>
            <FormInput
              {...clavier.champ('password_confirmation', { onSubmitEditing: enregistrer })}
              value={mdp.password_confirmation}
              onChangeText={(v) => setMdp((p) => ({ ...p, password_confirmation: v }))}
              secureTextEntry
              autoCapitalize="none"
              leftIcon="lock-closed-outline"
              error={erreurs.password_confirmation}
              testID="champ-confirmation-mdp"
            />
          </FormField>
        </>
      ) : null}

      {etape === 'email' ? (
        <FormButton
          title={tr('Retour à la connexion', 'Back to sign in')}
          variant="ghost"
          size="small"
          onPress={() => router.back()}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  texte: { fontSize: 14, color: FORM_COLORS.label, lineHeight: 20, marginBottom: 16 },
  erreur: { color: FORM_COLORS.danger, fontSize: 13, marginTop: 6, textAlign: 'center' },
  lienBloc: { alignItems: 'center', marginTop: 16, minHeight: 28, justifyContent: 'center' },
  lien: { color: COULEURS_COMPTE.primaire, fontWeight: '700', fontSize: 14 },
});
