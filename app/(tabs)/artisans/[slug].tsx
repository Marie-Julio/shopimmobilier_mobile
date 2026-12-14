import { contacterArtisan, contactMasque, demanderDevis } from '@/components/artisans/ArtisanCard';
import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { consommerArtisanContacte } from '@/components/compte/outils';
import FavoriBouton from '@/components/favoris/FavoriBouton';
import { useSession } from '@/hooks/useSession';
import AvatarArtisan from '@/components/artisans/AvatarArtisan';
import AvisForm from '@/components/artisans/AvisForm';
import CarteArtisan from '@/components/artisans/CarteArtisan';
import GalerieViewer from '@/components/artisans/GalerieViewer';
import { iconeFamille, iconeMetier, iconeMetierPleine } from '@/components/artisans/MetierChips';
import RealisationModal from '@/components/artisans/RealisationModal';
import StarRating from '@/components/artisans/StarRating';
import {
  C,
  couleurAvatar,
  ESPACE_BARRE_ONGLETS,
  formaterDistance,
  formaterNote,
  IMAGE_GALERIE_DEFAUT,
  infoDisponibilite,
  initiales,
  lienTelephone,
  lienWhatsapp,
  NomIcone,
  URL_PUBLIQUE_ARTISAN,
} from '@/components/artisans/utils';
import { FORM_COLORS } from '@/components/form';
import { trad, useLangue } from '@/i18n';
import { listerAvisArtisan, listerFamillesMetiers, obtenirArtisan } from '@/services/artisansPublic';
import type { ArtisanDetail, Avis, Disponibilite, FamilleMetier, PaginationMeta, Realisation } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Linking,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Etat = 'chargement' | 'pret' | 'introuvable' | 'erreur';
type CleNote = '1' | '2' | '3' | '4' | '5';
type Traduire = (fr: string, en: string) => string;

const GALERIE_MAX = 9;
const BIO_COURTE = 260;
/** Bleu clair du site pour le bouton « Partager » (pas de gris ardoise / noir). */
const COULEUR_PARTAGE = '#0a6ba8';

const LIBELLES_DISPONIBILITE: Record<Disponibilite, { fr: string; en: string }> = {
  disponible: { fr: 'Disponible', en: 'Available' },
  occupe: { fr: 'Occupé', en: 'Busy' },
  indisponible: { fr: 'Indisponible', en: 'Unavailable' },
};

function libelleDisponibilite(d: Disponibilite | null | undefined, tr: Traduire): string {
  const libelle = LIBELLES_DISPONIBILITE[d ?? 'disponible'] ?? LIBELLES_DISPONIBILITE.disponible;
  return tr(libelle.fr, libelle.en);
}

function formaterDateLocale(iso: string | null | undefined, locale: string, options: Intl.DateTimeFormatOptions): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale, options);
}

function dateRelative(iso: string | null | undefined, tr: Traduire): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const jours = Math.floor((Date.now() - t) / 86400000);
  if (jours <= 0) return tr("Aujourd'hui", 'Today');
  if (jours === 1) return tr('Hier', 'Yesterday');
  if (jours < 7) return tr(`Il y a ${jours} jours`, `${jours} days ago`);
  if (jours < 30) {
    const semaines = Math.floor(jours / 7);
    return tr(`Il y a ${semaines} sem.`, `${semaines} wk${semaines > 1 ? 's' : ''} ago`);
  }
  if (jours < 365) {
    const mois = Math.floor(jours / 30);
    return tr(`Il y a ${mois} mois`, `${mois} month${mois > 1 ? 's' : ''} ago`);
  }
  const ans = Math.floor(jours / 365);
  return tr(`Il y a ${ans} an${ans > 1 ? 's' : ''}`, `${ans} year${ans > 1 ? 's' : ''} ago`);
}

function revenir() {
  if (router.canGoBack()) router.back();
  else router.replace('/artisans' as Href);
}

