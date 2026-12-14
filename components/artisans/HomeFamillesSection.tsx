import { useLangue } from '@/i18n';
import { listerFamillesMetiers } from '@/services/artisansPublic';
import type { FamilleMetier, Metier } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import HomeArtisansSection, { CarteDevenirArtisan } from './HomeArtisansSection';
import { iconeFamille, iconeMetierPleine } from './MetierChips';
import { C, plurielTr } from './utils';

const MARGE = 20;
const ECART = 10;

const ARTISAN = 'artisan';
const ARTISAN_EN = ['tradesperson', 'tradespeople'] as const;

const ouvrirFamille = (f: FamilleMetier) =>
  router.push({ pathname: '/artisans', params: { famille: f.slug, metier: '' } } as unknown as Href);
const ouvrirMetier = (m: Metier) =>
  router.push({ pathname: '/artisans', params: { metier: m.slug, famille: '' } } as unknown as Href);

function CarteMetier({ metier, largeur }: { metier: Metier; largeur: number }) {
  const { tr, langue, champ } = useLangue();
  const [sansImage, setSansImage] = useState(!metier.image);
  const nombre = Number(metier.nombre_artisans) || 0;
  const nom = champ(metier, 'nom');

  return (
    <TouchableOpacity
      style={[styles.metier, { width: largeur }]}
      onPress={() => ouvrirMetier(metier)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${nom}${nombre ? `, ${plurielTr(nombre, ARTISAN, ARTISAN_EN, langue)}` : ''}`}
      testID={`metier-${metier.slug}`}
    >
      <View style={styles.metierImage}>
        {sansImage ? (
          <LinearGradient colors={[C.bleuClair, '#cfe1f1']} style={[StyleSheet.absoluteFill, styles.centre]}>
            <Ionicons name={iconeMetierPleine(metier)} size={30} color={C.primaire} />
          </LinearGradient>
        ) : (
          <Image
            source={{ uri: urlStockage(metier.image) ?? undefined }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onError={() => setSansImage(true)}
          />
        )}
      </View>
      <Text style={styles.metierNom} numberOfLines={2}>{nom}</Text>
      <Text style={styles.metierNombre} numberOfLines={1}>
        {nombre > 0 ? plurielTr(nombre, ARTISAN, ARTISAN_EN, langue) : tr('Bientôt', 'Coming soon')}
      </Text>
    </TouchableOpacity>
  );
}

function RangeeFamille({ famille, largeurCarte }: { famille: FamilleMetier; largeurCarte: number }) {
  const { tr, langue, champ } = useLangue();
  const image = urlStockage(famille.image);
  const nbArtisans = Number(famille.nombre_artisans) || 0;
  const nom = champ(famille, 'nom');
  const details = [
    plurielTr(famille.metiers.length, 'métier', 'trade', langue),
    nbArtisans > 0 ? plurielTr(nbArtisans, ARTISAN, ARTISAN_EN, langue) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.famille} testID={`famille-${famille.slug}`}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => ouvrirFamille(famille)}
        style={styles.entete}
        accessibilityRole="button"
        accessibilityLabel={`${nom}, ${details}`}
      >
        {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        <LinearGradient
          colors={['rgba(4,30,52,0.9)', 'rgba(6,84,131,0.55)', 'rgba(6,84,131,0.2)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.enteteContenu}>
          <View style={styles.enteteIcone}>
            <Ionicons name={iconeFamille(famille)} size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.enteteTitre} numberOfLines={2}>{nom}</Text>
            <Text style={styles.enteteDetails} numberOfLines={1}>{details}</Text>
          </View>
          <View style={styles.voirPlus}>
            <Text style={styles.voirPlusTexte}>{tr('Voir plus', 'See more')}</Text>
            <Ionicons name="arrow-forward" size={13} color={C.primaire} />
          </View>
        </View>
      </TouchableOpacity>

      <FlatList
        horizontal
        data={famille.metiers}
        keyExtractor={(m) => String(m.id_metier)}
        renderItem={({ item }) => <CarteMetier metier={item} largeur={largeurCarte} />}
        showsHorizontalScrollIndicator={false}
        snapToInterval={largeurCarte + ECART}
        decelerationRate="fast"
        contentContainerStyle={styles.rail}
      />
    </View>
  );
}

/**
 * Accueil : familles d'artisans (du plus d'artisans au moins, puis du plus
 * visité), chacune suivie de ses métiers (3 visibles, défilement à gauche).
 * Si l'API des familles ne répond pas, l'ancienne section d'artisans s'affiche.
 */
export default function HomeFamillesSection() {
  const { tr } = useLangue();
  const { width } = useWindowDimensions();
  const [familles, setFamilles] = useState<FamilleMetier[] | null>(null);
  const [repli, setRepli] = useState(false);
  const largeurCarte = Math.floor((width - MARGE * 2 - ECART * 2) / 3);

  useEffect(() => {
    let actif = true;
    listerFamillesMetiers()
      .then((liste) => {
        if (!actif) return;
        if (liste.length) setFamilles(liste);
        else setRepli(true);
      })
      .catch(() => actif && setRepli(true));
    return () => {
      actif = false;
    };
  }, []);

  if (repli) return <HomeArtisansSection />;
  if (!familles) return null;

  return (
    <View style={styles.section} testID="home-familles">
      <View style={styles.titreLigne}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titre}>{tr('Artisans par domaine', 'Tradespeople by field')}</Text>
          <Text style={styles.sousTitre} numberOfLines={1}>
            {tr('Choisissez un métier près de chez vous', 'Choose a trade near you')}
          </Text>
        </View>
        <TouchableOpacity style={styles.voirTout} onPress={() => router.push('/artisans' as Href)} activeOpacity={0.7}>
          <Text style={styles.voirToutTexte}>{tr('Voir tout', 'See all')}</Text>
          <Ionicons name="arrow-forward" size={14} color={C.primaire} />
        </TouchableOpacity>
      </View>

      {familles.map((f) => (
        <RangeeFamille key={f.id_famille} famille={f} largeurCarte={largeurCarte} />
      ))}

      <CarteDevenirArtisan />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 10 },
  titreLigne: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: MARGE,
    marginBottom: 12,
    gap: 10,
  },
  titre: { fontSize: 20, fontWeight: '800', color: C.texte, letterSpacing: -0.3, lineHeight: 24 },
  sousTitre: { fontSize: 12, color: C.muted, marginTop: 2, fontWeight: '500' },
  voirTout: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.bleuClair,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  voirToutTexte: { color: C.primaire, fontSize: 13, fontWeight: '700' },
  famille: { marginBottom: 20 },
  entete: {
    marginHorizontal: MARGE,
    height: 86,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: C.primaire,
    justifyContent: 'center',
  },
  enteteContenu: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  enteteIcone: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enteteTitre: { color: '#fff', fontSize: 15, fontWeight: '800', lineHeight: 19 },
  enteteDetails: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  voirPlus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  voirPlusTexte: { color: C.primaire, fontSize: 12, fontWeight: '800' },
  rail: { paddingHorizontal: MARGE, paddingTop: 10, gap: ECART },
  metier: {
    backgroundColor: C.carte,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 6,
  },
  metierImage: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.bleuClair, overflow: 'hidden' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  metierNom: { fontSize: 12, fontWeight: '700', color: C.texte, paddingHorizontal: 7, paddingTop: 6, lineHeight: 15, minHeight: 36 },
  metierNombre: { fontSize: 10.5, fontWeight: '600', color: C.muted, paddingHorizontal: 7, paddingBottom: 8 },
});
