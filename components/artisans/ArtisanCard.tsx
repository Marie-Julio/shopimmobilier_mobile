import FavoriBouton from '@/components/favoris/FavoriBouton';
import { champLocalise, useLangue, type Langue } from '@/i18n';
import { CanalContact, enregistrerContact } from '@/services/artisansPublic';
import type { ArtisanCard as ArtisanCardType } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AvatarArtisan from './AvatarArtisan';
import { iconeMetierPleine } from './MetierChips';
import StarRating from './StarRating';
import {
  C,
  formaterNote,
  IMAGE_ARTISAN_DEFAUT,
  infoDisponibilite,
  libelleExperience,
  localisationCourte,
  messageContactArtisan,
} from './utils';

interface Props {
  artisan: ArtisanCardType;
  onPress: () => void;
  /** 'grille' : carte verticale (liste en 2 colonnes, favoris) ; 'compacte' : accueil. */
  variante?: 'grille' | 'compacte';
  /** Largeur imposée (grille) ; sinon la carte occupe la place disponible. */
  largeur?: number;
}

/**
 * Message WhatsApp par défaut, en français. lienWhatsapp() le remplace automatiquement par sa version
 * dans la langue active ; pour l'obtenir directement : messageContactArtisan(langue) (./utils).
 */
export const MESSAGE_WHATSAPP = messageContactArtisan('fr');

/** Coordonnées masquées par le serveur (pas d'abonnement / pas de demande envoyée) : « Demander un devis ». */
export function contactMasque(artisan: ArtisanCardType): boolean {
  return Boolean((artisan as ArtisanCardType & { contact_masque?: boolean }).contact_masque);
}

/** Ouvre le formulaire de demande de devis (connexion demandée si besoin). */
export function demanderDevis(artisan: Pick<ArtisanCardType, 'id_artisan'>) {
  router.push(`/demande-devis/${artisan.id_artisan}` as Href);
}

/** Enregistre la mise en relation (statistique) puis ouvre l'application correspondante. */
export function contacterArtisan(artisan: Pick<ArtisanCardType, 'id_artisan'>, canal: CanalContact, url: string) {
  enregistrerContact(artisan.id_artisan, canal).catch(() => {});
  Linking.openURL(url).catch(() => {});
}

/** « Plombier à Nongo, Conakry · 3 ans d'exp. » / "Plumber in Nongo, Conakry · 3 yrs exp." */
function description(artisan: ArtisanCardType, langue: Langue): string {
  const metier = artisan.metier_principal ?? artisan.metiers?.[0] ?? null;
  const nomMetier = metier ? champLocalise(metier, 'nom', langue) : '';
  const lieu = localisationCourte(artisan);
  const experience = libelleExperience(artisan.annees_experience, langue);
  const debut = [nomMetier, lieu].filter(Boolean).join(nomMetier && lieu ? (langue === 'en' ? ' in ' : ' à ') : '');
  return [debut, experience].filter(Boolean).join(' · ') || (langue === 'en' ? 'Tradesperson in Guinea' : 'Artisan en Guinée');
}