function Section({ titre, icone, compteur, children, testID }: {
  titre: string;
  icone: NomIcone;
  compteur?: number;
  children: React.ReactNode;
  testID?: string;
}) {
  return (
    <View style={styles.section} testID={testID}>
      <View style={styles.sectionEntete}>
        <View style={styles.sectionIcone}>
          <Ionicons name={icone} size={16} color={C.primaire} />
        </View>
        <Text style={styles.sectionTitre}>{titre}</Text>
        {compteur !== undefined && (
          <View style={styles.sectionCompteur}>
            <Text style={styles.sectionCompteurTexte}>{compteur}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

function LigneInfo({ icone, libelle, valeur }: { icone: NomIcone; libelle: string; valeur?: string | null }) {
  if (!valeur) return null;
  return (
    <View style={styles.infoLigne}>
      <Ionicons name={icone} size={17} color={C.accent} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLibelle}>{libelle}</Text>
        <Text style={styles.infoValeur}>{valeur}</Text>
      </View>
    </View>
  );
}

function CarteAvis({ avis }: { avis: Avis }) {
  const { tr } = useLangue();
  return (
    <View style={styles.avis} testID="avis-item">
      <View style={styles.avisEntete}>
        <View style={[styles.avisAvatar, { backgroundColor: couleurAvatar(avis.nom_auteur) }]}>
          <Text style={styles.avisAvatarTexte}>{initiales(avis.nom_auteur)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.avisNom} numberOfLines={1}>{avis.nom_auteur}</Text>
          <Text style={styles.avisDate}>{dateRelative(avis.created_at, tr)}</Text>
        </View>
        <StarRating note={avis.note} taille={13} />
      </View>
      <Text style={styles.avisTexte}>{avis.commentaire}</Text>
      {!!avis.reponse && (
        <View style={styles.reponse}>
          <View style={styles.reponseEntete}>
            <Ionicons name="return-down-forward" size={14} color={C.primaire} />
            <Text style={styles.reponseTitre}>{tr('Réponse de l’artisan', 'Artisan’s reply')}</Text>
            {!!avis.reponse_at && <Text style={styles.avisDate}>· {dateRelative(avis.reponse_at, tr)}</Text>}
          </View>
          <Text style={styles.reponseTexte}>{avis.reponse}</Text>
        </View>
      )}
    </View>
  );
}

export default function ArtisanDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { estConnecte } = useSession();
  const { tr, langue, locale, champ } = useLangue();

  const [artisan, setArtisan] = useState<ArtisanDetail | null>(null);
  const [etat, setEtat] = useState<Etat>('chargement');
  const [erreur, setErreur] = useState<string | null>(null);
  // Familles de métiers (image de catégorie en couverture) ; null tant qu'elles chargent.
  const [familles, setFamilles] = useState<FamilleMetier[] | null>(null);

  const [avis, setAvis] = useState<Avis[]>([]);
  const [metaAvis, setMetaAvis] = useState<PaginationMeta | null>(null);
  const [chargementAvis, setChargementAvis] = useState(false);
  const [erreurAvis, setErreurAvis] = useState(false);

  const [bioDepliee, setBioDepliee] = useState(false);
  const [realisationOuverte, setRealisationOuverte] = useState<Realisation | null>(null);
  const [galerieIndex, setGalerieIndex] = useState<number | null>(null);
  const [avisFormOuvert, setAvisFormOuvert] = useState(false);
  const [cleAvisForm, setCleAvisForm] = useState(0);
  const [largeurGalerie, setLargeurGalerie] = useState(0);
  // Barre haute qui devient opaque quand on fait défiler la fiche.
  const defilement = useRef(new Animated.Value(0)).current;
  const opaciteBarre = defilement.interpolate({ inputRange: [110, 170], outputRange: [0, 1], extrapolate: 'clamp' });

  const chargerAvis = useCallback(async (idArtisan: number, page: number) => {
    setChargementAvis(true);
    setErreurAvis(false);
    try {
      const res = await listerAvisArtisan(idArtisan, page);
      setAvis((prec) =>
        page === 1 ? res.data : [...prec, ...res.data.filter((a) => !prec.some((p) => p.id_avis === a.id_avis))]
      );
      setMetaAvis(res.meta);
    } catch {
      setErreurAvis(true);
    } finally {
      setChargementAvis(false);
    }
  }, []);

  const charger = useCallback(async () => {
    if (!slug) return;
    setEtat('chargement');
    setErreur(null);
    setAvis([]);
    setMetaAvis(null);
    try {
      const a = await obtenirArtisan(slug);
      if (!a) {
        setArtisan(null);
        setEtat('introuvable');
        return;
      }
      setArtisan(a);
      setEtat('pret');
      chargerAvis(a.id_artisan, 1);
    } catch (e: any) {
      setErreur(e?.message || trad('Impossible de charger ce profil.', 'Unable to load this profile.'));
      setEtat('erreur');
    }
  }, [slug, chargerAvis]);

  useEffect(() => {
    charger();
  }, [charger]);

  useEffect(() => {
    let actif = true;
    listerFamillesMetiers()
      .then((liste) => {
        if (actif) setFamilles(liste);
      })
      .catch(() => {
        // Silencieux : la couverture se rabat sur l'image du métier ou le dégradé.
        if (actif) setFamilles([]);
      });
    return () => {
      actif = false;
    };
  }, []);

  // Coordonnées : elles peuvent devenir visibles après une connexion ou une
  // demande de devis envoyée à cet artisan → rechargement discret de la fiche.
  const rechargerSilencieux = useCallback(async () => {
    if (!slug) return;
    try {
      const a = await obtenirArtisan(slug);
      if (a) setArtisan(a);
    } catch {
      // On garde la fiche déjà affichée.
    }
  }, [slug]);

  const idArtisan = artisan?.id_artisan;
  useFocusEffect(
    useCallback(() => {
      if (idArtisan && consommerArtisanContacte(idArtisan)) rechargerSilencieux();
    }, [idArtisan, rechargerSilencieux])
  );

  const connexionPrecedente = useRef(estConnecte);
  useEffect(() => {
    if (connexionPrecedente.current !== estConnecte && idArtisan) rechargerSilencieux();
    connexionPrecedente.current = estConnecte;
  }, [estConnecte, idArtisan, rechargerSilencieux]);

  // ── États de chargement / erreur ─────────────────────────────────────────
  if (etat !== 'pret' || !artisan) {
    return (
      <View style={[styles.etat, { paddingTop: insets.top }]}>
        <TouchableOpacity style={[styles.boutonRond, styles.boutonRondClair, { top: insets.top + 14 }]} onPress={revenir} accessibilityLabel={tr('Retour', 'Back')}>
          <Ionicons name="arrow-back" size={22} color={C.primaire} />
        </TouchableOpacity>
        {etat === 'chargement' ? (
          <>
            <ActivityIndicator size="large" color={C.primaire} />
            <Text style={styles.etatTexte}>{tr('Chargement du profil…', 'Loading profile…')}</Text>
          </>
        ) : etat === 'introuvable' ? (
          <>
            <View style={styles.etatIcone}>
              <Ionicons name="person-remove-outline" size={42} color={C.primaire} />
            </View>
            <Text style={styles.etatTitre} testID="artisan-introuvable">{tr('Artisan introuvable', 'Artisan not found')}</Text>
            <Text style={styles.etatTexte}>
              {tr('Ce profil n’existe pas ou n’est plus disponible.', 'This profile does not exist or is no longer available.')}
            </Text>
            <TouchableOpacity style={styles.etatBouton} onPress={() => router.replace('/artisans' as Href)}>
              <Text style={styles.etatBoutonTexte}>{tr('Voir tous les artisans', 'See all artisans')}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={[styles.etatIcone, { backgroundColor: '#fee2e2' }]}>
              <Ionicons name="cloud-offline-outline" size={42} color={C.danger} />
            </View>
            <Text style={styles.etatTitre}>{tr('Chargement impossible', 'Unable to load')}</Text>
            <Text style={styles.etatTexte}>{erreur}</Text>
            <TouchableOpacity style={styles.etatBouton} onPress={charger}>
              <Text style={styles.etatBoutonTexte}>{tr('Réessayer', 'Try again')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  // ── Données dérivées ─────────────────────────────────────────────────────
  const dispo = infoDisponibilite(artisan.disponibilite);
  const dispoLibelle = libelleDisponibilite(artisan.disponibilite, tr);
  const metierPrincipal = artisan.metier_principal ?? artisan.metiers?.[0] ?? null;
  const metiersTries = [...(artisan.metiers ?? [])].sort((a, b) => Number(!!b.principal) - Number(!!a.principal));
  // Couverture : photo de l'artisan > image de la famille (catégorie) du métier principal > image du métier > dégradé.
  const idFamille = metierPrincipal?.famille?.id_famille ?? metierPrincipal?.id_famille ?? null;
  const slugFamille = metierPrincipal?.famille?.slug ?? null;
  const familleCategorie =
    familles?.find((f) => (idFamille !== null && f.id_famille === idFamille) || (!!slugFamille && f.slug === slugFamille)) ??
    (metierPrincipal ? familles?.find((f) => f.metiers?.some((m) => m.id_metier === metierPrincipal.id_metier)) : null) ??
    null;
  const nomCategorie = champ(familleCategorie ?? metierPrincipal?.famille, 'nom');
  const photoCouverture = urlStockage(artisan.photo_couverture);
  // Tant que les familles chargent, on n'affiche pas encore l'image du métier (évite un double changement d'image).
  const couverture =
    photoCouverture ?? (familles === null ? null : urlStockage(familleCategorie?.image) ?? urlStockage(metierPrincipal?.image));
  const lieu = [artisan.quartier, artisan.commune, artisan.ville].filter(Boolean).join(', ');
  const adresseComplete = [artisan.adresse, artisan.quartier, artisan.commune, artisan.ville, artisan.pays]
    .filter((p): p is string => !!p?.trim())
    .filter((p, i, tous) => !tous.slice(0, i).some((prec) => prec.toLowerCase().includes(p.trim().toLowerCase())))
    .join(', ');
  const distanceBrute = formaterDistance(artisan.distance_km);
  const distance = distanceBrute && langue === 'en' ? distanceBrute.replace(',', '.') : distanceBrute;
  const noteTexte = langue === 'en' ? formaterNote(artisan.note_moyenne).replace(',', '.') : formaterNote(artisan.note_moyenne);
  const galerie = artisan.galerie ?? [];
  const realisations = artisan.realisations ?? [];
  const diplomes = artisan.diplomes ?? [];
  const nomPersonne = [artisan.prenom, artisan.nom].filter(Boolean).join(' ');
  const totalAvis = Math.max(artisan.nombre_avis ?? 0, metaAvis?.total ?? 0);
  const libelleNombreAvis = tr(`${totalAvis} avis`, `${totalAvis} review${totalAvis === 1 ? '' : 's'}`);
  const annees = artisan.annees_experience ?? 0;
  const repartition = artisan.repartition_notes ?? { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  const maxRepartition = Math.max(1, ...(['1', '2', '3', '4', '5'] as CleNote[]).map((k) => Number(repartition[k]) || 0));
  const bio = artisan.bio?.trim() ?? '';
  const bioTronquee = bio.length > BIO_COURTE && !bioDepliee;
  const tailleTuile = largeurGalerie > 0 ? (largeurGalerie - 12) / 3 : 0;

  const contacter = (canal: 'telephone' | 'whatsapp' | 'email', url: string) => contacterArtisan(artisan, canal, url);

  const partager = async () => {
    const url = `${URL_PUBLIQUE_ARTISAN}${artisan.slug}`;
    const nomMetier = metierPrincipal ? champ(metierPrincipal, 'nom') : '';
    const message = tr(
      `${artisan.nom_affiche}${nomMetier ? ` — ${nomMetier}` : ''} sur ShopImmobilier : ${url}`,
      `${artisan.nom_affiche}${nomMetier ? ` — ${nomMetier}` : ''} on ShopImmobilier: ${url}`
    );
    try {
      if (Platform.OS === 'web') {
        const nav = (globalThis as { navigator?: { share?: (d: object) => Promise<void> } }).navigator;
        if (nav?.share) {
          await nav.share({ title: artisan.nom_affiche, text: message, url });
          return;
        }
        await Clipboard.setStringAsync(url);
        showAlert(tr('Lien copié', 'Link copied'), url);
        return;
      }
      await Share.share({ message, url, title: artisan.nom_affiche });
    } catch {
      // Partage annulé par l'utilisateur.
    }
  };

  const surAvisPublie = (nouvel: Avis) => {
    setAvis((prec) => [nouvel, ...prec.filter((a) => a.id_avis !== nouvel.id_avis)]);
    setMetaAvis((m) => (m ? { ...m, total: m.total + 1 } : m));
    setArtisan((a) => {
      if (!a) return a;
      const nombre = (a.nombre_avis ?? 0) + 1;
      const moyenne = Math.round((((a.note_moyenne ?? 0) * (a.nombre_avis ?? 0) + nouvel.note) / nombre) * 10) / 10;
      const cle = String(Math.min(5, Math.max(1, Math.round(nouvel.note)))) as CleNote;
      const rep = a.repartition_notes ?? { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
      return { ...a, nombre_avis: nombre, note_moyenne: moyenne, repartition_notes: { ...rep, [cle]: (Number(rep[cle]) || 0) + 1 } };
    });
  };

  const surCommentaireAjoute = (idRealisation: number) =>
    setArtisan((a) =>
      a
        ? {
            ...a,
            realisations: a.realisations.map((r) =>
              r.id_realisation === idRealisation ? { ...r, nombre_commentaires: (r.nombre_commentaires ?? 0) + 1 } : r
            ),
          }
        : a
    );

  // Coordonnées masquées (contact_masque) : pas d'Appeler / WhatsApp / E-mail,
  // la mise en relation passe par une demande de devis.
  const masque = contactMasque(artisan);
  const actions: { cle: string; libelle: string; icone: NomIcone; couleur: string; onPress: () => void }[] = [];
  if (!masque && artisan.telephone) {
    actions.push({ cle: 'appeler', libelle: tr('Appeler', 'Call'), icone: 'call', couleur: C.primaire, onPress: () => contacter('telephone', lienTelephone(artisan.telephone!)) });
  }
  if (!masque && artisan.whatsapp) {
    actions.push({
      cle: 'whatsapp',
      libelle: 'WhatsApp',
      icone: 'logo-whatsapp',
      couleur: C.whatsapp,
      onPress: () =>
        contacter(
          'whatsapp',
          lienWhatsapp(artisan.whatsapp!, tr('Bonjour, je vous contacte via ShopImmobilier.', 'Hello, I am contacting you via ShopImmobilier.'))
        ),
    });
  }
  if (!masque && artisan.email_pro) {
    actions.push({
      cle: 'email',
      libelle: tr('E-mail', 'Email'),
      icone: 'mail',
      couleur: C.accent,
      onPress: () =>
        contacter(
          'email',
          `mailto:${artisan.email_pro}?subject=${encodeURIComponent(tr('Demande via ShopImmobilier', 'Request via ShopImmobilier'))}`
        ),
    });
  }
  if (!masque) actions.push({ cle: 'partager', libelle: tr('Partager', 'Share'), icone: 'share-social', couleur: COULEUR_PARTAGE, onPress: partager });

  const imagesGalerie = galerie
    .map((g) => ({ uri: urlStockage(g.chemin) ?? '', legende: g.legende }))
    .filter((g) => !!g.uri);

  return (
    <View style={styles.racine}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: ESPACE_BARRE_ONGLETS }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: defilement } } }], { useNativeDriver: Platform.OS !== 'web' })}
        scrollEventThrottle={16}
      >
        {/* ── Couverture ── */}
        <View style={styles.couverture}>
          <LinearGradient colors={[C.primaire, '#0b3d63']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
            <Ionicons name={iconeMetierPleine(metierPrincipal)} size={170} color="rgba(255,255,255,0.08)" style={styles.filigrane} />
          </LinearGradient>
          {!!couverture && (
            <Image
              source={{ uri: couverture }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={350}
              testID="artisan-couverture"
            />
          )}
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.25)']} style={StyleSheet.absoluteFill} />
          {!photoCouverture && !!nomCategorie && (
            <View style={styles.categorie} testID="artisan-categorie">
              <Ionicons
                name={familleCategorie ? iconeFamille(familleCategorie) : iconeMetierPleine(metierPrincipal)}
                size={12}
                color="#fff"
              />
              <Text style={styles.categorieTexte} numberOfLines={1}>
                {nomCategorie}
              </Text>
            </View>
          )}
        </View>

        {/* ── Carte d'identité ── */}
        <View style={styles.identite}>
          <View style={styles.avatarLigne}>
            <View>
              <AvatarArtisan nom={artisan.nom_affiche} photo={artisan.photo_profil} taille={100} bordure={4} style={styles.avatar} />
              {artisan.verifie && (
                <View style={styles.avatarVerifie}>
                  <Ionicons name="checkmark-circle" size={26} color={C.primaire} />
                </View>
              )}
            </View>
            <View style={[styles.dispo, { backgroundColor: dispo.fond }]}>
              <Ionicons name={dispo.icone} size={13} color={dispo.couleur} />
              <Text style={[styles.dispoTexte, { color: dispo.couleur }]}>{dispoLibelle}</Text>
            </View>
          </View>

          <Text style={styles.nom} testID="artisan-nom">{artisan.nom_affiche}</Text>
          {!!artisan.nom_entreprise && !!nomPersonne && nomPersonne !== artisan.nom_affiche && (
            <Text style={styles.nomPersonne}>{tr(`par ${nomPersonne}`, `by ${nomPersonne}`)}</Text>
          )}

          <View style={styles.metiers}>
            {metiersTries.map((m) => (
              <View key={m.id_metier} style={[styles.metier, m.principal && styles.metierPrincipal]}>
                <Ionicons name={iconeMetier(m)} size={13} color={m.principal ? '#fff' : C.primaire} />
                <Text style={[styles.metierTexte, m.principal && { color: '#fff' }]}>{champ(m, 'nom')}</Text>
              </View>
            ))}
          </View>

          <View style={styles.noteLigne}>
            <StarRating note={artisan.note_moyenne} taille={16} />
            <Text style={styles.noteValeur}>{noteTexte}</Text>
            <Text style={styles.noteNombre}>({libelleNombreAvis})</Text>
          </View>

          {(!!lieu || !!distance) && (
            <View style={styles.lieuLigne}>
              <Ionicons name="location-sharp" size={15} color={C.accent} />
              <Text style={styles.lieuTexte}>
                {lieu}
                {distance ? `${lieu ? ' · ' : ''}${tr(`à ${distance}`, `${distance} away`)}` : ''}
              </Text>
            </View>
          )}

          <View style={styles.badges}>
            {artisan.verifie && (
              <View style={[styles.badge, { backgroundColor: C.bleuClair }]}>
                <Ionicons name="shield-checkmark" size={12} color={C.primaire} />
                <Text style={[styles.badgeTexte, { color: C.primaire }]}>{tr('Profil vérifié', 'Verified profile')}</Text>
              </View>
            )}
            {artisan.en_vedette && (
              <View style={[styles.badge, { backgroundColor: '#fef3c7' }]}>
                <Ionicons name="star" size={12} color="#b45309" />
                <Text style={[styles.badgeTexte, { color: '#b45309' }]}>{tr('En vedette', 'Featured')}</Text>
              </View>
            )}
            {!!artisan.membre_depuis && (
              <View style={[styles.badge, { backgroundColor: '#f1f5f9' }]}>
                <Ionicons name="calendar-outline" size={12} color={C.sous} />
                <Text style={[styles.badgeTexte, { color: C.sous }]}>
                  {tr('Membre depuis', 'Member since')} {formaterDateLocale(artisan.membre_depuis, locale, { month: 'long', year: 'numeric' })}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.stats}>
            {[
              { cle: 'note', valeur: noteTexte, libelle: tr('Note', 'Rating'), icone: 'star' as NomIcone, couleur: C.accent },
              { cle: 'avis', valeur: String(totalAvis), libelle: tr('Avis', 'Reviews'), icone: 'chatbubbles' as NomIcone, couleur: C.primaire },
              {
                cle: 'realisations',
                valeur: String(artisan.nombre_realisations ?? realisations.length),
                libelle: tr('Réalisations', 'Projects'),
                icone: 'images' as NomIcone,
                couleur: C.succes,
              },
              {
                cle: 'experience',
                valeur: annees ? tr(`${annees} an${annees > 1 ? 's' : ''}`, `${annees} year${annees > 1 ? 's' : ''}`) : '—',
                libelle: tr('Expérience', 'Experience'),
                icone: 'ribbon' as NomIcone,
                couleur: '#b45309',
              },
            ].map((s, i) => (
              <View key={s.cle} style={[styles.stat, i < 3 && styles.statBordure]}>
                <Ionicons name={s.icone} size={16} color={s.couleur} />
                <Text style={styles.statValeur}>{s.valeur}</Text>
                <Text style={styles.statLibelle}>{s.libelle}</Text>
              </View>
            ))}
          </View>

          {actions.length > 0 && (
            <View style={styles.actions}>
              {actions.map((a) => (
                <TouchableOpacity key={a.cle} style={styles.action} onPress={a.onPress} activeOpacity={0.85} testID={`action-${a.cle}`}>
                  <View style={[styles.actionIcone, { backgroundColor: a.couleur }]}>
                    <Ionicons name={a.icone} size={20} color="#fff" />
                  </View>
                  <Text style={styles.actionTexte}>{a.libelle}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {masque && (
            <View style={styles.masque} testID="contact-masque">
              <Ionicons name="lock-closed-outline" size={16} color={C.primaire} style={{ marginTop: 1 }} />
              <Text style={styles.masqueTexte}>
                {tr(
                  'Les coordonnées de cet artisan vous sont communiquées dès l’envoi de votre demande de devis.',
                  'This artisan’s contact details will be shared with you as soon as you send your quote request.'
                )}
              </Text>
            </View>
          )}
          <TouchableOpacity
            style={styles.boutonDevis}
            onPress={() => demanderDevis(artisan)}
            activeOpacity={0.85}
            accessibilityRole="button"
            testID="bouton-demander-devis"
          >
            <Ionicons name="document-text-outline" size={19} color="#fff" />
            <Text style={styles.boutonDevisTexte}>{tr('Demander un devis', 'Request a quote')}</Text>
          </TouchableOpacity>

          {(!!artisan.site_web || !!artisan.facebook) && (
            <View style={styles.liens}>
              {!!artisan.site_web && (
                <TouchableOpacity style={styles.lien} onPress={() => Linking.openURL(artisan.site_web!).catch(() => {})}>
                  <Ionicons name="globe-outline" size={15} color={C.primaire} />
                  <Text style={styles.lienTexte} numberOfLines={1}>{tr('Site web', 'Website')}</Text>
                </TouchableOpacity>
              )}
              {!!artisan.facebook && (
                <TouchableOpacity
                  style={styles.lien}
                  onPress={() =>
                    Linking.openURL(/^https?:\/\//.test(artisan.facebook!) ? artisan.facebook! : `https://facebook.com/${artisan.facebook}`).catch(() => {})
                  }
                >
                  <Ionicons name="logo-facebook" size={15} color="#1877F2" />
                  <Text style={styles.lienTexte} numberOfLines={1}>Facebook</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* ── À propos ── */}
        <Section titre={tr('À propos', 'About')} icone="information-circle-outline" testID="section-apropos">
          {bio ? (
            <>
              <Text style={styles.bio}>{bioTronquee ? `${bio.slice(0, BIO_COURTE).trimEnd()}…` : bio}</Text>
              {bio.length > BIO_COURTE && (
                <TouchableOpacity onPress={() => setBioDepliee((v) => !v)} style={styles.lireSuite}>
                  <Text style={styles.lireSuiteTexte}>{bioDepliee ? tr('Réduire', 'Show less') : tr('Lire la suite', 'Read more')}</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <Text style={styles.texteDiscret}>
              {tr('Cet artisan n’a pas encore rédigé de présentation.', 'This artisan hasn’t written an introduction yet.')}
            </Text>
          )}
          <View style={styles.infos}>
            <LigneInfo
              icone="ribbon-outline"
              libelle={tr('Expérience', 'Experience')}
              valeur={
                annees
                  ? tr(`${annees} an${annees > 1 ? 's' : ''} d’expérience`, `${annees} year${annees > 1 ? 's' : ''} of experience`)
                  : null
              }
            />
            <LigneInfo icone="pricetag-outline" libelle={tr('Tarif indicatif', 'Indicative rate')} valeur={artisan.tarif_indicatif} />
            <LigneInfo icone="map-outline" libelle={tr('Zone d’intervention', 'Service area')} valeur={artisan.zone_intervention} />
            <LigneInfo icone="time-outline" libelle={tr('Disponibilité', 'Availability')} valeur={dispoLibelle} />
            <LigneInfo icone="eye-outline" libelle={tr('Consultations du profil', 'Profile views')} valeur={artisan.vues ? String(artisan.vues) : null} />
          </View>
        </Section>

        {/* ── Réalisations ── */}
        {realisations.length > 0 && (
          <Section titre={tr('Réalisations', 'Projects')} icone="construct-outline" compteur={realisations.length} testID="section-realisations">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.realisations}>
              {realisations.map((r) => {
                const image = urlStockage(r.images?.[0]?.chemin);
                return (
                  <TouchableOpacity
                    key={r.id_realisation}
                    style={styles.realisation}
                    onPress={() => setRealisationOuverte(r)}
                    activeOpacity={0.9}
                    testID={`realisation-${r.id_realisation}`}
                  >
                    <View style={styles.realisationImage}>
                      <Image source={image ? { uri: image } : IMAGE_GALERIE_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                      {r.images?.length > 1 && (
                        <View style={styles.realisationCompteur}>
                          <Ionicons name="images" size={11} color="#fff" />
                          <Text style={styles.realisationCompteurTexte}>{r.images.length}</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.realisationCorps}>
                      <Text style={styles.realisationTitre} numberOfLines={2}>{r.titre}</Text>
                      {!!r.lieu && (
                        <View style={styles.realisationMeta}>
                          <Ionicons name="location-outline" size={12} color={C.muted} />
                          <Text style={styles.realisationMetaTexte} numberOfLines={1}>{r.lieu}</Text>
                        </View>
                      )}
                      <View style={styles.realisationMeta}>
                        <Ionicons name="chatbubble-outline" size={12} color={C.muted} />
                        <Text style={styles.realisationMetaTexte}>
                          {tr(
                            `${r.nombre_commentaires ?? 0} commentaire${(r.nombre_commentaires ?? 0) > 1 ? 's' : ''}`,
                            `${r.nombre_commentaires ?? 0} comment${(r.nombre_commentaires ?? 0) === 1 ? '' : 's'}`
                          )}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Section>
        )}

        {/* ── Galerie (visuel par défaut tant qu'aucune photo n'est publiée) ── */}
        <Section titre={tr('Galerie', 'Gallery')} icone="images-outline" compteur={imagesGalerie.length} testID="section-galerie">
          <View style={styles.grille} onLayout={(e) => setLargeurGalerie(e.nativeEvent.layout.width)}>
            {tailleTuile > 0 && imagesGalerie.length === 0 && (
              <View style={[styles.tuile, { width: tailleTuile, height: tailleTuile }]} testID="galerie-defaut">
                <Image source={IMAGE_GALERIE_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
            )}
            {tailleTuile > 0 &&
              imagesGalerie.slice(0, GALERIE_MAX).map((img, i) => {
                const reste = imagesGalerie.length - GALERIE_MAX;
                const derniere = i === GALERIE_MAX - 1 && reste > 0;
                return (
                  <TouchableOpacity
                    key={`${img.uri}-${i}`}
                    style={[styles.tuile, { width: tailleTuile, height: tailleTuile }]}
                    onPress={() => setGalerieIndex(i)}
                    activeOpacity={0.85}
                    testID={`galerie-${i}`}
                  >
                    <Image source={{ uri: img.uri }} placeholder={IMAGE_GALERIE_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                    {derniere && (
                      <View style={styles.tuileReste}>
                        <Text style={styles.tuileResteTexte}>+{reste + 1}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
          </View>
        </Section>

        {/* ── Diplômes ── */}
        {diplomes.length > 0 && (
          <Section
            titre={tr('Diplômes & certifications', 'Certificates & qualifications')}
            icone="school-outline"
            compteur={diplomes.length}
            testID="section-diplomes"
          >
            {diplomes.map((d) => (
              <View key={d.id_diplome} style={styles.diplome}>
                <View style={styles.diplomeIcone}>
                  <Ionicons name="school" size={18} color={C.primaire} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.diplomeTitre}>{d.intitule}</Text>
                  {(!!d.etablissement || !!d.annee) && (
                    <Text style={styles.diplomeMeta}>{[d.etablissement, d.annee].filter(Boolean).join(' · ')}</Text>
                  )}
                </View>
                {d.verifie && (
                  <View style={styles.diplomeVerifie}>
                    <Ionicons name="checkmark-circle" size={13} color={C.succes} />
                    <Text style={styles.diplomeVerifieTexte}>{tr('Vérifié', 'Verified')}</Text>
                  </View>
                )}
              </View>
            ))}
          </Section>
        )}

        {/* ── Avis ── */}
        <Section titre={tr('Avis clients', 'Customer reviews')} icone="chatbubbles-outline" compteur={totalAvis} testID="section-avis">
          <View style={styles.resume}>
            <View style={styles.resumeNote}>
              <Text style={styles.resumeValeur} testID="note-moyenne">{noteTexte}</Text>
              <StarRating note={artisan.note_moyenne} taille={14} />
              <Text style={styles.resumeNombre}>{libelleNombreAvis}</Text>
            </View>
            <View style={styles.repartition}>
              {(['5', '4', '3', '2', '1'] as CleNote[]).map((k) => {
                const n = Number(repartition[k]) || 0;
                return (
                  <View key={k} style={styles.barreLigne}>
                    <Text style={styles.barreLibelle}>{k}</Text>
                    <Ionicons name="star" size={10} color={C.accent} />
                    <View style={styles.barreFond}>
                      <View style={[styles.barre, { width: `${(n / maxRepartition) * 100}%` }]} />
                    </View>
                    <Text style={styles.barreNombre}>{n}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {estConnecte ? (
            <TouchableOpacity
              style={styles.boutonAvis}
              onPress={() => {
                setCleAvisForm((k) => k + 1);
                setAvisFormOuvert(true);
              }}
              activeOpacity={0.85}
              testID="bouton-laisser-avis"
            >
              <Ionicons name="create-outline" size={18} color="#fff" />
              <Text style={styles.boutonAvisTexte}>{tr('Laisser un avis', 'Leave a review')}</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ marginTop: 14 }}>
              <ConnexionRequise
                compact
                message={tr('Connectez-vous pour laisser un avis sur cet artisan.', 'Sign in to leave a review for this artisan.')}
              />
            </View>
          )}

          {avis.length === 0 && !chargementAvis && !erreurAvis && (
            <Text style={[styles.texteDiscret, { textAlign: 'center', marginTop: 14 }]}>
              {tr(
                'Aucun avis pour le moment. Soyez le premier à partager votre expérience !',
                'No reviews yet. Be the first to share your experience!'
              )}
            </Text>
          )}
          {avis.map((a) => (
            <CarteAvis key={a.id_avis} avis={a} />
          ))}
          {chargementAvis && <ActivityIndicator color={C.primaire} style={{ marginVertical: 14 }} />}
          {erreurAvis && !chargementAvis && (
            <TouchableOpacity
              style={styles.voirPlus}
              onPress={() => chargerAvis(artisan.id_artisan, avis.length === 0 ? 1 : (metaAvis?.current_page ?? 0) + 1)}
            >
              <Ionicons name="refresh" size={15} color={C.primaire} />
              <Text style={styles.voirPlusTexte}>{tr('Impossible de charger les avis — réessayer', 'Unable to load reviews — try again')}</Text>
            </TouchableOpacity>
          )}
          {!chargementAvis && !erreurAvis && metaAvis && metaAvis.current_page < metaAvis.last_page && (
            <TouchableOpacity
              style={styles.voirPlus}
              onPress={() => chargerAvis(artisan.id_artisan, metaAvis.current_page + 1)}
              testID="bouton-voir-plus-avis"
            >
              <Text style={styles.voirPlusTexte}>{tr('Voir plus d’avis', 'See more reviews')}</Text>
              <Ionicons name="chevron-down" size={15} color={C.primaire} />
            </TouchableOpacity>
          )}
        </Section>

        {/* ── Localisation ── */}
        {((artisan.latitude !== null && artisan.latitude !== undefined) || !!adresseComplete) && (
          <Section titre={tr('Localisation', 'Location')} icone="location-outline" testID="section-localisation">
            {!!adresseComplete && (
              <View style={styles.adresse}>
                <Ionicons name="home-outline" size={15} color={C.accent} />
                <Text style={styles.adresseTexte}>{adresseComplete}</Text>
              </View>
            )}
            <CarteArtisan latitude={artisan.latitude} longitude={artisan.longitude} adresse={adresseComplete} />
          </Section>
        )}
      </Animated.ScrollView>

      {/* ── Barre haute (fixe) ── */}
      <Animated.View
        style={[styles.enteteCompact, { height: insets.top + 66, opacity: opaciteBarre, paddingTop: insets.top + 12, pointerEvents: 'none' }]}
      >
        <Text style={styles.enteteCompactTitre} numberOfLines={1}>
          {artisan.nom_affiche}
        </Text>
      </Animated.View>
      <View style={[styles.barreHaut, { top: insets.top + 12, pointerEvents: 'box-none' }]}>
        <TouchableOpacity style={styles.boutonRond} onPress={revenir} accessibilityLabel={tr('Retour', 'Back')} testID="bouton-retour">
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={styles.favoriHaut}>
          <View style={styles.boutonRond}>
            <FavoriBouton type="artisan" id={artisan.id_artisan} taille={21} couleur="#fff" />
          </View>
          <TouchableOpacity style={styles.boutonRond} onPress={partager} accessibilityLabel={tr('Partager', 'Share')}>
            <Ionicons name="share-social" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {realisationOuverte && (
        <RealisationModal
          key={`realisation-${realisationOuverte.id_realisation}`}
          visible
          realisation={realisationOuverte}
          onFermer={() => setRealisationOuverte(null)}
          onCommentaireAjoute={surCommentaireAjoute}
        />
      )}

      {galerieIndex !== null && (
        <GalerieViewer key={`galerie-${galerieIndex}`} visible images={imagesGalerie} indexInitial={galerieIndex} onFermer={() => setGalerieIndex(null)} />
      )}

      <AvisForm
        key={`avis-${cleAvisForm}`}
        visible={avisFormOuvert}
        idArtisan={artisan.id_artisan}
        nomArtisan={artisan.nom_affiche}
        onFermer={() => setAvisFormOuvert(false)}
        onPublie={surAvisPublie}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: FORM_COLORS.espace },
  centre: { alignItems: 'center', justifyContent: 'center' },

  etat: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: FORM_COLORS.espace, paddingHorizontal: 30, gap: 10 },
  etatIcone: { width: 88, height: 88, borderRadius: 44, backgroundColor: C.bleuClair, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  etatTitre: { fontSize: 20, fontWeight: '800', color: C.texte },
  etatTexte: { fontSize: 14, color: C.sous, textAlign: 'center', lineHeight: 20 },
  etatBouton: { backgroundColor: C.primaire, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24, marginTop: 8 },
  etatBoutonTexte: { color: '#fff', fontWeight: '800', fontSize: 14 },

  barreHaut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  enteteCompact: {
    position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: C.primaire, paddingHorizontal: 70,
    alignItems: 'center', justifyContent: 'flex-start',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 6,
  },
  enteteCompactTitre: { color: '#fff', fontSize: 16, fontWeight: '800', lineHeight: 42 },
  boutonRond: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(4,58,91,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  boutonRondClair: { position: 'absolute', left: 16, backgroundColor: C.bleuClair },

  couverture: { height: 210, backgroundColor: C.primaire, overflow: 'hidden' },
  filigrane: { position: 'absolute', right: -20, bottom: -30 },
  // Au-dessus de la partie recouverte par la carte d'identité (marginTop: -36).
  categorie: {
    position: 'absolute', right: 16, bottom: 48, maxWidth: '62%', flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(4,58,91,0.72)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  categorieTexte: { color: '#fff', fontSize: 11.5, fontWeight: '700', flexShrink: 1 },

  identite: {
    backgroundColor: '#fff', marginTop: -36, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20,
    paddingBottom: 20,
  },
  avatarLigne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: -50 },
  avatar: {
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 8,
  },
  avatarVerifie: { position: 'absolute', right: 0, bottom: 4, backgroundColor: '#fff', borderRadius: 14 },
  dispo: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginBottom: 6 },
  dispoTexte: { fontSize: 12, fontWeight: '800' },
  nom: { fontSize: 24, fontWeight: '900', color: C.texte, letterSpacing: -0.5, marginTop: 12 },
  nomPersonne: { fontSize: 13, color: C.muted, fontWeight: '600', marginTop: 2 },
  metiers: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metier: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.bleuClair, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 14,
  },
  metierPrincipal: { backgroundColor: C.primaire },
  metierTexte: { fontSize: 12, fontWeight: '700', color: C.primaire },
  noteLigne: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  noteValeur: { fontSize: 15, fontWeight: '900', color: C.texte },
  noteNombre: { fontSize: 13, color: C.muted, fontWeight: '600' },
  lieuLigne: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  lieuTexte: { fontSize: 13, color: C.sous, fontWeight: '600', flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  badgeTexte: { fontSize: 11, fontWeight: '700' },
  stats: {
    flexDirection: 'row', backgroundColor: '#f8fafc', borderRadius: 18, paddingVertical: 14, marginTop: 16, borderWidth: 1,
    borderColor: C.bordure,
  },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  statBordure: { borderRightWidth: 1, borderRightColor: C.bordure },
  statValeur: { fontSize: 15, fontWeight: '800', color: C.texte },
  statLibelle: { fontSize: 9.5, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.2 },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 18 },
  action: { alignItems: 'center', gap: 6, minWidth: 64 },
  actionIcone: {
    width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4,
  },
  actionTexte: { fontSize: 12, fontWeight: '700', color: C.texte },
  masque: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.bleuClair, borderRadius: 14, padding: 12, marginTop: 16,
  },
  masqueTexte: { flex: 1, fontSize: 13, color: C.primaire, fontWeight: '600', lineHeight: 18 },
  boutonDevis: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.accent, borderRadius: 16,
    height: 52, marginTop: 14,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  boutonDevisTexte: { color: '#fff', fontSize: 16, fontWeight: '800' },
  favoriHaut: { flexDirection: 'row', gap: 10 },
  liens: { flexDirection: 'row', gap: 10, marginTop: 16 },
  lien: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10,
    borderRadius: 14, borderWidth: 1.5, borderColor: C.bordure,
  },
  lienTexte: { fontSize: 13, fontWeight: '700', color: C.texte },

  section: {
    backgroundColor: '#fff', marginHorizontal: 14, marginTop: 14, borderRadius: 24, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  sectionEntete: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  sectionIcone: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.bleuClair, alignItems: 'center', justifyContent: 'center' },
  sectionTitre: { fontSize: 17, fontWeight: '800', color: C.texte, letterSpacing: -0.2, flexShrink: 1 },
  sectionCompteur: { backgroundColor: C.accent, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, minWidth: 22, alignItems: 'center' },
  sectionCompteurTexte: { color: '#fff', fontSize: 11, fontWeight: '800' },

  bio: { fontSize: 14, color: C.sous, lineHeight: 22 },
  lireSuite: { alignSelf: 'flex-start', paddingVertical: 6 },
  lireSuiteTexte: { color: C.primaire, fontWeight: '800', fontSize: 13 },
  texteDiscret: { fontSize: 13, color: C.muted, lineHeight: 20 },
  infos: { marginTop: 12, gap: 12 },
  infoLigne: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  infoLibelle: { fontSize: 11, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  infoValeur: { fontSize: 14, color: C.texte, fontWeight: '600', marginTop: 1, lineHeight: 20 },

  realisations: { gap: 12, paddingRight: 4 },
  realisation: { width: 210, borderRadius: 18, backgroundColor: '#f8fafc', overflow: 'hidden', borderWidth: 1, borderColor: C.bordure },
  realisationImage: { height: 128, backgroundColor: C.bordure },
  realisationCompteur: {
    position: 'absolute', top: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(4,58,91,0.75)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10,
  },
  realisationCompteurTexte: { color: '#fff', fontSize: 11, fontWeight: '700' },
  realisationCorps: { padding: 10, gap: 4 },
  realisationTitre: { fontSize: 14, fontWeight: '800', color: C.texte, minHeight: 36 },
  realisationMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  realisationMetaTexte: { fontSize: 11.5, color: C.muted, fontWeight: '600', flexShrink: 1 },

  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tuile: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.bordure },
  tuileReste: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6,84,131,0.65)', alignItems: 'center', justifyContent: 'center' },
  tuileResteTexte: { color: '#fff', fontSize: 22, fontWeight: '900' },

  diplome: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  diplomeIcone: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.bleuClair, alignItems: 'center', justifyContent: 'center' },
  diplomeTitre: { fontSize: 14, fontWeight: '800', color: C.texte },
  diplomeMeta: { fontSize: 12, color: C.muted, fontWeight: '600', marginTop: 2 },
  diplomeVerifie: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#dcfce7', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  diplomeVerifieTexte: { fontSize: 10.5, fontWeight: '800', color: C.succes },

  resume: { flexDirection: 'row', gap: 16, alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 18, padding: 14 },
  resumeNote: { alignItems: 'center', gap: 4, minWidth: 90 },
  resumeValeur: { fontSize: 38, fontWeight: '900', color: C.texte, letterSpacing: -1 },
  resumeNombre: { fontSize: 12, color: C.muted, fontWeight: '600' },
  repartition: { flex: 1, gap: 5 },
  barreLigne: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  barreLibelle: { fontSize: 11, fontWeight: '800', color: C.sous, width: 8, textAlign: 'right' },
  barreFond: { flex: 1, height: 7, borderRadius: 4, backgroundColor: C.bordure, overflow: 'hidden' },
  barre: { height: '100%', borderRadius: 4, backgroundColor: C.accent },
  barreNombre: { fontSize: 11, color: C.muted, fontWeight: '700', width: 22, textAlign: 'right' },
  boutonAvis: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primaire, height: 48,
    borderRadius: 16, marginTop: 14, marginBottom: 6,
  },
  boutonAvisTexte: { color: '#fff', fontWeight: '800', fontSize: 15 },
  avis: { borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 14, marginTop: 12 },
  avisEntete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  avisAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avisAvatarTexte: { color: '#fff', fontWeight: '800', fontSize: 14 },
  avisNom: { fontSize: 14, fontWeight: '800', color: C.texte },
  avisDate: { fontSize: 11, color: C.muted, fontWeight: '500' },
  avisTexte: { fontSize: 13.5, color: C.sous, lineHeight: 20 },
  reponse: { marginTop: 10, marginLeft: 14, backgroundColor: C.bleuClair, borderRadius: 14, padding: 12, borderLeftWidth: 3, borderLeftColor: C.primaire },
  reponseEntete: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  reponseTitre: { fontSize: 12, fontWeight: '800', color: C.primaire },
  reponseTexte: { fontSize: 13, color: C.sous, lineHeight: 19 },
  voirPlus: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 10,
    borderRadius: 14, borderWidth: 1.5, borderColor: C.bordure,
  },
  voirPlusTexte: { color: C.primaire, fontWeight: '800', fontSize: 13 },

  adresse: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 12 },
  adresseTexte: { flex: 1, fontSize: 13.5, color: C.sous, fontWeight: '600', lineHeight: 19 },
});
