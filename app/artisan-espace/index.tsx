import { Bandeau, Bouton, Chargement } from '@/components/artisan-espace/ui';
import { COULEURS } from '@/components/artisan-espace/theme';
import LangueSelecteur from '@/components/LangueSelecteur';
import useAuth from '@/hooks/useAuth';
import { oublierVerificationArtisan } from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { listerFamillesMetiers } from '@/services/artisansPublic';
import type { FamilleMetier } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Tr = (fr: string, en: string) => string;

const avantages = (tr: Tr): { icone: keyof typeof Ionicons.glyphMap; titre: string; texte: string }[] => [
  {
    icone: 'person-circle-outline',
    titre: tr('Un profil professionnel', 'A professional profile'),
    texte: tr(
      'Vos métiers, votre expérience, vos tarifs et vos contacts sur une belle page.',
      'Your trades, experience, rates and contact details on one attractive page.'
    ),
  },
  {
    icone: 'images-outline',
    titre: tr('Vos réalisations en photos', 'Your projects in photos'),
    texte: tr(
      'Montrez vos chantiers terminés : c’est ce qui rassure le plus les clients.',
      'Show your completed jobs: nothing reassures clients more.'
    ),
  },
  {
    icone: 'location-outline',
    titre: tr('Des clients près de chez vous', 'Clients near you'),
    texte: tr(
      'On vous trouve par métier, par ville et par quartier, même sur la carte.',
      'Clients find you by trade, city and neighbourhood, even on the map.'
    ),
  },
  {
    icone: 'mail-unread-outline',
    titre: tr('Des demandes de devis', 'Quote requests'),
    texte: tr(
      'Les clients vous écrivent directement. Avec l’abonnement, vous voyez leurs coordonnées et vous leur répondez.',
      'Clients write to you directly. With a subscription, you see their contact details and reply to them.'
    ),
  },
  {
    icone: 'star-outline',
    titre: tr('Avis et réputation', 'Reviews and reputation'),
    texte: tr(
      'Les clients satisfaits laissent un avis. Vous pouvez y répondre.',
      'Satisfied clients leave a review. You can reply to it.'
    ),
  },
  {
    icone: 'logo-whatsapp',
    titre: tr('Contact direct', 'Direct contact'),
    texte: tr(
      'Appel ou WhatsApp en un clic : aucune commission sur vos travaux.',
      'Call or WhatsApp in one tap: no commission on your work.'
    ),
  },
];

/** Type du compte connecté (l'anglais inclut l'article : « an administrator account »). */
const LIBELLES_ROLES: Record<string, { fr: string; en: string }> = {
  djamabizz: { fr: 'DjamaBizz', en: 'a DjamaBizz' },
  client: { fr: 'client', en: 'a client' },
  agent: { fr: 'agent immobilier', en: 'a real estate agent' },
  administrateur: { fr: 'administrateur', en: 'an administrator' },
};

/** Durée d'affichage de chaque image du fond « story », et du fondu entre deux images. */
const DUREE_DIAPO = 2000;
const DUREE_FONDU = 700;
/** Nombre maximal de familles affichées (segments lisibles, peu de données à précharger). */
const MAX_DIAPOS = 8;

/** Images locales si l'API des familles ne renvoie rien. */
const IMAGES_SECOURS: number[] = [
  require('@/assets/images/fond.jpg'),
  require('@/assets/images/fond2.jpg'),
  require('@/assets/images/sh6.jpg'),
  require('@/assets/images/sh26.jpg'),
];

const DEGRADE_HERO = ['rgba(4,30,52,0.55)', 'rgba(4,30,52,0.85)'] as const;

/**
 * Noir et blanc : `filter` grayscale sur Android (nouvelle architecture) et sur le web (chaîne CSS,
 * react-native-web ne convertit pas le tableau). iOS ne gère que brightness / opacity : calque gris
 * en mode de fusion « saturation » posé sur l'image (voir s.grisIos).
 */
const FILTRE_GRIS = Platform.select<ViewStyle>({
  web: { filter: 'grayscale(1)' },
  android: { filter: [{ grayscale: 1 }] },
  default: {},
});

type Diapo = { cle: string; source: string | number; famille: FamilleMetier | null };

