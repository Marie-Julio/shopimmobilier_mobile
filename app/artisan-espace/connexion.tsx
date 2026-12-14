import { decrireErreur } from '@/components/artisan-espace/erreurs';
import { ChampMotDePasse } from '@/components/artisan-espace/formulaire';
import { FORM_COLORS, FormButton, FormField, FormInput, FormLink, FormScreen } from '@/components/form';
import useAuth, { estRoleArtisan, roleDepuisToken } from '@/hooks/useAuth';
import { oublierVerificationArtisan } from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { connexion, invaliderToken } from '@/services/artisanEspace';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function ConnexionArtisan() {
  const router = useRouter();
  const { tr } = useLangue();
  const { login } = useAuth();
  const params = useLocalSearchParams<{ identifiant?: string }>();
  const [identifiant, setIdentifiant] = useState(params.identifiant ?? '');
  const [motDePasse, setMotDePasse] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreurs, setErreurs] = useState<{ identifiant?: string; password?: string }>({});
  const clavier = useFormulaireClavier(['identifiant', 'password']);

  // Retour depuis « Mot de passe oublié » : l'e-mail utilisé est pré-rempli.
  useEffect(() => {
    if (params.identifiant) setIdentifiant(params.identifiant);
  }, [params.identifiant]);

  const seConnecter = async () => {
    const e: typeof erreurs = {};
    if (!identifiant.trim()) {
      e.identifiant = tr('Saisissez votre e-mail ou votre numéro de téléphone.', 'Enter your email or phone number.');
    }
    if (!motDePasse) e.password = tr('Saisissez votre mot de passe.', 'Enter your password.');
    setErreurs(e);
    if (Object.keys(e).length) return;

    setChargement(true);
    try {
      const res = await connexion(identifiant, motDePasse);
      const corps = res.data;

      if (res.status < 400 && corps?.error === 0 && corps.token?.access_token) {
        const token = corps.token.access_token;
        const role = corps.role ?? corps.user?.role ?? roleDepuisToken(token);

        // L'espace artisan refuse les autres comptes : le token n'est pas enregistré
        // (la session éventuellement ouverte dans un autre espace reste intacte).
        if (!estRoleArtisan(role)) {
          invaliderToken(token);
          setMotDePasse('');
          showAlert(
            tr("Ce compte n'est pas un compte artisan", 'This is not an artisan account'),
            tr(
              "Ces identifiants sont corrects, mais ils correspondent à un autre type de compte. Créez gratuitement un compte artisan pour accéder à cet espace.",
              'These credentials are correct, but they belong to another type of account. Create a free artisan account to access this area.'
            )
          );
          return;
        }

        await login(token, role);
        oublierVerificationArtisan();
        // Le tableau de bord devient la base de la pile de l'espace (pas de retour vers l'accueil / la connexion).
        if (router.canDismiss()) router.dismissAll();
        router.replace('/artisan-espace/dashboard');
        return;
      }

      if (corps?.error === 2) {
        showAlert(
          tr('Compte non activé', 'Account not activated'),
          corps.message ||
            tr(
              "Votre compte n'est pas encore activé. Vérifiez vos e-mails pour l'activer.",
              'Your account is not activated yet. Check your emails to activate it.'
            )
        );
      } else if (corps?.error === 3) {
        showAlert(
          tr('Compte suspendu', 'Account suspended'),
          corps.message ||
            tr(
              'Votre compte est suspendu. Contactez Shop Immobilier pour plus d’informations.',
              'Your account is suspended. Contact Shop Immobilier for more information.'
            )
        );
      } else if (res.status === 401) {
        setErreurs({ password: tr('Identifiant ou mot de passe incorrect.', 'Incorrect username or password.') });
      } else {
        showAlert(
          tr('Connexion refusée', 'Sign-in refused'),
          corps?.message ||
            tr("Nous n'avons pas pu vous connecter avec ces identifiants.", 'We could not sign you in with these credentials.')
        );
      }
    } catch (err) {
      const { titre, message } = decrireErreur(err, tr('Connexion impossible', 'Unable to sign in'));
      showAlert(titre, message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <FormScreen
      title={tr('Connexion', 'Sign in')}
      subtitle={tr('Espace artisan', 'Artisan area')}
      headerVariant="hero"
      variant="espace"
      leftIcon="back"
      fallbackHref="/artisan-espace"
      scrollViewProps={clavier.propsScrollView}
    >
      <View style={s.icone}>
        <Ionicons name="construct" size={30} color={FORM_COLORS.accent} />
      </View>
      <Text style={s.titre}>{tr('Content de vous revoir', 'Welcome back')}</Text>
      <Text style={s.sousTitre}>
        {tr(
          'Connectez-vous pour gérer votre profil, vos réalisations, vos avis et les demandes de vos clients.',
          'Sign in to manage your profile, your projects, your reviews and your clients’ requests.'
        )}
      </Text>

      <FormField label={tr('E-mail ou téléphone', 'Email or phone')} error={erreurs.identifiant}>
        <FormInput
          {...clavier.champ('identifiant')}
          value={identifiant}
          onChangeText={(v) => {
            setIdentifiant(v);
            if (erreurs.identifiant) setErreurs((p) => ({ ...p, identifiant: undefined }));
          }}
          leftIcon="person-outline"
          placeholder={tr('ex : mamadou@gmail.com ou 620 00 00 00', 'e.g. mamadou@gmail.com or 620 00 00 00')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          error={!!erreurs.identifiant}
          accessibilityLabel={tr('E-mail ou téléphone', 'Email or phone')}
          testID="champ-identifiant"
        />
      </FormField>
      <FormField label={tr('Mot de passe', 'Password')} error={erreurs.password}>
        <ChampMotDePasse
          {...clavier.champ('password', { onSubmitEditing: seConnecter })}
          value={motDePasse}
          onChangeText={(v) => {
            setMotDePasse(v);
            if (erreurs.password) setErreurs((p) => ({ ...p, password: undefined }));
          }}
          placeholder={tr('Votre mot de passe', 'Your password')}
          autoComplete="password"
          error={!!erreurs.password}
          accessibilityLabel={tr('Mot de passe', 'Password')}
          testID="champ-mot-de-passe"
        />
      </FormField>

      <FormButton
        title={tr('Me connecter', 'Sign in')}
        icon="log-in-outline"
        onPress={seConnecter}
        loading={chargement}
        style={s.bouton}
        testID="bouton-se-connecter"
      />

      <View style={s.oubli}>
        <FormLink
          label={tr('Mot de passe oublié ?', 'Forgot password?')}
          icon="key-outline"
          color={FORM_COLORS.info}
          onPress={() =>
            router.push({
              pathname: '/artisan-espace/mot-de-passe',
              params: identifiant.includes('@') ? { email: identifiant.trim() } : {},
            })
          }
        />
      </View>

      <Pressable style={s.bas} onPress={() => router.replace('/artisan-espace/inscription')} accessibilityRole="button">
        <Text style={s.basTexte}>
          {tr('Pas encore de compte ? ', 'No account yet? ')}
          <Text style={s.lien}>{tr('Créer mon compte artisan (gratuit)', 'Create my artisan account (free)')}</Text>
        </Text>
      </Pressable>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  icone: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 4,
  },
  titre: { fontSize: 22, fontWeight: '700', color: FORM_COLORS.text, textAlign: 'center', marginTop: 14 },
  sousTitre: { fontSize: 14, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 6, marginBottom: 24, lineHeight: 20 },
  bouton: { marginTop: -4 },
  oubli: { alignItems: 'center', marginTop: 12 },
  bas: {
    marginTop: 18,
    paddingTop: 20,
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: FORM_COLORS.divider,
  },
  basTexte: { color: FORM_COLORS.muted, fontSize: 14, textAlign: 'center' },
  lien: { color: FORM_COLORS.info, fontWeight: '700' },
});
