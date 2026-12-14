/**
 * Écran de connexion de « Mon compte » (affiché par app/compte/index.tsx
 * tant que personne n'est connecté). Tout type de compte peut se connecter :
 * la session est partagée par toute l'application.
 */
import { connecterCompte } from '@/components/compte/auth';
import { COULEURS_COMPTE, lienEcran, messageErreur } from '@/components/compte/outils';
import {
  FORM_COLORS,
  FormButton,
  FormField,
  FormInput,
  FormScreen,
  FormSection,
} from '@/components/form';
import LangueSelecteur from '@/components/LangueSelecteur';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

const AVANTAGES: { icone: keyof typeof Ionicons.glyphMap; fr: string; en: string }[] = [
  {
    icone: 'heart-outline',
    fr: 'Enregistrez vos biens, artisans et agents favoris',
    en: 'Save your favourite properties, tradespeople and agents',
  },
  {
    icone: 'document-text-outline',
    fr: 'Demandez des devis aux artisans et suivez leurs réponses',
    en: 'Request quotes from tradespeople and follow their replies',
  },
  {
    icone: 'star-outline',
    fr: 'Notez et commentez les artisans et les agents',
    en: 'Rate and review tradespeople and agents',
  },
];

export default function EcranConnexion() {
  const { connecter } = useSession();
  const { tr } = useLangue();
  const params = useLocalSearchParams<{ identifiant?: string }>();
  const [identifiant, setIdentifiant] = useState(params.identifiant ?? '');
  const [motDePasse, setMotDePasse] = useState('');
  const [visible, setVisible] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreurs, setErreurs] = useState<{ identifiant?: string; password?: string }>({});
  const clavier = useFormulaireClavier(['identifiant', 'password']);

  useEffect(() => {
    if (params.identifiant) setIdentifiant(params.identifiant);
  }, [params.identifiant]);

  const seConnecter = async () => {
    const e: typeof erreurs = {};
    if (!identifiant.trim()) {
      e.identifiant = tr(
        'Saisissez votre e-mail ou votre numéro de téléphone.',
        'Enter your email or phone number.'
      );
    }
    if (!motDePasse) e.password = tr('Saisissez votre mot de passe.', 'Enter your password.');
    setErreurs(e);
    if (Object.keys(e).length) return;

    setEnvoi(true);
    try {
      const res = await connecterCompte(identifiant, motDePasse);
      const corps = res.data;
      if (res.status < 400 && corps?.error === 0 && corps.token?.access_token) {
        setMotDePasse('');
        await connecter(corps.token.access_token, corps.role ?? corps.user?.role ?? null, corps.user ?? null);
        Toast.show({
          type: 'success',
          text1: corps.user?.prenom
            ? tr(`Bonjour ${corps.user.prenom} !`, `Hello ${corps.user.prenom}!`)
            : tr('Vous êtes connecté', 'You are signed in'),
          visibilityTime: 2000,
        });
        return;
      }
      if (corps?.error === 2) {
        showAlert(
          tr('Compte non activé', 'Account not activated'),
          corps.message ||
            tr(
              "Votre compte n'est pas encore activé. Vérifiez vos e-mails.",
              'Your account has not been activated yet. Please check your emails.'
            )
        );
      } else if (corps?.error === 3) {
        showAlert(
          tr('Compte suspendu', 'Account suspended'),
          corps.message ||
            tr(
              'Votre compte est suspendu. Contactez Shop Immobilier.',
              'Your account has been suspended. Please contact Shop Immobilier.'
            )
        );
      } else if (res.status === 401) {
        setErreurs({
          password: tr('Identifiant ou mot de passe incorrect.', 'Incorrect email, phone number or password.'),
        });
      } else {
        showAlert(
          tr('Connexion refusée', 'Sign-in refused'),
          messageErreur(
            res,
            tr(
              "Nous n'avons pas pu vous connecter avec ces identifiants.",
              'We could not sign you in with these credentials.'
            )
          )
        );
      }
    } catch (err) {
      showAlert(tr('Connexion impossible', 'Unable to sign in'), messageErreur(err));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <FormScreen
      title={tr('Mon compte', 'My account')}
      subtitle={tr('Connexion', 'Sign in')}
      headerVariant="hero"
      leftIcon="back"
      fallbackHref={'/' as Href}
      scrollViewProps={clavier.propsScrollView}
      headerExtra={<LangueSelecteur style={s.langue} />}
    >
      <View style={s.intro}>
        <View style={s.logo}>
          <Ionicons name="person" size={30} color="#fff" />
        </View>
        <Text style={s.titre}>{tr('Bienvenue', 'Welcome')}</Text>
        <Text style={s.sousTitre}>
          {tr(
            'Connectez-vous pour retrouver vos favoris, vos demandes de devis et vos avis.',
            'Sign in to find your favourites, quote requests and reviews.'
          )}
        </Text>
      </View>

      <FormSection title={tr('Connexion', 'Sign in')}>
        <FormField label={tr('E-mail ou téléphone', 'Email or phone')} required error={erreurs.identifiant}>
          <FormInput
            {...clavier.champ('identifiant')}
            value={identifiant}
            onChangeText={(v) => {
              setIdentifiant(v);
              if (erreurs.identifiant) setErreurs((p) => ({ ...p, identifiant: undefined }));
            }}
            placeholder={tr('ex : aminata@gmail.com ou 620 00 00 00', 'e.g. aminata@gmail.com or 620 00 00 00')}
            leftIcon="person-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            error={erreurs.identifiant}
            testID="champ-identifiant"
          />
        </FormField>
        <FormField label={tr('Mot de passe', 'Password')} required error={erreurs.password}>
          <FormInput
            {...clavier.champ('password', { onSubmitEditing: seConnecter })}
            value={motDePasse}
            onChangeText={(v) => {
              setMotDePasse(v);
              if (erreurs.password) setErreurs((p) => ({ ...p, password: undefined }));
            }}
            placeholder={tr('Votre mot de passe', 'Your password')}
            leftIcon="lock-closed-outline"
            rightIcon={visible ? 'eye-off-outline' : 'eye-outline'}
            onRightIconPress={() => setVisible((v) => !v)}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoComplete="password"
            error={erreurs.password}
            testID="champ-mot-de-passe"
          />
        </FormField>
        <Pressable
          hitSlop={8}
          style={s.oubli}
          accessibilityRole="link"
          onPress={() =>
            router.push(lienEcran('/compte/mot-de-passe', identifiant.includes('@') ? { email: identifiant.trim() } : {}))
          }
        >
          <Text style={s.lien}>{tr('Mot de passe oublié ?', 'Forgot password?')}</Text>
        </Pressable>

        <FormButton
          title={tr('Se connecter', 'Sign in')}
          icon="log-in-outline"
          onPress={seConnecter}
          loading={envoi}
          style={s.bouton}
          testID="bouton-se-connecter"
        />
        <View style={s.separateur}>
          <View style={s.trait} />
          <Text style={s.separateurTexte}>{tr('ou', 'or')}</Text>
          <View style={s.trait} />
        </View>
        <FormButton
          title={tr('Créer un compte', 'Create an account')}
          variant="secondary"
          icon="person-add-outline"
          onPress={() => router.push('/compte/inscription' as Href)}
          disabled={envoi}
          testID="bouton-creer-compte"
        />
      </FormSection>

      <View style={s.avantages}>
        <Text style={s.avantagesTitre}>{tr('Votre compte gratuit vous permet de :', 'Your free account lets you:')}</Text>
        {AVANTAGES.map((a) => (
          <View key={a.icone} style={s.avantage}>
            <Ionicons name={a.icone} size={18} color={COULEURS_COMPTE.primaire} />
            <Text style={s.avantageTexte}>{tr(a.fr, a.en)}</Text>
          </View>
        ))}
      </View>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  langue: { alignSelf: 'flex-start' },
  intro: { alignItems: 'center', marginBottom: 18 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COULEURS_COMPTE.primaire,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  titre: { fontSize: 22, fontWeight: '800', color: FORM_COLORS.text },
  sousTitre: { fontSize: 13.5, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 4, lineHeight: 19, paddingHorizontal: 12 },
  oubli: { alignSelf: 'flex-end', marginTop: -4, marginBottom: 6 },
  lien: { color: COULEURS_COMPTE.primaire, fontWeight: '700', fontSize: 13.5 },
  bouton: { alignSelf: 'stretch', marginTop: 14 },
  separateur: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  trait: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: FORM_COLORS.border },
  separateurTexte: { fontSize: 12.5, color: FORM_COLORS.muted, fontWeight: '600' },
  avantages: { backgroundColor: COULEURS_COMPTE.primairePale, borderRadius: 14, padding: 14, gap: 10 },
  avantagesTitre: { fontSize: 13.5, fontWeight: '700', color: FORM_COLORS.text },
  avantage: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avantageTexte: { flex: 1, fontSize: 13, color: FORM_COLORS.label, lineHeight: 18 },
});