export default function AccueilEspaceArtisan() {
  const router = useRouter();
  const { tr, langue } = useLangue();
  const { getToken, getRole, verifierRoleArtisan, clearSession } = useAuth();
  const [verification, setVerification] = useState(true);
  const [autreRole, setAutreRole] = useState<string | null>(null);
  const [familles, setFamilles] = useState<FamilleMetier[] | null>(null);

  // Familles de métiers chargées dès l'ouverture (pendant la vérification de session) pour le fond du bandeau.
  useEffect(() => {
    let actif = true;
    listerFamillesMetiers()
      .then((liste) => {
        if (actif) setFamilles(liste);
      })
      .catch(() => {
        if (actif) setFamilles([]);
      });
    return () => {
      actif = false;
    };
  }, []);

  const diapos = useMemo<Diapo[]>(() => {
    const distantes: Diapo[] = [];
    (familles ?? []).forEach((f) => {
      const url = urlStockage(f.image);
      if (url && distantes.length < MAX_DIAPOS) distantes.push({ cle: `famille-${f.id_famille}`, source: url, famille: f });
    });
    if (distantes.length) return distantes;
    return IMAGES_SECOURS.map((source, i) => ({ cle: `secours-${i}`, source, famille: null }));
  }, [familles]);

  useEffect(() => {
    const urls = diapos.map((d) => d.source).filter((src): src is string => typeof src === 'string');
    if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
  }, [diapos]);

  // Reprise de session : un artisan déjà connecté va directement à son tableau de bord.
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      (async () => {
        const token = await getToken();
        if (!token) {
          if (actif) {
            setAutreRole(null);
            setVerification(false);
          }
          return;
        }
        const role = await getRole();
        if (role && role !== 'artisan') {
          if (actif) {
            setAutreRole(role);
            setVerification(false);
          }
          return;
        }
        const { autorise, raison } = await verifierRoleArtisan();
        if (!actif) return;
        if (autorise) {
          router.replace('/artisan-espace/dashboard');
          return;
        }
        if (raison === 'expiree') {
          oublierVerificationArtisan();
          await clearSession();
        }
        setAutreRole(raison === 'role' ? 'autre' : null);
        setVerification(false);
      })();
      return () => {
        actif = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  if (verification) return <Chargement texte={tr('Ouverture de votre espace…', 'Opening your area…')} />;

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const role = autreRole ? LIBELLES_ROLES[autreRole] : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: COULEURS.fond }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <HeroArtisans diapos={diapos} pret={familles !== null} onRetour={quitter} />

        <View style={s.carte}>
          {autreRole && (
            <Bandeau
              icone="information-circle"
              titre={tr("Ce compte n'est pas un compte artisan", 'This is not an artisan account')}
              texte={
                langue === 'en'
                  ? `${
                      role
                        ? `You are signed in with ${role.en} account.`
                        : 'The account signed in on this device does not have access to the artisan area.'
                    } Sign in with your artisan account or create one: your current session will be replaced.`
                  : `${
                      role
                        ? `Vous êtes connecté avec un compte ${role.fr}.`
                        : "Le compte connecté sur cet appareil n'a pas accès à l'espace artisan."
                    } Connectez-vous avec votre compte artisan ou créez-en un : votre session actuelle sera remplacée.`
              }
              couleur={COULEURS.avertissement}
              fond={COULEURS.avertissementPale}
            />
          )}

          <Bouton
            titre={tr('Créer mon compte artisan', 'Create my artisan account')}
            icone="person-add-outline"
            variante="accent"
            onPress={() => router.push('/artisan-espace/inscription')}
            testID="bouton-inscription"
          />
          <Bouton
            titre={tr('Se connecter', 'Sign in')}
            icone="log-in-outline"
            variante="secondaire"
            onPress={() => router.push('/artisan-espace/connexion')}
            style={{ marginTop: 12 }}
            testID="bouton-connexion"
          />
          <Text style={s.note}>
            {tr(
              'Inscription gratuite en 2 minutes. Aucune commission sur vos travaux.',
              'Free sign-up in 2 minutes. No commission on your work.'
            )}
          </Text>
        </View>

        <Text style={s.sectionTitre}>{tr('Pourquoi rejoindre Shop Immobilier ?', 'Why join Shop Immobilier?')}</Text>
        {avantages(tr).map((a) => (
          <View key={a.icone} style={s.avantage}>
            <View style={s.avantageIcone}>
              <Ionicons name={a.icone} size={22} color={COULEURS.primaire} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.avantageTitre}>{a.titre}</Text>
              <Text style={s.avantageTexte}>{a.texte}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * Bandeau « Espace Artisans » : photos des familles de métiers en noir et blanc qui défilent
 * comme une story (une image toutes les 2 s, segments de progression en haut, fondu enchaîné, en boucle).
 * Le défilement s'arrête quand l'écran n'est plus affiché et reprend là où il s'était arrêté.
 */
function HeroArtisans({ diapos, pret, onRetour }: { diapos: Diapo[]; pret: boolean; onRetour: () => void }) {
  const { tr, champ } = useLangue();
  const focus = useIsFocused();
  // L'index est lié à la série d'images : une nouvelle série (familles reçues) repart de la première.
  const [position, setPosition] = useState<{ serie: Diapo[]; index: number }>({ serie: diapos, index: 0 });
  const index = position.serie === diapos ? position.index : 0;
  // Position globale dans la story : 2,4 = 40 % de la 3e image (segments pleins / en cours / vides).
  const progression = useRef(new Animated.Value(0)).current;
  const serieAnimee = useRef(diapos);

  useEffect(() => {
    const total = diapos.length;
    if (serieAnimee.current !== diapos) {
      serieAnimee.current = diapos;
      progression.setValue(0);
    }
    if (!focus || !pret || total < 2) return;
    let actif = true;
    let animation: Animated.CompositeAnimation | null = null;
    // Reprise après une pause : seul le temps restant du segment en cours est rejoué.
    progression.stopAnimation((valeur) => {
      if (!actif) return;
      const reste = Math.min(1, Math.max(0, index + 1 - valeur));
      animation = Animated.timing(progression, {
        toValue: index + 1,
        duration: DUREE_DIAPO * reste,
        easing: Easing.linear,
        useNativeDriver: false,
      });
      animation.start(({ finished }) => {
        if (!finished || !actif) return;
        const suivant = (index + 1) % total;
        if (suivant === 0) progression.setValue(0);
        setPosition({ serie: diapos, index: suivant });
      });
    });
    return () => {
      actif = false;
      animation?.stop();
    };
  }, [diapos, focus, pret, index, progression]);

  const courante = diapos[Math.min(index, diapos.length - 1)];
  const legende = courante?.famille ? champ(courante.famille, 'nom') : '';

  return (
    <View style={s.hero}>
      <StatusBar style="light" />
      <View style={[StyleSheet.absoluteFill, s.fondIsole, { pointerEvents: 'none' }]}>
        <View style={[StyleSheet.absoluteFill, FILTRE_GRIS]}>
          {courante ? (
            <Image
              source={courante.source}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={{ duration: DUREE_FONDU, effect: 'cross-dissolve' }}
              cachePolicy="memory-disk"
              accessible={false}
            />
          ) : null}
        </View>
        {Platform.OS === 'ios' ? <View style={s.grisIos} /> : null}
        <LinearGradient colors={DEGRADE_HERO} style={StyleSheet.absoluteFill} />
      </View>

      <SafeAreaView edges={['top']} style={s.heroContenu}>
        <View style={s.barres}>
          {pret && diapos.length > 1
            ? diapos.map((d, i) => (
                <View key={d.cle} style={s.barre}>
                  <Animated.View
                    style={[
                      s.barreRemplie,
                      {
                        width: progression.interpolate({
                          inputRange: [i, i + 1],
                          outputRange: ['0%', '100%'],
                          extrapolate: 'clamp',
                        }),
                      },
                    ]}
                  />
                </View>
              ))
            : null}
        </View>
        <View style={s.ligneHaut}>
          <Pressable onPress={onRetour} style={s.retour} hitSlop={10} accessibilityLabel={tr('Retour', 'Back')}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <Text style={s.legende} numberOfLines={1}>
            {legende}
          </Text>
          <LangueSelecteur />
        </View>
        <Text style={s.heroTitre}>{tr('Espace Artisans', 'Artisan Area')}</Text>
        <Text style={s.heroTexte}>
          {tr(
            'Plombiers, électriciens, maçons, menuisiers… Faites connaître votre savoir-faire et trouvez de nouveaux clients.',
            'Plumbers, electricians, masons, carpenters… Showcase your skills and find new clients.'
          )}
        </Text>
        <View style={s.gratuit}>
          <Ionicons name="gift-outline" size={16} color={COULEURS.primaireFonce} />
          <Text style={s.gratuitTexte}>{tr('PROFIL 100 % GRATUIT · sans commission', '100% FREE PROFILE · no commission')}</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  hero: {
    overflow: 'hidden',
    backgroundColor: COULEURS.primaireFonce,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  fondIsole: { isolation: 'isolate' },
  grisIos: { ...StyleSheet.absoluteFillObject, backgroundColor: '#808080', mixBlendMode: 'saturation' },
  heroContenu: { paddingHorizontal: 22, paddingBottom: 56 },
  barres: { flexDirection: 'row', gap: 4, height: 3, marginTop: 8 },
  barre: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.35)' },
  barreRemplie: { height: '100%', borderRadius: 2, backgroundColor: '#fff' },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  retour: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legende: { flex: 1, color: 'rgba(255,255,255,0.8)', fontSize: 12.5, fontWeight: '600', letterSpacing: 0.2 },
  heroTitre: { color: '#fff', fontSize: 30, fontWeight: '900', marginTop: 26 },
  heroTexte: { color: 'rgba(255,255,255,0.9)', fontSize: 15, lineHeight: 22, marginTop: 8 },
  gratuit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: COULEURS.accent,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 16,
  },
  gratuitTexte: { color: COULEURS.primaireFonce, fontWeight: '900', fontSize: 12.5, letterSpacing: 0.3 },
  carte: {
    backgroundColor: '#fff',
    borderRadius: 26,
    marginHorizontal: 18,
    marginTop: -34,
    padding: 20,
    shadowColor: '#0f172a',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  note: { textAlign: 'center', color: COULEURS.texteDoux, fontSize: 13, marginTop: 14 },
  sectionTitre: { fontSize: 18, fontWeight: '800', color: COULEURS.texte, marginHorizontal: 20, marginTop: 26, marginBottom: 6 },
  avantage: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: '#fff',
    marginHorizontal: 18,
    marginTop: 10,
    padding: 14,
    borderRadius: 18,
  },
  avantageIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avantageTitre: { fontWeight: '800', color: COULEURS.texte, fontSize: 15 },
  avantageTexte: { color: COULEURS.texteDoux, fontSize: 13.5, marginTop: 3, lineHeight: 19 },
});
