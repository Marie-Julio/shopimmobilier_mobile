import { renvoyerCodeInscriptionClient, verifierCodeInscriptionClient } from '@/components/compte/auth';
import CodeOtp from '@/components/compte/CodeOtp';
import { COULEURS_COMPTE, messageErreur } from '@/components/compte/outils';
import { EtatVide } from '@/components/compte/ui';
import { FORM_COLORS, FormButton, FormScreen } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

/** Saisie du code reçu par e-mail : crée le compte client et ouvre la session. */
export default function VerificationInscription() {
  const { connecter } = useSession();
  const { tr } = useLangue();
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
      const res = await verifierCodeInscriptionClient(String(email), valeur);
      const corps = res.data;
      if (res.status < 400 && corps?.error === 0 && corps.token?.access_token) {
        await connecter(corps.token.access_token, corps.role ?? corps.user?.role ?? 'client', corps.user ?? null);
        Toast.show({
          type: 'success',
          text1: prenom ? tr(`Bienvenue ${prenom} !`, `Welcome ${prenom}!`) : tr('Bienvenue !', 'Welcome!'),
          text2: tr('Votre compte est créé.', 'Your account has been created.'),
          visibilityTime: 2500,
        });
        // Retour à « Mon compte » (qui renvoie lui-même vers l'écran d'origine si besoin).
        router.dismissTo('/compte' as Href);
        return;
      }
      setCode('');
      setErreur(
        corps?.error === 2
          ? corps.message || tr('Ce code a expiré. Demandez un nouveau code.', 'This code has expired. Request a new code.')
          : messageErreur(res, tr('Code invalide. Vérifiez le code reçu par e-mail.', 'Invalid code. Check the code you received by email.'))
      );
    } catch (e) {
      showAlert(tr('Vérification impossible', 'Verification failed'), messageErreur(e));
    } finally {
      enCours.current = false;
      setChargement(false);
    }
  };

  const renvoyer = async () => {
    if (attente > 0 || envoi) return;
    setEnvoi(true);
    try {
      const res = await renvoyerCodeInscriptionClient(String(email));
      if (res.status < 400 && res.data?.error === 0) {
        setAttente(60);
        setCode('');
        setErreur('');
        Toast.show({
          type: 'success',
          text1: tr('Nouveau code envoyé', 'New code sent'),
          text2: tr('Consultez votre boîte e-mail (et les spams).', 'Check your inbox (and your spam folder).'),
        });
      } else {
        showAlert(
          tr('Envoi impossible', 'Unable to send'),
          messageErreur(res, tr('Impossible de renvoyer un code pour le moment.', 'Unable to resend a code right now.'))
        );
      }
    } catch (e) {
      showAlert(tr('Envoi impossible', 'Unable to send'), messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  if (!email) {
    return (
      <FormScreen title={tr('Vérification', 'Verification')} leftIcon="back" fallbackHref={'/compte/inscription' as Href}>
        <EtatVide
          icone="mail-unread-outline"
          titre={tr('Aucune inscription en cours', 'No sign-up in progress')}
          texte={tr('Recommencez votre inscription pour recevoir un code.', 'Start your sign-up again to receive a code.')}
          action={
            <FormButton
              title={tr('Créer un compte', 'Create an account')}
              onPress={() => router.replace('/compte/inscription' as Href)}
            />
          }
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={tr('Vérification', 'Verification')}
      subtitle={tr('Dernière étape', 'Last step')}
      leftIcon="back"
      fallbackHref={'/compte/inscription' as Href}
    >
      <View style={s.icone}>
        <Ionicons name="mail-open-outline" size={38} color={COULEURS_COMPTE.succes} />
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
      {erreur ? <Text style={s.erreur}>{erreur}</Text> : null}

      <FormButton
        title={tr('Valider et créer mon compte', 'Confirm and create my account')}
        icon="checkmark-circle-outline"
        onPress={() => valider()}
        loading={chargement}
        style={s.bouton}
        testID="bouton-valider-code"
      />

      <Pressable onPress={renvoyer} disabled={attente > 0 || envoi} style={s.lienBloc}>
        <Text style={[s.lien, (attente > 0 || envoi) && { color: FORM_COLORS.muted }]}>
          {attente > 0
            ? tr(`Renvoyer le code dans ${attente} s`, `Resend the code in ${attente} s`)
            : envoi
              ? tr('Envoi…', 'Sending…')
              : tr("Je n'ai rien reçu : renvoyer le code", "I didn't receive anything: resend the code")}
        </Text>
      </Pressable>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/compte/inscription' as Href))} style={s.lienBloc}>
        <Text style={s.lien}>{tr('Modifier mes informations', 'Edit my details')}</Text>
      </Pressable>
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
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COULEURS_COMPTE.succesPale,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 6,
  },
  titre: { fontSize: 20, fontWeight: '800', color: FORM_COLORS.text, textAlign: 'center', marginTop: 14 },
  texte: { fontSize: 14, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 14, lineHeight: 21 },
  erreur: { color: FORM_COLORS.danger, fontSize: 13, marginTop: 6, textAlign: 'center' },
  bouton: { alignSelf: 'stretch', marginTop: 22 },
  lienBloc: { alignItems: 'center', marginTop: 16, minHeight: 28, justifyContent: 'center' },
  lien: { color: COULEURS_COMPTE.primaire, fontWeight: '700', fontSize: 14, textAlign: 'center' },
  astuce: { color: FORM_COLORS.muted, fontSize: 12.5, textAlign: 'center', marginTop: 18 },
});
