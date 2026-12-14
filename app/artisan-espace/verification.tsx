import CodeOtp from '@/components/artisan-espace/CodeOtp';
import { decrireErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { FORM_COLORS, FormAlert, FormButton, FormLink, FormScreen } from '@/components/form';
import useAuth, { roleDepuisToken } from '@/hooks/useAuth';
import { oublierVerificationArtisan } from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { renvoyerCodeInscription, verifierCodeInscription } from '@/services/artisanEspace';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function VerificationInscription() {
  const router = useRouter();
  const { tr } = useLangue();
  const { login } = useAuth();
  const { email = '', prenom = '' } = useLocalSearchParams<{ email?: string; prenom?: string }>();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [attente, setAttente] = useState(60);
  const enCours = useRef(false);

  useEffect(() => {
    if (attente <= 0) return;
    const t = setTimeout(() => setAttente((a) => a - 1), 1000);
    return () => clearTimeout(t);
  }, [attente]);

  const valider = async (valeur = code) => {
    if (enCours.current) return;
    if (valeur.length !== 6) {
      setErreur(tr('Saisissez les 6 chiffres reçus par e-mail.', 'Enter the 6 digits you received by email.'));
      return;
    }
    enCours.current = true;
    setChargement(true);
    try {
      const res = await verifierCodeInscription(email, valeur);
      const corps = res.data;
      if (res.status < 400 && corps?.error === 0 && corps.token?.access_token) {
        const token = corps.token.access_token;
        await login(token, corps.role ?? corps.user?.role ?? roleDepuisToken(token));
        oublierVerificationArtisan();
        toastSucces(
          prenom ? tr(`Bienvenue ${prenom} !`, `Welcome ${prenom}!`) : tr('Bienvenue !', 'Welcome!'),
          tr('Votre compte artisan est créé.', 'Your artisan account has been created.')
        );
        // Pile propre : tableau de bord en dessous, profil à compléter au-dessus.
        if (router.canDismiss()) router.dismissAll();
        router.replace('/artisan-espace/dashboard');
        router.push({ pathname: '/artisan-espace/profil', params: { bienvenue: '1' } });
        return;
      }
      setCode('');
      setErreur(
        corps?.error === 2
          ? corps.message || tr('Ce code a expiré. Demandez un nouveau code.', 'This code has expired. Request a new code.')
          : corps?.message || tr('Code invalide. Vérifiez le code reçu par e-mail.', 'Invalid code. Check the code you received by email.')
      );
    } catch (e) {
      const { titre, message } = decrireErreur(e, tr('Vérification impossible', 'Verification failed'));
      showAlert(titre, message);
    } finally {
      enCours.current = false;
      setChargement(false);
    }
  };

  const renvoyer = async () => {
    if (attente > 0 || envoi) return;
    setEnvoi(true);
    try {
      const res = await renvoyerCodeInscription(email);
      if (res.status < 400 && res.data?.error === 0) {
        setAttente(60);
        setCode('');
        setErreur('');
        toastSucces(
          tr('Nouveau code envoyé', 'New code sent'),
          tr('Consultez votre boîte e-mail (et les spams).', 'Check your inbox (and your spam folder).')
        );
      } else {
        showAlert(
          tr('Envoi impossible', 'Unable to send'),
          res.data?.message || tr('Impossible de renvoyer un code pour le moment.', 'Unable to resend a code right now.')
        );
      }
    } catch (e) {
      const { titre, message } = decrireErreur(e, tr('Envoi impossible', 'Unable to send'));
      showAlert(titre, message);
    } finally {
      setEnvoi(false);
    }
  };

  const modifier = () => (router.canGoBack() ? router.back() : router.replace('/artisan-espace/inscription'));

  if (!email) {
    return (
      <FormScreen
        title={tr('Vérification', 'Verification')}
        headerVariant="hero"
        variant="espace"
        leftIcon="back"
        fallbackHref="/artisan-espace/inscription"
      >
        <FormAlert
          type="info"
          title={tr('Aucune inscription en cours', 'No sign-up in progress')}
          message={tr('Recommencez votre inscription pour recevoir un code.', 'Start your sign-up again to receive a code.')}
        />
        <FormButton
          title={tr('Créer mon compte artisan', 'Create my artisan account')}
          onPress={() => router.replace('/artisan-espace/inscription')}
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={tr('Vérification', 'Verification')}
      subtitle={tr('Dernière étape', 'Last step')}
      headerVariant="hero"
      variant="espace"
      leftIcon="back"
      fallbackHref="/artisan-espace/inscription"
    >
      <View style={s.icone}>
        <Ionicons name="mail-open-outline" size={34} color={FORM_COLORS.success} />
      </View>
      <Text style={s.titre}>{tr('Vérifiez votre e-mail', 'Check your email')}</Text>
      <Text style={s.texte}>
        {tr('Un code à 6 chiffres a été envoyé à', 'A 6-digit code has been sent to')}
        {'\n'}
        <Text style={{ fontWeight: '700', color: FORM_COLORS.text }}>{email}</Text>
      </Text>

      <CodeOtp
        valeur={code}
        onChange={(v) => {
          setCode(v);
          if (erreur) setErreur('');
        }}
        onComplet={(v) => valider(v)}
        desactive={chargement}
        erreur={!!erreur}
      />
      {!!erreur && <Text style={s.erreur}>{erreur}</Text>}

      <FormButton
        title={tr('Valider et créer mon compte', 'Confirm and create my account')}
        icon="checkmark-circle-outline"
        onPress={() => valider()}
        loading={chargement}
        style={s.bouton}
        testID="bouton-valider-code"
      />

      <View style={s.liens}>
        <FormLink
          label={
            attente > 0
              ? tr(`Renvoyer le code dans ${attente} s`, `Resend the code in ${attente} s`)
              : envoi
                ? tr('Envoi…', 'Sending…')
                : tr("Je n'ai rien reçu : renvoyer le code", "I didn't receive anything: resend the code")
          }
          icon="refresh"
          color={attente > 0 || envoi ? FORM_COLORS.muted : FORM_COLORS.info}
          onPress={renvoyer}
        />
        <FormLink
          label={tr('Modifier mes informations', 'Edit my details')}
          icon="create-outline"
          color={FORM_COLORS.info}
          onPress={modifier}
        />
      </View>
      <Text style={s.astuce}>
        {tr(
          'Astuce : pensez à regarder dans le dossier « Spam » ou « Promotions ».',
          'Tip: remember to check your “Spam” or “Promotions” folder.'
        )}
      </Text>
    </FormScreen>
  );
}

const s = StyleSheet.create({
  icone: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: FORM_COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 6,
  },
  titre: { fontSize: 21, fontWeight: '700', color: FORM_COLORS.text, textAlign: 'center', marginTop: 14 },
  texte: { fontSize: 14, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 18, lineHeight: 21 },
  erreur: { color: FORM_COLORS.danger, fontSize: 13, marginTop: 10, textAlign: 'center' },
  bouton: { marginTop: 16 },
  liens: { alignItems: 'center', marginTop: 16, gap: 6 },
  astuce: { color: FORM_COLORS.muted, fontSize: 12.5, textAlign: 'center', marginTop: 18 },
});
