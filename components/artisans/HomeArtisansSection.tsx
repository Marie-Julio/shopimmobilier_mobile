import { useLangue } from '@/i18n';
import { listerArtisansVedette, listerMetiers } from '@/services/artisansPublic';
import type { ArtisanCard as ArtisanCardType, Metier } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { Href, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ArtisanCard from './ArtisanCard';
import MetierChips from './MetierChips';
import { C } from './utils';

export const cheminArtisan = (slug: string) => `/artisans/${encodeURIComponent(slug)}` as Href;
export const CHEMIN_ESPACE_ARTISAN = '/artisan-espace' as Href;

/** Section « Artisans qualifiés » de l'accueil (masquée si l'API ne renvoie rien). */
export default function HomeArtisansSection() {
  const { tr } = useLangue();
  const [metiers, setMetiers] = useState<Metier[]>([]);
  const [vedettes, setVedettes] = useState<ArtisanCardType[]>([]);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    let actif = true;
    Promise.allSettled([listerMetiers(), listerArtisansVedette(8)]).then(([m, v]) => {
      if (!actif) return;
      if (m.status === 'fulfilled') setMetiers(m.value.filter((x) => (x.nombre_artisans ?? 1) > 0));
      if (v.status === 'fulfilled') setVedettes(v.value);
      setPret(true);
    });
    return () => {
      actif = false;
    };
  }, []);

  if (!pret || (metiers.length === 0 && vedettes.length === 0)) return null;

  return (
    <View style={styles.section} testID="home-artisans">
      <View style={styles.entete}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titre}>{tr('Artisans qualifiés', 'Skilled tradespeople')}</Text>
          <Text style={styles.sousTitre} numberOfLines={1}>
            {tr('Plombiers, électriciens, maçons…', 'Plumbers, electricians, masons…')}
          </Text>
        </View>
        <TouchableOpacity style={styles.voirTout} onPress={() => router.push('/artisans' as Href)} activeOpacity={0.7}>
          <Text style={styles.voirToutTexte}>{tr('Voir tout', 'See all')}</Text>
          <Ionicons name="arrow-forward" size={14} color={C.primaire} />
        </TouchableOpacity>
      </View>

      {metiers.length > 0 && (
        <MetierChips
          metiers={metiers}
          afficherTous={false}
          afficherCompteurs={false}
          onSelect={(slug) => {
            if (slug) router.push({ pathname: '/artisans', params: { metier: slug } } as unknown as Href);
          }}
          contentContainerStyle={styles.puces}
        />
      )}

      {vedettes.length > 0 && (
        <FlatList
          horizontal
          data={vedettes}
          keyExtractor={(a) => String(a.id_artisan)}
          renderItem={({ item }) => (
            <ArtisanCard artisan={item} variante="compacte" onPress={() => router.push(cheminArtisan(item.slug))} />
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.liste}
        />
      )}

      <CarteDevenirArtisan />
    </View>
  );
}

/** Bandeau « Vous êtes artisan ? » vers l'espace artisan. */
export function CarteDevenirArtisan() {
  const { tr } = useLangue();
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => router.push(CHEMIN_ESPACE_ARTISAN)}
      style={styles.ctaWrap}
      testID="cta-espace-artisan"
    >
      <LinearGradient colors={['#B45309', C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
        <View style={styles.ctaIcone}>
          <Ionicons name="hammer" size={24} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.ctaTitre}>{tr('Vous êtes artisan ?', 'Are you a tradesperson?')}</Text>
          <Text style={styles.ctaTexte}>
            {tr(
              'Créez votre profil gratuit et recevez des clients près de chez vous.',
              'Create your free profile and get customers near you.'
            )}
          </Text>
        </View>
        <View style={styles.ctaFleche}>
          <Ionicons name="arrow-forward" size={18} color={C.accent} />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 10 },
  entete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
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
  puces: { paddingHorizontal: 20, paddingBottom: 10 },
  liste: { paddingLeft: 20, paddingRight: 8, paddingTop: 4, paddingBottom: 6, gap: 14 },
  ctaWrap: { marginHorizontal: 20, marginTop: 6, marginBottom: 16, borderRadius: 22, overflow: 'hidden' },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  ctaIcone: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTitre: { color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 2 },
  ctaTexte: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  ctaFleche: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