export default function ArtisanCard({ artisan, onPress, variante = 'grille', largeur }: Props) {
  const { tr, langue, champ } = useLangue();
  const dispo = infoDisponibilite(artisan.disponibilite, langue);
  const metier = artisan.metier_principal ?? artisan.metiers?.[0] ?? null;

  if (variante === 'compacte') {
    const couverture = urlStockage(artisan.photo_couverture);
    const lieu = localisationCourte(artisan);
    return (
      <TouchableOpacity style={styles.compacte} onPress={onPress} activeOpacity={0.9} testID={`artisan-vedette-${artisan.slug}`}>
        <View style={styles.compacteCouverture}>
          {couverture ? (
            <Image source={{ uri: couverture }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          ) : (
            <LinearGradient colors={[C.primaire, C.primaireClair]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
              <Ionicons name={iconeMetierPleine(metier)} size={64} color="rgba(255,255,255,0.13)" style={styles.filigrane} />
            </LinearGradient>
          )}
          {artisan.en_vedette && (
            <View style={styles.vedette}>
              <Ionicons name="star" size={10} color="#fff" />
              <Text style={styles.vedetteTexte}>{tr('Vedette', 'Featured')}</Text>
            </View>
          )}
          <View style={styles.favoriCouverture}>
            <FavoriBouton type="artisan" id={artisan.id_artisan} taille={18} couleur="#fff" />
          </View>
        </View>
        <View style={styles.compacteAvatarWrap}>
          <AvatarArtisan nom={artisan.nom_affiche} photo={artisan.photo_profil} taille={58} bordure={3} />
          <View style={[styles.pastille, { backgroundColor: dispo.couleur }]} />
        </View>
        <View style={styles.compacteCorps}>
          <View style={styles.nomLigne}>
            <Text style={styles.compacteNom} numberOfLines={1}>{artisan.nom_affiche}</Text>
            {artisan.verifie && <Ionicons name="checkmark-circle" size={15} color={C.primaire} />}
          </View>
          {metier && (
            <Text style={styles.compacteMetier} numberOfLines={1}>{champ(metier, 'nom')}</Text>
          )}
          {artisan.nombre_avis > 0 ? (
            <View style={styles.noteLigne}>
              <StarRating note={artisan.note_moyenne} taille={12} />
              <Text style={styles.noteTexte}>
                {formaterNote(artisan.note_moyenne, langue)} <Text style={styles.noteNombre}>({artisan.nombre_avis})</Text>
              </Text>
            </View>
          ) : (
            <Text style={styles.nouveau}>{tr('Nouveau · aucun avis', 'New · no reviews')}</Text>
          )}
          {!!lieu && (
            <View style={styles.infoLigne}>
              <Ionicons name="location-sharp" size={12} color={C.accent} />
              <Text style={styles.infoTexte} numberOfLines={1}>{lieu}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // Carte « profil » : photo encadrée, nom + badge, description, compteurs et bouton « Voir + ».
  const photo = urlStockage(artisan.photo_profil) || urlStockage(artisan.photo_couverture);
  const nbAvis = Number(artisan.nombre_avis) || 0;
  const nbRealisations = Number(artisan.nombre_realisations) || 0;

  return (
    <TouchableOpacity
      style={[styles.grille, largeur ? { width: largeur } : styles.grilleFlexible]}
      onPress={onPress}
      activeOpacity={0.92}
      accessibilityRole="button"
      accessibilityLabel={`${artisan.nom_affiche}${metier ? `, ${champ(metier, 'nom')}` : ''}`}
      testID={`artisan-${artisan.slug}`}
    >
      <View style={styles.photoCadre}>
        <Image
          source={photo ? { uri: photo } : IMAGE_ARTISAN_DEFAUT}
          placeholder={IMAGE_ARTISAN_DEFAUT}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="top"
          transition={200}
        />
        <View style={styles.favoriPhoto}>
          <FavoriBouton type="artisan" id={artisan.id_artisan} taille={17} couleur="#fff" />
        </View>
        <View style={[styles.dispoPhoto, { backgroundColor: dispo.couleur }]} accessibilityLabel={dispo.libelle} />
      </View>

      <View style={styles.grilleCorps}>
        <View style={styles.nomLigne}>
          <Text style={styles.grilleNom} numberOfLines={1}>{artisan.nom_affiche}</Text>
          {artisan.verifie && (
            <Ionicons name="checkmark-circle" size={16} color={C.succes} accessibilityLabel={tr('Profil vérifié', 'Verified profile')} />
          )}
        </View>
        <Text style={styles.grilleDescription} numberOfLines={2}>{description(artisan, langue)}</Text>

        <View style={styles.grilleBas}>
          <View style={styles.compteurs}>
            <View
              style={styles.compteur}
              accessibilityLabel={tr(`${nbAvis} avis`, `${nbAvis} review${nbAvis === 1 ? '' : 's'}`)}
            >
              <Ionicons name="chatbubble-outline" size={13} color={C.muted} />
              <Text style={styles.compteurTexte}>{nbAvis}</Text>
            </View>
            <View
              style={styles.compteur}
              accessibilityLabel={tr(`${nbRealisations} réalisations`, `${nbRealisations} project${nbRealisations === 1 ? '' : 's'}`)}
            >
              <Ionicons name="images-outline" size={13} color={C.muted} />
              <Text style={styles.compteurTexte}>{nbRealisations}</Text>
            </View>
          </View>
          <View style={styles.voir}>
            <Text style={styles.voirTexte}>{tr('Voir', 'View')}</Text>
            <Ionicons name="add" size={14} color={C.texte} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/** Carte fantôme animée affichée pendant le chargement (format grille). */
export function ArtisanCardSkeleton({ largeur }: { largeur?: number }) {
  const opacite = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(opacite, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacite, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ])
    );
    boucle.start();
    return () => boucle.stop();
  }, [opacite]);

  return (
    <Animated.View style={[styles.grille, largeur ? { width: largeur } : styles.grilleFlexible, { opacity: opacite }]}>
      <View style={[styles.photoCadre, styles.squelette]} />
      <View style={[styles.grilleCorps, { gap: 8 }]}>
        <View style={[styles.squelette, { width: '75%', height: 14 }]} />
        <View style={[styles.squelette, { width: '95%', height: 10 }]} />
        <View style={[styles.squelette, { width: '60%', height: 10 }]} />
        <View style={[styles.squelette, { width: '100%', height: 28, borderRadius: 14, marginTop: 4 }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Carte « profil » (grille)
  grille: {
    backgroundColor: C.carte,
    borderRadius: 24,
    padding: 7,
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  grilleFlexible: { flex: 1 },
  photoCadre: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
  },
  favoriPhoto: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(15,23,42,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispoPhoto: {
    position: 'absolute',
    left: 9,
    top: 9,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  grilleCorps: { paddingHorizontal: 7, paddingTop: 10, paddingBottom: 5 },
  grilleNom: { fontSize: 15, fontWeight: '700', color: C.texte, flexShrink: 1, letterSpacing: -0.2 },
  grilleDescription: { fontSize: 12, color: C.muted, lineHeight: 16, marginTop: 2, minHeight: 32 },
  grilleBas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 6 },
  compteurs: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  compteur: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  compteurTexte: { fontSize: 12, fontWeight: '600', color: C.sous },
  voir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#f1f5f9',
    borderRadius: 999,
    paddingLeft: 11,
    paddingRight: 8,
    paddingVertical: 6,
  },
  voirTexte: { fontSize: 12.5, fontWeight: '700', color: C.texte },
  squelette: { backgroundColor: '#e2e8f0', borderRadius: 6 },

  // Commun
  nomLigne: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 3 },
  infoLigne: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 },
  infoTexte: { fontSize: 12, color: C.sous, fontWeight: '500', flexShrink: 1 },
  noteLigne: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  noteTexte: { fontSize: 12, fontWeight: '800', color: C.texte },
  noteNombre: { fontWeight: '500', color: C.muted },
  nouveau: { fontSize: 12, fontWeight: '700', color: C.succes, marginTop: 2 },
  pastille: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: '#fff',
    right: 2,
    bottom: 2,
  },

  // Variante compacte (accueil, repli)
  compacte: {
    width: 190,
    backgroundColor: C.carte,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
    marginBottom: 12,
  },
  compacteCouverture: { height: 78, backgroundColor: C.primaire, overflow: 'hidden' },
  filigrane: { position: 'absolute', right: -6, bottom: -14 },
  favoriCouverture: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  vedette: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.accent,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 9,
    zIndex: 2,
  },
  vedetteTexte: { color: '#fff', fontSize: 10, fontWeight: '800' },
  compacteAvatarWrap: { marginTop: -32, marginLeft: 14, alignSelf: 'flex-start' },
  compacteCorps: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14 },
  compacteNom: { fontSize: 15, fontWeight: '800', color: C.texte, flexShrink: 1 },
  compacteMetier: { fontSize: 12, fontWeight: '700', color: C.primaire, marginBottom: 5 },
});
