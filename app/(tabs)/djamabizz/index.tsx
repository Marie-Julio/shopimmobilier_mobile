import LangueSelecteur from '@/components/LangueSelecteur';
import {
  FORM_COLORS,
  FormButton,
  FormField,
  FormInput,
  FormLink,
  FormRow,
  FormScreen,
  FormStepper,
} from '@/components/form';
import useAuth, { estRoleDjamabizz, roleDepuisToken } from '@/hooks/useAuth';
import { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { postResource } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  BackHandler,
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type View_ = 'choice' | 'login' | 'register' | 'code' | 'forgot' | 'forgotCode' | 'forgotNew';
type VueFormulaire = Exclude<View_, 'choice'>;
type IconName = keyof typeof Ionicons.glyphMap;
type Texte = { fr: string; en: string };

const IMAGE_HERO = require('../../../assets/images/djamabizz.jpeg');
const LOGO = require('../../../assets/images/djb.png');

const ETAPES_INSCRIPTION: Texte[] = [
  { fr: 'Vos informations', en: 'Your details' },
  { fr: 'Vérification', en: 'Verification' },
];
const ETAPES_OUBLI: Texte[] = [
  { fr: 'Adresse e-mail', en: 'Email address' },
  { fr: 'Code reçu', en: 'Code received' },
  { fr: 'Nouveau mot de passe', en: 'New password' },
];
const TITRE_INSCRIPTION: Texte = { fr: 'Inscription', en: 'Sign up' };
const TITRE_OUBLI: Texte = { fr: 'Mot de passe oublié', en: 'Forgot password' };

// Titre de l'en-tête, vue précédente (bouton ‹ et « retour » Android) et
// étapes du parcours pour chaque formulaire.
const ECRANS: Record<VueFormulaire, { titre: Texte; retour: View_; etapes?: Texte[]; etape?: number }> = {
  login: { titre: { fr: 'Connexion', en: 'Sign in' }, retour: 'choice' },
  register: { titre: TITRE_INSCRIPTION, retour: 'choice', etapes: ETAPES_INSCRIPTION, etape: 0 },
  code: { titre: TITRE_INSCRIPTION, retour: 'register', etapes: ETAPES_INSCRIPTION, etape: 1 },
  forgot: { titre: TITRE_OUBLI, retour: 'login', etapes: ETAPES_OUBLI, etape: 0 },
  forgotCode: { titre: TITRE_OUBLI, retour: 'forgot', etapes: ETAPES_OUBLI, etape: 1 },
  forgotNew: { titre: TITRE_OUBLI, retour: 'login', etapes: ETAPES_OUBLI, etape: 2 },
};

// ----------------------------------------------------------------------
// IMPORTANT : les petits composants d'affichage sont définis EN DEHORS de
// DjamaBizzAuth. S'ils étaient définis à l'intérieur, ils seraient recréés
// à chaque render du parent (à chaque frappe).
// ----------------------------------------------------------------------

/** Pastille ronde (logo ou icône), titre et texte d'accueil, comme la connexion de l'espace artisan. */
function Intro({ icone, logo, titre, children }: { icone?: IconName; logo?: boolean; titre: string; children?: ReactNode }) {
  return (
    <View style={s.intro}>
      <View style={s.introIcone}>
        {logo ? (
          <Image source={LOGO} style={s.introLogo} resizeMode="contain" />
        ) : icone ? (
          <Ionicons name={icone} size={30} color={FORM_COLORS.info} />
        ) : null}
      </View>
      <Text style={s.introTitre}>{titre}</Text>
      {children ? <Text style={s.introTexte}>{children}</Text> : null}
    </View>
  );
}

/** Lien centré sous le bouton principal ; `separe` trace le trait qui le précède. */
function Lien({ onPress, disabled, children, separe }: { onPress: () => void; disabled?: boolean; children: ReactNode; separe?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [s.lien, separe && s.lienSepare, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.switchText}>{children}</Text>
    </Pressable>
  );
}

// ----------------------------------------------------------------------
// Aide à la lecture des erreurs réseau / serveur pour donner un message
// précis à l'utilisateur plutôt qu'un "Erreur" générique.
// Les textes sont traduits au moment de l'appel (trad), dans la langue choisie.
// ----------------------------------------------------------------------
function describeError(e: any, fallbackTitle: string): { title: string; message: string } {
  // Pas de réponse du tout => problème réseau (pas de connexion, mauvaise URL API, serveur injoignable)
  if (!e?.response) {
    if (e?.message?.includes('Network')) {
      return {
        title: trad('Pas de connexion', 'No connection'),
        message: trad(
          "Impossible de joindre le serveur. Vérifiez votre connexion internet et réessayez.",
          'Unable to reach the server. Check your internet connection and try again.'
        ),
      };
    }
    return {
      title: trad('Serveur injoignable', 'Server unreachable'),
      message: trad(
        "Le serveur ne répond pas actuellement. Réessayez dans quelques instants.",
        'The server is not responding right now. Please try again in a moment.'
      ),
    };
  }

  const status = e.response.status;
  const serverMsg = e.response.data?.message;

  if (status === 401) {
    return {
      title: trad('Identifiants incorrects', 'Incorrect credentials'),
      message: serverMsg || trad("L'email ou le mot de passe est incorrect.", 'The email or password is incorrect.'),
    };
  }
  if (status === 422) {
    return {
      title: trad('Champs invalides', 'Invalid fields'),
      message: serverMsg || trad("Certaines informations saisies ne sont pas valides.", 'Some of the information entered is not valid.'),
    };
  }
  if (status === 404) {
    return {
      title: trad('Compte introuvable', 'Account not found'),
      message: serverMsg || trad("Aucun compte ne correspond à ces informations.", 'No account matches these details.'),
    };
  }
  if (status === 403) {
    return {
      title: trad('Accès refusé', 'Access denied'),
      message: serverMsg || trad("Ce compte n'est pas autorisé à se connecter.", 'This account is not allowed to sign in.'),
    };
  }
  if (status === 429) {
    // Deux sources possibles : nos propres messages (déjà dans la langue de
    // l'utilisateur, envoyée dans Accept-Language) ou la limite de débit
    // Laravel (« Too Many Attempts. », toujours en anglais).
    const messagePropre = serverMsg && serverMsg !== 'Too Many Attempts.';
    return {
      title: trad('Trop de tentatives', 'Too many attempts'),
      message: messagePropre
        ? serverMsg
        : trad('Trop de tentatives. Patientez une minute puis réessayez.', 'Too many attempts. Please wait a minute and try again.'),
    };
  }
  if (status >= 500) {
    return {
      title: trad('Problème serveur', 'Server problem'),
      message: trad("Une erreur est survenue côté serveur. Réessayez plus tard.", 'A server error occurred. Please try again later.'),
    };
  }
  return { title: fallbackTitle, message: serverMsg || trad("Une erreur inattendue est survenue.", 'An unexpected error occurred.') };
}

export default function DjamaBizzAuth() {
  const router = useRouter();
  const auth = useAuth();
  const { tr, langue } = useLangue();
  const insets = useSafeAreaInsets();
  // Barre d'état claire sur la photo de l'accueil, uniquement pendant que l'onglet est affiché.
  const actif = useIsFocused();
  const onglets = useEspaceOngletsDjamabizz();
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(params.view === 'login' ? 'login' : 'choice');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showPwd2, setShowPwd2] = useState(false);

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({
    prenom: '', nom: '', email: '', telephone: '',
    password: '', password_confirmation: '', typeCompte: 'djamabizz',
  });
  const [code, setCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // ── Mot de passe oublié (flux par code à 6 chiffres) ──────────────────
  // Distinct du web (lien cliquable + page /forget/:token) : sur mobile un
  // lien e-mail ouvrirait le navigateur, pas l'application. L'utilisateur
  // reçoit donc un code qu'il saisit directement dans l'app.
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [newPwd, setNewPwd] = useState({ password: '', password_confirmation: '' });

  // Confort de saisie, vue par vue : « Entrée » enchaîne les champs du
  // formulaire affiché, et referme le clavier sur le dernier.
  // Une seule suite pour tout l'écran : les noms sont préfixés par vue, car
  // « email » ou « password » existent dans plusieurs formulaires. Un seul
  // hook = une seule zone de défilement à brancher, donc la remontée du champ
  // fonctionne dans toutes les vues.
  const clavier = useFormulaireClavier([
    'connexion_email', 'connexion_password',
    'inscription_prenom', 'inscription_nom', 'inscription_email',
    'inscription_telephone', 'inscription_password', 'inscription_password_confirmation',
    'code_inscription',
    'oubli_email',
    'oubli_code',
    'oubli_password', 'oubli_password_confirmation',
  ]);
  const { revenirEnHaut } = clavier;

  // Reprise de session : on ne renvoie vers le tableau de bord QUE si le token
  // déjà présent appartient à un compte djamabizz. Un token d'un autre rôle
  // (client, agent, admin) — par exemple hérité d'une ancienne version de
  // l'app — est effacé immédiatement et l'utilisateur reste sur l'écran de
  // connexion.
  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem('token');
      if (!token) return;

      const { autorise, raison } = await auth.verifierRoleDjamabizz();
      if (autorise) {
        router.replace('/djamabizz/dashboard');
        return;
      }

      await auth.clearSession();
      if (raison === 'role') {
        showAlert(
          trad('Accès réservé', 'Restricted access'),
          trad(
            "Le compte enregistré sur cet appareil n'est pas un compte DjamaBizz. Il a été déconnecté.",
            'The account saved on this device is not a DjamaBizz account. It has been signed out.'
          )
        );
        setView('login');
      }
    })();
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Chaque formulaire s'ouvre en haut de page.
  useEffect(() => {
    revenirEnHaut();
  }, [view, revenirEnHaut]);

  // Bouton « retour » d'Android : même effet que le bouton ‹ de l'en-tête.
  useFocusEffect(
    useCallback(() => {
      if (view === 'choice') return undefined;
      const precedente = ECRANS[view].retour;
      const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
        setView(precedente);
        return true;
      });
      return () => abonnement.remove();
    }, [view])
  );

  const handleLogin = async () => {
    if (!loginData.email || !loginData.password) {
      showAlert(
        tr('Champs manquants', 'Missing fields'),
        tr('Merci de renseigner votre email et votre mot de passe.', 'Please enter your email and password.')
      );
      return;
    }
    setLoading(true);
    try {
      const res = await postResource('login', loginData);
      if (res?.data?.error === 0) {
        const accessToken = res.data.token.access_token;

        // ── Filtrage par rôle ────────────────────────────────────────────
        // Cet espace n'accepte QUE les comptes djamabizz. Le rôle est lu
        // depuis la réponse de `/login` et, à défaut, depuis le claim `role`
        // du JWT. Le token n'est jamais enregistré si le compte est refusé :
        // l'utilisateur n'est donc à aucun moment « connecté ».
        const role = res.data?.role ?? roleDepuisToken(accessToken);

        if (!estRoleDjamabizz(role)) {
          await auth.clearSession();
          showAlert(
            tr('Accès réservé aux comptes DjamaBizz', 'Reserved for DjamaBizz accounts'),
            tr(
              "Ce compte existe bien, mais il n'est pas un compte DjamaBizz. Créez un compte DjamaBizz pour accéder à cet espace.",
              'This account exists, but it is not a DjamaBizz account. Create a DjamaBizz account to access this area.'
            )
          );
          setLoginData((p) => ({ ...p, password: '' }));
          return;
        }

        await auth.login(accessToken, role);
        router.replace('/djamabizz/dashboard');
      } else {
        showAlert(
          tr('Connexion refusée', 'Sign-in refused'),
          res?.data?.message || tr("Nous n'avons pas pu vous connecter avec ces identifiants.", "We couldn't sign you in with these credentials.")
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Connexion impossible', 'Unable to sign in'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!registerData.prenom || !registerData.nom || !registerData.email || !registerData.telephone) {
      showAlert(
        tr('Informations incomplètes', 'Incomplete details'),
        tr('Merci de remplir tous les champs du formulaire.', 'Please fill in all the fields of the form.')
      );
      return;
    }
    if (!registerData.password || !registerData.password_confirmation) {
      showAlert(
        tr('Mot de passe requis', 'Password required'),
        tr('Merci de renseigner et confirmer votre mot de passe.', 'Please enter and confirm your password.')
      );
      return;
    }
    if (registerData.password !== registerData.password_confirmation) {
      showAlert(
        tr('Mots de passe différents', "Passwords don't match"),
        tr('Les deux mots de passe saisis ne correspondent pas.', 'The two passwords entered do not match.')
      );
      return;
    }
    if (registerData.password.length < 6) {
      showAlert(
        tr('Mot de passe trop court', 'Password too short'),
        tr('Choisissez un mot de passe d\'au moins 6 caractères.', 'Choose a password with at least 6 characters.')
      );
      return;
    }
    setLoading(true);
    try {
      // Inscription mobile simplifiée : on envoie un code à 6 chiffres par
      // email, l'utilisateur le saisit à l'écran suivant pour créer et
      // activer son compte directement (pas de lien à cliquer).
      const res = await postResource('mobile/register/request-code', registerData);
      if (res?.data?.error === 0) {
        setCode('');
        setResendCooldown(60);
        setView('code');
      } else {
        showAlert(
          tr("Inscription refusée", 'Sign-up refused'),
          res?.data?.message || tr("Cette inscription n'a pas pu aboutir. Vérifiez vos informations.", 'This sign-up could not be completed. Please check your details.')
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Inscription impossible', 'Unable to sign up'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code || code.length !== 6) {
      showAlert(
        tr('Code incomplet', 'Incomplete code'),
        tr('Merci de saisir le code à 6 chiffres reçu par email.', 'Please enter the 6-digit code you received by email.')
      );
      return;
    }
    setLoading(true);
    try {
      const res = await postResource('mobile/register/verify-code', {
        email: registerData.email,
        code,
      });
      if (res?.data?.error === 0) {
        const accessToken = res.data.token.access_token;
        // L'inscription depuis cet écran crée toujours un compte djamabizz
        // (`typeCompte: 'djamabizz'`), mais on enregistre le rôle réellement
        // renvoyé plutôt que de le supposer.
        await auth.login(accessToken, res.data?.role ?? roleDepuisToken(accessToken));
        router.replace('/djamabizz/dashboard');
      } else {
        showAlert(
          tr('Code invalide', 'Invalid code'),
          res?.data?.message || tr("Ce code n'est pas valide. Vérifiez ou demandez-en un nouveau.", 'This code is not valid. Check it or request a new one.')
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Vérification impossible', 'Unable to verify'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    try {
      const res = await postResource('mobile/register/resend-code', { email: registerData.email });
      if (res?.data?.error === 0) {
        setResendCooldown(60);
        showAlert(
          tr('Code renvoyé', 'Code resent'),
          tr('Un nouveau code vient d\'être envoyé à votre adresse email.', 'A new code has just been sent to your email address.')
        );
      } else {
        showAlert(
          tr('Erreur', 'Error'),
          res?.data?.message || tr("Impossible de renvoyer un code pour le moment.", 'Unable to resend a code right now.')
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Erreur', 'Error'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

  /** Étape 1 : demande d'envoi du code (sert aussi au « renvoyer le code »). */
  const handleForgotRequest = async (renvoi = false) => {
    if (!emailValide(forgotEmail)) {
      showAlert(
        tr('Email invalide', 'Invalid email'),
        tr('Merci de saisir l\'adresse e-mail de votre compte.', "Please enter your account's email address.")
      );
      return;
    }
    if (renvoi && resendCooldown > 0) return;
    setLoading(true);
    try {
      const res = await postResource('mobile/password/request-code', { email: forgotEmail.trim() });
      if (res?.data?.error === 0) {
        setResendCooldown(60);
        if (renvoi) {
          showAlert(
            tr('Code renvoyé', 'Code resent'),
            tr('Un nouveau code vient d\'être envoyé à votre adresse e-mail.', 'A new code has just been sent to your email address.')
          );
        } else {
          setForgotCode('');
          setView('forgotCode');
        }
      } else {
        showAlert(
          tr('Envoi impossible', 'Unable to send'),
          res?.data?.message || tr("Impossible d'envoyer le code pour le moment.", 'Unable to send the code right now.')
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Envoi impossible', 'Unable to send'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  /** Étape 2 : vérification du code AVANT de demander le nouveau mot de passe. */
  const handleForgotVerify = async () => {
    if (forgotCode.length !== 6) {
      showAlert(
        tr('Code incomplet', 'Incomplete code'),
        tr('Merci de saisir le code à 6 chiffres reçu par e-mail.', 'Please enter the 6-digit code you received by email.')
      );
      return;
    }
    setLoading(true);
    try {
      const res = await postResource('mobile/password/verify-code', {
        email: forgotEmail.trim(),
        code: forgotCode,
      });
      if (res?.data?.error === 0) {
        setNewPwd({ password: '', password_confirmation: '' });
        setView('forgotNew');
      } else {
        showAlert(
          tr('Code invalide', 'Invalid code'),
          res?.data?.message || tr('Ce code est invalide ou a expiré.', 'This code is invalid or has expired.')
        );
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Vérification impossible', 'Unable to verify'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  /** Étape 3 : enregistrement du nouveau mot de passe. */
  const handleForgotReset = async () => {
    if (newPwd.password.length < 6) {
      showAlert(
        tr('Mot de passe trop court', 'Password too short'),
        tr('Choisissez un mot de passe d\'au moins 6 caractères.', 'Choose a password with at least 6 characters.')
      );
      return;
    }
    if (newPwd.password !== newPwd.password_confirmation) {
      showAlert(
        tr('Mots de passe différents', "Passwords don't match"),
        tr('Les deux mots de passe saisis ne correspondent pas.', 'The two passwords entered do not match.')
      );
      return;
    }
    setLoading(true);
    try {
      const res = await postResource('mobile/password/reset', {
        email: forgotEmail.trim(),
        code: forgotCode,
        password: newPwd.password,
        password_confirmation: newPwd.password_confirmation,
      });
      if (res?.data?.error === 0) {
        setLoginData({ email: forgotEmail.trim(), password: '' });
        setForgotCode('');
        setNewPwd({ password: '', password_confirmation: '' });
        showAlert(
          tr('Mot de passe modifié', 'Password changed'),
          tr('Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.', 'You can now sign in with your new password.')
        );
        setView('login');
      } else {
        const details = res?.data?.errors
          ? Object.values(res.data.errors as Record<string, string[]>).flat().join('\n')
          : res?.data?.message;
        showAlert(tr('Échec', 'Failed'), details || tr('Impossible de modifier le mot de passe.', 'Unable to change the password.'));
        // Code expiré entre-temps : on renvoie l'utilisateur à la saisie du code.
        if (res?.data?.code_invalide) setView('forgotCode');
      }
    } catch (e) {
      const { title, message } = describeError(e, tr('Échec', 'Failed'));
      showAlert(title, message);
    } finally {
      setLoading(false);
    }
  };

  // ── Accueil : choix entre connexion et inscription ──────────────────────
  if (view === 'choice') {
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} style={s.container}>
        {actif && <StatusBar style="light" />}
        <ImageBackground source={IMAGE_HERO} style={s.hero} imageStyle={s.heroImg}>
          <LinearGradient colors={['rgba(6,84,131,0.4)', 'rgba(4,58,91,0.92)']} style={s.heroOverlay}>
            <View style={[s.heroLangue, { top: insets.top + 10 }]}>
              <LangueSelecteur />
            </View>
            <Text style={s.heroTitle}>DjamaBizz</Text>
            <Text style={s.heroSubtitle}>
              {tr(
                'Diffusez vos annonces et développez vos revenus, où que vous soyez.',
                'Share your listings and grow your income, wherever you are.'
              )}
            </Text>
          </LinearGradient>
        </ImageBackground>

        <View style={s.card}>
          <View style={{ alignItems: 'center' }}>
            <View style={[s.iconCircle, { overflow: 'hidden' }]}>
              <View style={{ width: 120, height: 120, borderRadius: 25, overflow: 'hidden' }}>
                <Image
                  source={LOGO}
                  style={{ width: 120, height: 120, borderRadius: 25 }}
                  resizeMode="contain"
                />
              </View>
            </View>
            <Text style={s.cardTitle}>{tr('Bienvenue sur DjamaBizz', 'Welcome to DjamaBizz')}</Text>
            <Text style={s.cardSub}>
              {tr(
                'Accédez à votre espace ou créez un compte en quelques secondes.',
                'Access your space or create an account in seconds.'
              )}
            </Text>

            <TouchableOpacity style={s.fullWidthBtnWrap} activeOpacity={0.85} onPress={() => setView('login')}>
              <LinearGradient colors={['#0a6ba8', '#053f60']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.primaryBtn}>
                <Ionicons name="log-in-outline" size={20} color="#fff" />
                <Text style={s.primaryBtnText}>{tr("J'ai déjà un compte", 'I already have an account')}</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={s.outlineBtn} activeOpacity={0.85} onPress={() => setView('register')}>
              <Ionicons name="person-add-outline" size={20} color="#0a6ba8" />
              <Text style={s.outlineBtnText}>{tr("Je m'inscris", 'Sign up')}</Text>
            </TouchableOpacity>

            <View style={s.secureRow}>
              <Ionicons name="shield-checkmark-outline" size={14} color="#94a3b8" />
              <Text style={s.secureText}>
                {tr('Vos données restent confidentielles et protégées', 'Your data stays private and protected')}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ── Formulaires : connexion, inscription, code, mot de passe oublié ─────
  // En-tête photo « hero » (comme la connexion de l'espace artisan) et bouton
  // principal placé juste sous les champs, et non fixé en bas de l'écran.
  const ecran = ECRANS[view];
  const texte = (t: Texte) => t[langue];
  const action: { titre: string; icone: IconName; onPress: () => void } = {
    login: { titre: tr('Me connecter', 'Sign in'), icone: 'log-in-outline' as IconName, onPress: handleLogin },
    register: { titre: tr('Valider mon inscription', 'Create my account'), icone: 'person-add-outline' as IconName, onPress: handleRegister },
    code: { titre: tr('Valider le code', 'Confirm code'), icone: 'checkmark-circle-outline' as IconName, onPress: handleVerifyCode },
    forgot: { titre: tr('Recevoir le code', 'Send me the code'), icone: 'send-outline' as IconName, onPress: () => handleForgotRequest(false) },
    forgotCode: { titre: tr('Vérifier le code', 'Verify code'), icone: 'checkmark-circle-outline' as IconName, onPress: handleForgotVerify },
    forgotNew: { titre: tr('Enregistrer', 'Save'), icone: 'save-outline' as IconName, onPress: handleForgotReset },
  }[view];

  const oeil = (visible: boolean): IconName => (visible ? 'eye-outline' : 'eye-off-outline');

  const boutonPrincipal = (
    <FormButton
      title={action.titre}
      icon={action.icone}
      onPress={action.onPress}
      loading={loading}
      style={s.bouton}
      testID={`djamabizz-${view}-valider`}
    />
  );

  // « Renvoyer le code » (inscription et mot de passe oublié), avec compte à rebours.
  const texteRenvoi =
    resendCooldown > 0 ? (
      <>{tr(`Renvoyer le code dans ${resendCooldown}s`, `Resend the code in ${resendCooldown}s`)}</>
    ) : (
      <>
        {tr("Vous n'avez rien reçu ? ", "Didn't receive anything? ")}
        <Text style={s.switchLink}>{tr('Renvoyer le code', 'Resend the code')}</Text>
      </>
    );

  const placeholderEmail = tr('ex : awa.diallo@gmail.com', 'e.g. awa.diallo@gmail.com');

  return (
    <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
      <FormScreen
        title={texte(ecran.titre)}
        subtitle="DjamaBizz"
        headerVariant="hero"
        heroImage={IMAGE_HERO}
        variant="espace"
        leftIcon="back"
        onLeftPress={() => setView(ecran.retour)}
        headerExtra={
          ecran.etapes ? <FormStepper steps={ecran.etapes.map(texte)} current={ecran.etape ?? 0} /> : undefined
        }
        scrollViewProps={clavier.propsScrollView}
      >
        <View style={s.langue}>
          <LangueSelecteur variante="sombre" />
        </View>

        {view === 'login' && (
          <View>
            <Intro logo titre={tr('Content de vous revoir', 'Welcome back')}>
              {tr('Entrez vos identifiants pour accéder à votre compte.', 'Enter your credentials to access your account.')}
            </Intro>

            <FormField label={tr('Adresse e-mail', 'Email address')}>
              <FormInput
                {...clavier.champ('connexion_email')}
                leftIcon="mail-outline"
                placeholder={placeholderEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                value={loginData.email}
                onChangeText={(v) => setLoginData((p) => ({ ...p, email: v }))}
              />
            </FormField>
            <FormField label={tr('Mot de passe', 'Password')}>
              <FormInput
                {...clavier.champ('connexion_password')}
                leftIcon="lock-closed-outline"
                placeholder={tr('Saisissez votre mot de passe', 'Enter your password')}
                secureTextEntry={!showPwd}
                rightIcon={oeil(showPwd)}
                onRightIconPress={() => setShowPwd((v) => !v)}
                value={loginData.password}
                onChangeText={(v) => setLoginData((p) => ({ ...p, password: v }))}
              />
            </FormField>

            <View style={s.oubli}>
              <FormLink
                label={tr('Mot de passe oublié ?', 'Forgot password?')}
                icon="key-outline"
                color={FORM_COLORS.info}
                onPress={() => { setForgotEmail(loginData.email); setView('forgot'); }}
              />
            </View>

            {boutonPrincipal}

            <Lien separe onPress={() => setView('register')}>
              {tr('Pas encore de compte ? ', "Don't have an account yet? ")}
              <Text style={s.switchLink}>{tr("S'inscrire", 'Sign up')}</Text>
            </Lien>
          </View>
        )}

        {view === 'register' && (
          <View>
            <Intro logo titre={tr('Créer votre compte agent', 'Create your agent account')}>
              {tr('Quelques informations suffisent pour démarrer.', 'A few details are all it takes to get started.')}
            </Intro>

            <FormRow>
              <FormField label={tr('Prénom', 'First name')} style={{ flex: 1 }}>
                <FormInput
                  {...clavier.champ('inscription_prenom')}
                  placeholder={tr('ex : Awa', 'e.g. Awa')}
                  value={registerData.prenom}
                  onChangeText={(v) => setRegisterData((p) => ({ ...p, prenom: v }))}
                />
              </FormField>
              <FormField label={tr('Nom', 'Last name')} style={{ flex: 1 }}>
                <FormInput
                  {...clavier.champ('inscription_nom')}
                  placeholder={tr('ex : Diallo', 'e.g. Diallo')}
                  value={registerData.nom}
                  onChangeText={(v) => setRegisterData((p) => ({ ...p, nom: v }))}
                />
              </FormField>
            </FormRow>
            <FormField label={tr('Adresse e-mail', 'Email address')}>
              <FormInput
                {...clavier.champ('inscription_email')}
                leftIcon="mail-outline"
                placeholder={placeholderEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                value={registerData.email}
                onChangeText={(v) => setRegisterData((p) => ({ ...p, email: v }))}
              />
            </FormField>
            <FormField label={tr('Numéro de téléphone', 'Phone number')}>
              <FormInput
                {...clavier.champ('inscription_telephone')}
                leftIcon="call-outline"
                placeholder={tr('ex : 97 00 00 00', 'e.g. 97 00 00 00')}
                keyboardType="phone-pad"
                value={registerData.telephone}
                onChangeText={(v) => setRegisterData((p) => ({ ...p, telephone: v }))}
              />
            </FormField>
            <FormField label={tr('Mot de passe', 'Password')} hint={tr('6 caractères minimum.', 'At least 6 characters.')}>
              <FormInput
                {...clavier.champ('inscription_password')}
                leftIcon="lock-closed-outline"
                placeholder={tr('6 caractères minimum', 'At least 6 characters')}
                secureTextEntry={!showPwd}
                rightIcon={oeil(showPwd)}
                onRightIconPress={() => setShowPwd((v) => !v)}
                value={registerData.password}
                onChangeText={(v) => setRegisterData((p) => ({ ...p, password: v }))}
              />
            </FormField>
            <FormField label={tr('Confirmez le mot de passe', 'Confirm password')}>
              <FormInput
                {...clavier.champ('inscription_password_confirmation')}
                leftIcon="lock-closed-outline"
                placeholder={tr('Ressaisissez le mot de passe', 'Re-enter the password')}
                secureTextEntry={!showPwd2}
                rightIcon={oeil(showPwd2)}
                onRightIconPress={() => setShowPwd2((v) => !v)}
                value={registerData.password_confirmation}
                onChangeText={(v) => setRegisterData((p) => ({ ...p, password_confirmation: v }))}
              />
            </FormField>

            {boutonPrincipal}

            <Lien separe onPress={() => setView('login')}>
              {tr('Déjà un compte ? ', 'Already have an account? ')}
              <Text style={s.switchLink}>{tr('Me connecter', 'Sign in')}</Text>
            </Lien>
          </View>
        )}

        {view === 'code' && (
          <View>
            <Intro icone="mail-open-outline" titre={tr('Vérifiez votre email', 'Check your email')}>
              {tr('Un code à 6 chiffres a été envoyé à', 'A 6-digit code has been sent to')}{'\n'}
              <Text style={s.gras}>{registerData.email}</Text>{'\n'}
              {tr('Entrez-le ci-dessous pour créer votre compte.', 'Enter it below to create your account.')}
            </Intro>

            <FormField label={tr('Code de vérification', 'Verification code')}>
              <FormInput
                {...clavier.champ('code_inscription')}
                leftIcon="keypad-outline"
                placeholder="123456"
                keyboardType="default"
                value={code}
                onChangeText={(v) => setCode(v.replace(/[^0-9]/g, '').slice(0, 6))}
                style={s.champCode}
              />
            </FormField>

            {boutonPrincipal}

            <Lien onPress={handleResendCode} disabled={resendCooldown > 0 || loading}>
              {texteRenvoi}
            </Lien>

            <Lien separe onPress={() => setView('register')}>
              <Text style={s.switchLink}>{tr('Modifier mes informations', 'Edit my details')}</Text>
            </Lien>
          </View>
        )}

        {view === 'forgot' && (
          <View>
            <Intro icone="key-outline" titre={tr('Mot de passe oublié', 'Forgot password')}>
              {tr(
                "Saisissez l'adresse e-mail de votre compte. Nous vous enverrons un code à 6 chiffres.",
                "Enter your account's email address. We'll send you a 6-digit code."
              )}
            </Intro>

            <FormField label={tr('Adresse e-mail', 'Email address')}>
              <FormInput
                {...clavier.champ('oubli_email')}
                leftIcon="mail-outline"
                placeholder={placeholderEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
            </FormField>

            {boutonPrincipal}

            <Lien separe onPress={() => setView('login')}>
              <Text style={s.switchLink}>{tr('Retour à la connexion', 'Back to sign in')}</Text>
            </Lien>
          </View>
        )}

        {view === 'forgotCode' && (
          <View>
            <Intro icone="mail-open-outline" titre={tr('Saisissez le code', 'Enter the code')}>
              {tr('Si un compte existe pour', 'If an account exists for')}{'\n'}
              <Text style={s.gras}>{forgotEmail}</Text>{'\n'}
              {tr('vous venez de recevoir un code valable 15 minutes.', 'you have just received a code valid for 15 minutes.')}
            </Intro>

            <FormField label={tr('Code reçu par e-mail', 'Code received by email')}>
              <FormInput
                {...clavier.champ('oubli_code')}
                leftIcon="keypad-outline"
                placeholder="123456"
                keyboardType="phone-pad"
                value={forgotCode}
                onChangeText={(v) => setForgotCode(v.replace(/[^0-9]/g, '').slice(0, 6))}
                style={s.champCode}
              />
            </FormField>

            {boutonPrincipal}

            <Lien onPress={() => handleForgotRequest(true)} disabled={resendCooldown > 0 || loading}>
              {texteRenvoi}
            </Lien>

            <Lien separe onPress={() => setView('forgot')}>
              <Text style={s.switchLink}>{tr("Changer d'adresse e-mail", 'Change email address')}</Text>
            </Lien>
          </View>
        )}

        {view === 'forgotNew' && (
          <View>
            <Intro icone="lock-closed-outline" titre={tr('Nouveau mot de passe', 'New password')}>
              {tr("Choisissez un mot de passe d'au moins 6 caractères.", 'Choose a password with at least 6 characters.')}
            </Intro>

            <FormField label={tr('Nouveau mot de passe', 'New password')}>
              <FormInput
                {...clavier.champ('oubli_password')}
                leftIcon="lock-closed-outline"
                placeholder={tr('6 caractères minimum', 'At least 6 characters')}
                secureTextEntry={!showPwd}
                rightIcon={oeil(showPwd)}
                onRightIconPress={() => setShowPwd((v) => !v)}
                value={newPwd.password}
                onChangeText={(v) => setNewPwd((p) => ({ ...p, password: v }))}
              />
            </FormField>
            <FormField label={tr('Confirmez le mot de passe', 'Confirm password')}>
              <FormInput
                {...clavier.champ('oubli_password_confirmation')}
                leftIcon="lock-closed-outline"
                placeholder={tr('Ressaisissez le mot de passe', 'Re-enter the password')}
                secureTextEntry={!showPwd2}
                rightIcon={oeil(showPwd2)}
                onRightIconPress={() => setShowPwd2((v) => !v)}
                value={newPwd.password_confirmation}
                onChangeText={(v) => setNewPwd((p) => ({ ...p, password_confirmation: v }))}
              />
            </FormField>

            {boutonPrincipal}

            <Lien separe onPress={() => setView('login')}>
              <Text style={s.switchLink}>{tr('Annuler', 'Cancel')}</Text>
            </Lien>
          </View>
        )}

        {/* Le contenu reste au-dessus de la barre d'onglets flottante. */}
        <View style={{ height: onglets.espaceContenu }} />
        {clavier.espaceClavier}
      </FormScreen>
    </View>
  );
}

const s = StyleSheet.create({
  // Accueil (choix connexion / inscription)
  container: { flex: 1, backgroundColor: FORM_COLORS.espace },
  hero: { width: '100%', height: 260 },
  heroImg: { borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  heroOverlay: { flex: 1, padding: 26, justifyContent: 'flex-end', borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  heroLangue: { position: 'absolute', right: 22 },
  heroTitle: { fontSize: 36, fontWeight: '900', color: '#fff', marginTop: -10, letterSpacing: 0.4 },
  heroSubtitle: { fontSize: 14.5, color: 'rgba(255,255,255,0.88)', marginTop: 10, marginBottom: 40, lineHeight: 21, maxWidth: '90%' },
  card: {
    backgroundColor: '#fff', borderRadius: 30, margin: 20, marginTop: -28, marginBottom: 100, padding: 26,
    shadowColor: '#0f172a', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  iconCircle: {
    width: 132, height: 132,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a', marginBottom: 6, textAlign: 'center' },
  cardSub: { fontSize: 13.5, color: '#64748b', marginBottom: 18, textAlign: 'center', lineHeight: 20 },
  primaryBtn: {
    borderRadius: 18, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center',
    alignItems: 'center', gap: 8,
    shadowColor: '#065483', shadowOpacity: 0.32, shadowRadius: 12, shadowOffset: { width: 0, height: 8 },
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15.5 },
  fullWidthBtnWrap: { width: '100%', marginTop: 4 },
  outlineBtn: {
    borderWidth: 1.5, borderColor: '#0a6ba8', borderRadius: 18, paddingVertical: 15,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    marginTop: 12, width: '100%', backgroundColor: '#f8fbfe',
  },
  outlineBtnText: { color: '#0a6ba8', fontWeight: '800', fontSize: 15.5 },
  secureRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  secureText: { fontSize: 12, color: '#94a3b8' },

  // Formulaires (même présentation que la connexion de l'espace artisan)
  // Sélecteur « FR | EN » en haut à droite du contenu, à côté de la pastille centrée.
  langue: { alignSelf: 'flex-end', marginBottom: -34, zIndex: 2 },
  intro: { alignItems: 'center', marginBottom: 24 },
  introIcone: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 4,
    shadowColor: FORM_COLORS.primary, shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  introLogo: { width: 52, height: 32 },
  introTitre: { fontSize: 22, fontWeight: '700', color: FORM_COLORS.text, textAlign: 'center', marginTop: 14 },
  introTexte: { fontSize: 14, color: FORM_COLORS.muted, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  gras: { fontWeight: '700', color: FORM_COLORS.text },
  champCode: { letterSpacing: 6, fontSize: 18, fontWeight: '600' },
  oubli: { alignItems: 'flex-end', marginTop: -6, marginBottom: 10 },
  bouton: { alignSelf: 'stretch' },
  lien: { alignSelf: 'center', marginTop: 16 },
  lienSepare: {
    alignSelf: 'stretch', alignItems: 'center', marginTop: 24, paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#cfdbe6',
  },
  switchText: { textAlign: 'center', color: FORM_COLORS.muted, fontSize: 14 },
  switchLink: { color: FORM_COLORS.info, fontWeight: '700', fontSize: 14 },
});
