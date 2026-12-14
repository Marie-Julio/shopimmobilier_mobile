import ArtisanCard, { ArtisanCardSkeleton } from '@/components/artisans/ArtisanCard';
import FiltresArtisansModal, { compterFiltresActifs, retirerFiltresModal } from '@/components/artisans/FiltresArtisansModal';
import { cheminArtisan, CHEMIN_ESPACE_ARTISAN } from '@/components/artisans/HomeArtisansSection';
import MetierChips from '@/components/artisans/MetierChips';
import { C, ESPACE_BARRE_ONGLETS } from '@/components/artisans/utils';
import BoutonCompte from '@/components/compte/BoutonCompte';
import { FORM_COLORS } from '@/components/form';
import { trad, useLangue } from '@/i18n';
import { listerArtisans, listerMetiers, listerVillesArtisans } from '@/services/artisansPublic';
import type { ArtisanCard as ArtisanCardType, FiltresArtisans, Metier, PaginationMeta } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAR_PAGE = 12;

type Etat = 'chargement' | 'plus' | 'actualisation' | 'pret';
type Tri = NonNullable<FiltresArtisans['tri']>;

/** Libellés des tris (mêmes valeurs que OPTIONS_TRI de FiltresArtisansModal). */
const LIBELLES_TRI: Record<Tri, { fr: string; en: string }> = {
  pertinence: { fr: 'Pertinence', en: 'Relevance' },
  note: { fr: 'Mieux notés', en: 'Top rated' },
  avis: { fr: "Plus d'avis", en: 'Most reviews' },
  recent: { fr: 'Plus récents', en: 'Newest' },
  experience: { fr: 'Expérience', en: 'Experience' },
  distance: { fr: 'Près de moi', en: 'Near me' },
};

function useDebounce<T>(valeur: T, delai: number): T {
  const [differee, setDifferee] = useState(valeur);
  useEffect(() => {
    const t = setTimeout(() => setDifferee(valeur), delai);
    return () => clearTimeout(t);
  }, [valeur, delai]);
  return differee;
}

function premierParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default function ArtisansScreen() {
  const params = useLocalSearchParams<{ metier?: string; q?: string; famille?: string }>();
  const paramMetier = premierParam(params.metier);
  const paramFamille = premierParam(params.famille);
  const paramQ = premierParam(params.q);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { tr, champ } = useLangue();
  // Grille de 2 cartes : marges de 16 et écart de 12.
  const largeurCarte = Math.floor((width - 32 - 12) / 2);

  const [filtres, setFiltres] = useState<FiltresArtisans>(() => ({
    metier: paramMetier || undefined,
    famille: paramFamille || undefined,
    q: paramQ?.trim() || undefined,
  }));
  const [recherche, setRecherche] = useState(paramQ ?? '');
  const rechercheDifferee = useDebounce(recherche.trim(), 450);

  const [metiers, setMetiers] = useState<Metier[]>([]);
  const [villes, setVilles] = useState<string[]>([]);

  const [artisans, setArtisans] = useState<ArtisanCardType[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [etat, setEtat] = useState<Etat>('chargement');
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurPlus, setErreurPlus] = useState(false);
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [cleFiltres, setCleFiltres] = useState(0);

  const requete = useRef(0);
  const enCours = useRef(false);
  const listeRef = useRef<FlatList<ArtisanCardType>>(null);

  // Paramètres de route (section d'accueil, liens) → filtres.
  useEffect(() => {
    if (paramMetier === undefined) return;
    setFiltres((f) => ((f.metier ?? '') === paramMetier ? f : { ...f, metier: paramMetier || undefined }));
  }, [paramMetier]);

  useEffect(() => {
    if (paramFamille === undefined) return;
    setFiltres((f) => ((f.famille ?? '') === paramFamille ? f : { ...f, famille: paramFamille || undefined }));
  }, [paramFamille]);

  useEffect(() => {
    if (paramQ !== undefined) setRecherche(paramQ);
  }, [paramQ]);

  useEffect(() => {
    setFiltres((f) => ((f.q ?? '') === rechercheDifferee ? f : { ...f, q: rechercheDifferee || undefined }));
  }, [rechercheDifferee]);

  const chargerReferentiels = useCallback(() => {
    listerMetiers().then(setMetiers).catch(() => {});
    listerVillesArtisans().then(setVilles).catch(() => {});
  }, []);

  useEffect(() => {
    chargerReferentiels();
  }, [chargerReferentiels]);

  const charger = useCallback(
    async (page: number, mode: Exclude<Etat, 'pret'>) => {
      const id = ++requete.current;
      enCours.current = true;
      setEtat(mode);
      setErreurPlus(false);
      if (page === 1) setErreur(null);
      try {
        const res = await listerArtisans({ ...filtres, page, per_page: PAR_PAGE });
        if (id !== requete.current) return;
        setArtisans((prec) =>
          page === 1 ? res.data : [...prec, ...res.data.filter((a) => !prec.some((p) => p.id_artisan === a.id_artisan))]
        );
        setMeta(res.meta);
      } catch (e: any) {
        if (id !== requete.current) return;
        if (page === 1) {
          setErreur(e?.message || trad('Impossible de charger les artisans.', 'Unable to load artisans.'));
          setArtisans([]);
          setMeta(null);
        } else {
          setErreurPlus(true);
        }
      } finally {
        if (id === requete.current) {
          enCours.current = false;
          setEtat('pret');
        }
      }
    },
    [filtres]
  );

  useEffect(() => {
    listeRef.current?.scrollToOffset({ offset: 0, animated: false });
    charger(1, 'chargement');
  }, [charger]);

  const chargerPlus = () => {
    if (enCours.current || erreurPlus || !meta || meta.current_page >= meta.last_page) return;
    charger(meta.current_page + 1, 'plus');
  };

  const actualiser = () => {
    if (metiers.length === 0 || villes.length === 0) chargerReferentiels();
    charger(1, 'actualisation');
  };

  const choisirMetier = (slug: string | null) => {
    setFiltres((f) => ({ ...f, metier: slug ?? undefined }));
    router.setParams({ metier: slug ?? '' });
  };

  const ouvrirFiltres = () => {
    setCleFiltres((k) => k + 1);
    setFiltresOuverts(true);
  };

  const toutEffacer = () => {
    setRecherche('');
    setFiltres({});
    router.setParams({ metier: '', q: '', famille: '' });
  };

  const retirer = (cles: (keyof FiltresArtisans)[]) => {
    if (cles.includes('famille')) router.setParams({ famille: '' });
    setFiltres((f) => {
      const copie = { ...f };
      cles.forEach((c) => delete copie[c]);
      if (cles.includes('tri')) {
        delete copie.lat;
        delete copie.lng;
        delete copie.rayon_km;
      }
      return copie;
    });
  };

  const nbFiltres = compterFiltresActifs(filtres);
  const metierActif = metiers.find((m) => m.slug === filtres.metier || String(m.id_metier) === filtres.metier);
  const familleActive = filtres.famille
    ? metiers.find((m) => m.famille && (m.famille.slug === filtres.famille || String(m.famille.id_famille) === filtres.famille))
        ?.famille ?? null
    : null;
  // Famille choisie (« Voir plus » de l'accueil) : seules ses puces métiers sont proposées.
  const metiersAffiches = familleActive ? metiers.filter((m) => m.famille?.id_famille === familleActive.id_famille) : metiers;
  const filtresPresents = nbFiltres > 0 || !!filtres.metier || !!filtres.q || !!filtres.famille;

  const puces: { cle: string; libelle: string; cles: (keyof FiltresArtisans)[] }[] = [];
  if (filtres.famille) puces.push({ cle: 'famille', libelle: familleActive ? champ(familleActive, 'nom') : filtres.famille, cles: ['famille'] });
  if (filtres.tri && filtres.tri !== 'pertinence') {
    const tri = LIBELLES_TRI[filtres.tri];
    puces.push({
      cle: 'tri',
      libelle: `${tri ? tr(tri.fr, tri.en) : filtres.tri}${filtres.tri === 'distance' && filtres.rayon_km ? ` (${filtres.rayon_km} km)` : ''}`,
      cles: ['tri'],
    });
  }
  if (filtres.ville) puces.push({ cle: 'ville', libelle: filtres.ville, cles: ['ville'] });
  if (filtres.commune) puces.push({ cle: 'commune', libelle: filtres.commune, cles: ['commune'] });
  if (filtres.note_min) puces.push({ cle: 'note', libelle: tr(`${filtres.note_min}★ et +`, `${filtres.note_min}★ & up`), cles: ['note_min'] });
  if (filtres.disponible) puces.push({ cle: 'dispo', libelle: tr('Disponibles', 'Available'), cles: ['disponible'] });
  if (filtres.verifie) puces.push({ cle: 'verifie', libelle: tr('Vérifiés', 'Verified'), cles: ['verifie'] });

  const chargementInitial = etat === 'chargement';
  const total = meta?.total ?? artisans.length;

  const entete = (
    <LinearGradient
      colors={['#065483', '#0b3d63']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.entete, { paddingTop: insets.top + 14 }]}
    >
      <View style={styles.enteteLigne}>
        <Text style={[styles.titre, { flex: 1 }]}>Artisans</Text>
        <TouchableOpacity
          style={styles.boutonEspace}
          onPress={() => router.push(CHEMIN_ESPACE_ARTISAN)}
          activeOpacity={0.85}
          testID="bouton-espace-artisan"
        >
          <Ionicons name="person-circle-outline" size={17} color={C.primaire} />
          <Text style={styles.boutonEspaceTexte}>{tr('Espace artisan', 'Artisan area')}</Text>
        </TouchableOpacity>
        <BoutonCompte variante="clair" taille={38} />
      </View>
      <Text style={styles.sousTitre} numberOfLines={1}>
        {tr('Plombiers, électriciens, maçons… près de chez vous', 'Plumbers, electricians, masons… near you')}
      </Text>

      <View style={styles.rechercheLigne}>
        <View style={styles.recherche}>
          <Ionicons name="search-outline" size={18} color={C.primaire} />
          <TextInput
            style={styles.rechercheTexte}
            placeholder={tr('Nom, métier, quartier…', 'Name, trade, neighbourhood…')}
            placeholderTextColor={C.muted}
            value={recherche}
            onChangeText={setRecherche}
            returnKeyType="search"
            autoCorrect={false}
            testID="recherche-artisans"
          />
          {!!recherche && (
            <TouchableOpacity onPress={() => setRecherche('')} hitSlop={8} accessibilityLabel={tr('Effacer la recherche', 'Clear search')}>
              <Ionicons name="close-circle" size={18} color={C.muted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.boutonFiltres}
          onPress={ouvrirFiltres}
          accessibilityLabel={tr('Filtres', 'Filters')}
          testID="bouton-filtres"
        >
          <Ionicons name="options-outline" size={22} color="#fff" />
          {nbFiltres > 0 && (
            <View style={styles.pastilleFiltres}>
              <Text style={styles.pastilleFiltresTexte}>{nbFiltres}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );

  const etatVide = erreur ? (
    <View style={styles.vide}>
      <View style={[styles.videIcone, { backgroundColor: '#fee2e2' }]}>
        <Ionicons name="cloud-offline-outline" size={40} color={C.danger} />
      </View>
      <Text style={styles.videTitre}>{tr('Chargement impossible', 'Unable to load')}</Text>
      <Text style={styles.videTexte}>{erreur}</Text>
      <TouchableOpacity style={styles.videBouton} onPress={() => charger(1, 'chargement')} testID="bouton-reessayer">
        <Ionicons name="refresh" size={16} color="#fff" />
        <Text style={styles.videBoutonTexte}>{tr('Réessayer', 'Try again')}</Text>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.vide}>
      <View style={styles.videIcone}>
        <Ionicons name="construct-outline" size={40} color={C.primaire} />
      </View>
      <Text style={styles.videTitre}>{tr('Aucun artisan trouvé', 'No artisans found')}</Text>
      <Text style={styles.videTexte}>
        {filtresPresents
          ? tr(
              'Essayez un autre métier, élargissez la zone ou retirez des filtres.',
              'Try another trade, widen the area or remove some filters.'
            )
          : tr('Les premiers artisans arrivent bientôt. Revenez vite !', 'The first artisans are coming soon. Check back soon!')}
      </Text>
      {filtresPresents && (
        <TouchableOpacity style={styles.videBouton} onPress={toutEffacer} testID="bouton-effacer-filtres">
          <Ionicons name="refresh" size={16} color="#fff" />
          <Text style={styles.videBoutonTexte}>{tr('Réinitialiser la recherche', 'Reset search')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.racine}>
      {entete}

      <View style={styles.zoneMetiers}>
        <MetierChips metiers={metiersAffiches} selection={filtres.metier ?? null} onSelect={choisirMetier} />
      </View>

      {puces.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.puces} contentContainerStyle={styles.pucesContenu}>
          {puces.map((p) => (
            <TouchableOpacity key={p.cle} style={styles.puce} onPress={() => retirer(p.cles)} testID={`puce-${p.cle}`}>
              <Text style={styles.puceTexte}>{p.libelle}</Text>
              <Ionicons name="close" size={13} color={C.primaire} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={() => {
              if (filtres.famille) router.setParams({ famille: '' });
              setFiltres((f) => {
                const reste = retirerFiltresModal(f);
                delete reste.famille;
                return reste;
              });
            }}
            style={styles.puceEffacer}
          >
            <Text style={styles.puceEffacerTexte}>{tr('Tout effacer', 'Clear all')}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {chargementInitial ? (
        <View style={[styles.liste, styles.grilleSquelette]}>
          {[0, 1, 2, 3].map((i) => (
            <ArtisanCardSkeleton key={i} largeur={largeurCarte} />
          ))}
        </View>
      ) : (
        <FlatList
          ref={listeRef}
          data={artisans}
          keyExtractor={(a) => String(a.id_artisan)}
          numColumns={2}
          columnWrapperStyle={styles.colonnes}
          renderItem={({ item }) => (
            <ArtisanCard artisan={item} largeur={largeurCarte} onPress={() => router.push(cheminArtisan(item.slug))} />
          )}
          contentContainerStyle={[styles.liste, { paddingBottom: ESPACE_BARRE_ONGLETS }]}
          ListHeaderComponent={
            !erreur && artisans.length > 0 ? (
              <View style={styles.resultats}>
                <Text style={styles.resultatsTexte} testID="nombre-resultats">
                  {tr(`${total} artisan${total > 1 ? 's' : ''}`, `${total} artisan${total === 1 ? '' : 's'}`)}
                  {metierActif ? ` · ${champ(metierActif, 'nom')}` : familleActive ? ` · ${champ(familleActive, 'nom')}` : ''}
                </Text>
                {filtres.tri === 'distance' && (
                  <View style={styles.resultatsTri}>
                    <Ionicons name="navigate" size={12} color={C.accent} />
                    <Text style={styles.resultatsTriTexte}>{tr('Les plus proches', 'Nearest first')}</Text>
                  </View>
                )}
              </View>
            ) : null
          }
          ListEmptyComponent={etatVide}
          ListFooterComponent={
            etat === 'plus' ? (
              <ActivityIndicator color={C.primaire} style={{ paddingVertical: 18 }} />
            ) : erreurPlus ? (
              <TouchableOpacity style={styles.erreurPlus} onPress={() => meta && charger(meta.current_page + 1, 'plus')}>
                <Ionicons name="refresh" size={15} color={C.primaire} />
                <Text style={styles.erreurPlusTexte}>{tr('Erreur de chargement — toucher pour réessayer', 'Loading error — tap to try again')}</Text>
              </TouchableOpacity>
            ) : meta && meta.last_page > 1 && meta.current_page >= meta.last_page ? (
              <Text style={styles.fin}>{tr('Vous avez vu tous les artisans', 'You’ve seen all the artisans')}</Text>
            ) : null
          }
          onEndReached={chargerPlus}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl refreshing={etat === 'actualisation'} onRefresh={actualiser} colors={[C.primaire]} tintColor={C.primaire} />
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          testID="liste-artisans"
        />
      )}

      <FiltresArtisansModal
        key={`filtres-${cleFiltres}`}
        visible={filtresOuverts}
        valeurs={filtres}
        villes={villes}
        onFermer={() => setFiltresOuverts(false)}
        onAppliquer={(f) => {
          setFiltres((prec) => (JSON.stringify(prec) === JSON.stringify(f) ? prec : f));
          setFiltresOuverts(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: FORM_COLORS.espace },
  entete: { paddingHorizontal: 18, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titre: { fontSize: 30, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  sousTitre: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '500', marginTop: 2, marginBottom: 14 },
  boutonEspace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  boutonEspaceTexte: { color: C.primaire, fontWeight: '800', fontSize: 13 },
  rechercheLigne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recherche: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 50,
  },
  rechercheTexte: { flex: 1, fontSize: 15, color: C.texte, fontWeight: '500', height: '100%' },
  boutonFiltres: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleFiltres: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: C.danger,
    borderWidth: 2,
    borderColor: '#0b3d63',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleFiltresTexte: { color: '#fff', fontSize: 10, fontWeight: '800' },
  zoneMetiers: { paddingTop: 12, paddingBottom: 4 },
  puces: { flexGrow: 0, marginTop: 4 },
  pucesContenu: { paddingHorizontal: 18, gap: 8, alignItems: 'center', paddingVertical: 4 },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.bleuClair,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(6,84,131,0.2)',
  },
  puceTexte: { fontSize: 12, color: C.primaire, fontWeight: '700' },
  puceEffacer: { paddingHorizontal: 6, paddingVertical: 6 },
  puceEffacerTexte: { fontSize: 12, color: C.danger, fontWeight: '800' },
  liste: { paddingHorizontal: 16, paddingTop: 10 },
  colonnes: { gap: 12 },
  grilleSquelette: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  resultats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 },
  resultatsTexte: { fontSize: 13, color: C.sous, fontWeight: '700' },
  resultatsTri: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resultatsTriTexte: { fontSize: 12, color: C.accent, fontWeight: '700' },
  vide: { alignItems: 'center', paddingVertical: 50, paddingHorizontal: 30 },
  videIcone: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: C.bleuClair,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  videTitre: { fontSize: 18, fontWeight: '800', color: C.texte, marginBottom: 8, textAlign: 'center' },
  videTexte: { fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  videBouton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primaire,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
  },
  videBoutonTexte: { color: '#fff', fontWeight: '800', fontSize: 14 },
  erreurPlus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16 },
  erreurPlusTexte: { color: C.primaire, fontWeight: '700', fontSize: 13 },
  fin: { textAlign: 'center', color: C.muted, fontSize: 12, fontWeight: '600', paddingVertical: 14 },
});
