import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import type { FiltresArtisans } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { C, NomIcone } from './utils';

type Tri = NonNullable<FiltresArtisans['tri']>;

export interface OptionTri {
  valeur: Tri;
  libelle_fr: string;
  libelle_en: string;
  /** Libellé dans la langue active (évalué à chaque lecture). Dans un composant : champ(option, 'libelle'). */
  readonly libelle: string;
  icone: NomIcone;
}

const optionTri = (valeur: Tri, fr: string, en: string, icone: NomIcone): OptionTri => ({
  valeur,
  libelle_fr: fr,
  libelle_en: en,
  get libelle() {
    return trad(fr, en);
  },
  icone,
});

export const OPTIONS_TRI: OptionTri[] = [
  optionTri('pertinence', 'Pertinence', 'Relevance', 'sparkles-outline'),
  optionTri('note', 'Mieux notés', 'Top rated', 'star-outline'),
  optionTri('avis', "Plus d'avis", 'Most reviewed', 'chatbubbles-outline'),
  optionTri('recent', 'Plus récents', 'Newest', 'time-outline'),
  optionTri('experience', 'Expérience', 'Experience', 'ribbon-outline'),
  optionTri('distance', 'Près de moi', 'Near me', 'navigate-outline'),
];

const NOTES_MIN = [0, 2, 3, 4, 5];
const RAYONS: (number | null)[] = [5, 10, 25, 50, null];

/** Filtres de la fenêtre (le métier et la recherche texte sont gérés par l'écran). */
type CleFiltreModal = 'ville' | 'commune' | 'note_min' | 'disponible' | 'verifie' | 'tri' | 'lat' | 'lng' | 'rayon_km';

export function compterFiltresActifs(f: FiltresArtisans): number {
  let n = 0;
  if (f.ville) n++;
  if (f.commune) n++;
  if (f.note_min) n++;
  if (f.disponible) n++;
  if (f.verifie) n++;
  if (f.tri && f.tri !== 'pertinence') n++;
  if (f.rayon_km) n++;
  return n;
}

export function retirerFiltresModal(f: FiltresArtisans): FiltresArtisans {
  const copie: FiltresArtisans = { ...f };
  (['ville', 'commune', 'note_min', 'disponible', 'verifie', 'tri', 'lat', 'lng', 'rayon_km'] as CleFiltreModal[]).forEach(
    (cle) => delete copie[cle]
  );
  return copie;
}

/** Position actuelle de l'utilisateur (demande l'autorisation si nécessaire). Messages d'erreur dans la langue active. */
export async function obtenirPositionUtilisateur(): Promise<{ lat: number; lng: number }> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error(
      trad(
        "Autorisez l'accès à votre position pour voir les artisans proches de vous.",
        'Allow access to your location to see tradespeople near you.'
      )
    );
  }
  const delai = new Promise<never>((_, rejeter) =>
    setTimeout(
      () =>
        rejeter(
          new Error(
            trad(
              'Votre position met trop de temps à être déterminée. Réessayez.',
              'Your location is taking too long to determine. Please try again.'
            )
          )
        ),
      20000
    )
  );
  const position = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    delai,
  ]);
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}

interface Props {
  visible: boolean;
  valeurs: FiltresArtisans;
  villes: string[];
  onFermer: () => void;
  onAppliquer: (filtres: FiltresArtisans) => void;
}

function Section({ titre }: { titre: string }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionBarre} />
      <Text style={styles.sectionTitre}>{titre}</Text>
    </View>
  );
}

function Interrupteur({ actif, libelle, icone, couleurIcone, onPress, testID }: {
  actif: boolean; libelle: string; icone: NomIcone; couleurIcone: string; onPress: () => void; testID: string;
}) {
  return (
    <TouchableOpacity
      style={styles.interrupteurLigne}
      onPress={onPress}
      activeOpacity={0.8}
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: actif }}
    >
      <View style={styles.interrupteurInfo}>
        <Ionicons name={icone} size={17} color={couleurIcone} />
        <Text style={styles.interrupteurLibelle}>{libelle}</Text>
      </View>
      <View style={[styles.piste, actif && styles.pisteActive]}>
        <View style={[styles.curseur, actif && styles.curseurActif]} />
      </View>
    </TouchableOpacity>
  );
}

/**
 * Fenêtre des filtres avancés. À monter avec une `key` qui change à chaque
 * ouverture : le brouillon repart ainsi des filtres actuellement appliqués.
 */
export default function FiltresArtisansModal({ visible, valeurs, villes, onFermer, onAppliquer }: Props) {
  const { tr, champ } = useLangue();
  const [brouillon, setBrouillon] = useState<FiltresArtisans>(valeurs);
  const [localisation, setLocalisation] = useState<'inactive' | 'encours' | 'ok' | 'erreur'>(
    valeurs.lat !== undefined && valeurs.lng !== undefined ? 'ok' : 'inactive'
  );
  const [messageLocalisation, setMessageLocalisation] = useState<string | null>(null);
  const clavier = useFormulaireClavier(['commune'], { modal: true });

  const maj = <K extends keyof FiltresArtisans>(cle: K, valeur: FiltresArtisans[K] | undefined) =>
    setBrouillon((prev) => {
      const suivant = { ...prev };
      if (valeur === undefined || valeur === null || (valeur as unknown) === '' || (valeur as unknown) === 0) delete suivant[cle];
      else suivant[cle] = valeur as FiltresArtisans[K];
      return suivant;
    });

  const choisirTri = async (tri: Tri) => {
    if (tri !== 'distance') {
      setBrouillon((prev) => {
        const suivant: FiltresArtisans = { ...prev, tri };
        delete suivant.lat;
        delete suivant.lng;
        delete suivant.rayon_km;
        return suivant;
      });
      setLocalisation('inactive');
      setMessageLocalisation(null);
      return;
    }
    setLocalisation('encours');
    setMessageLocalisation(null);
    try {
      const { lat, lng } = await obtenirPositionUtilisateur();
      setBrouillon((prev) => ({ ...prev, tri: 'distance', lat, lng }));
      setLocalisation('ok');
    } catch (e: any) {
      setLocalisation('erreur');
      setMessageLocalisation(e?.message || tr('Impossible de déterminer votre position.', 'Unable to determine your location.'));
    }
  };

  const reinitialiser = () => {
    setBrouillon(retirerFiltresModal(brouillon));
    setLocalisation('inactive');
    setMessageLocalisation(null);
  };

  const nbActifs = compterFiltresActifs(brouillon);
  const triActuel = brouillon.tri ?? 'pertinence';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onFermer}>
      <View style={[styles.fond, { paddingBottom: clavier.decalageClavier }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onFermer}
          accessibilityLabel={tr('Fermer les filtres', 'Close filters')}
        />
        <View style={styles.feuille}>
          <View style={styles.poignee} />
          <View style={styles.entete}>
            <View>
              <Text style={styles.titre}>{tr('Filtres', 'Filters')}</Text>
              {nbActifs > 0 && (
                <Text style={styles.sousTitre}>
                  {tr(`${nbActifs} filtre(s) actif(s)`, `${nbActifs} active filter${nbActifs > 1 ? 's' : ''}`)}
                </Text>
              )}
            </View>
            <TouchableOpacity style={styles.fermer} onPress={onFermer} accessibilityLabel={tr('Fermer', 'Close')}>
              <Ionicons name="close" size={20} color={C.texte} />
            </TouchableOpacity>
          </View>

          <ScrollView {...clavier.propsScrollView} style={styles.defilement} showsVerticalScrollIndicator={false}>
            <Section titre={tr('Trier par', 'Sort by')} />
            <View style={styles.grille}>
              {OPTIONS_TRI.map((o) => {
                const actif = triActuel === o.valeur;
                return (
                  <TouchableOpacity
                    key={o.valeur}
                    style={[styles.puceTri, actif && styles.puceActive]}
                    onPress={() => choisirTri(o.valeur)}
                    disabled={localisation === 'encours'}
                    testID={`tri-${o.valeur}`}
                  >
                    {o.valeur === 'distance' && localisation === 'encours' ? (
                      <ActivityIndicator size="small" color={actif ? '#fff' : C.primaire} />
                    ) : (
                      <Ionicons name={o.icone} size={14} color={actif ? '#fff' : C.primaire} />
                    )}
                    <Text style={[styles.puceTexte, actif && styles.puceTexteActif]}>{champ(o, 'libelle')}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {localisation === 'ok' && triActuel === 'distance' && (
              <View style={[styles.message, styles.messageOk]}>
                <Ionicons name="locate" size={15} color={C.succes} />
                <Text style={[styles.messageTexte, { color: C.succes }]}>
                  {tr(
                    'Position détectée : artisans triés du plus proche au plus éloigné.',
                    'Location detected: tradespeople sorted from nearest to farthest.'
                  )}
                </Text>
              </View>
            )}
            {localisation === 'erreur' && !!messageLocalisation && (
              <View style={[styles.message, styles.messageErreur]}>
                <Ionicons name="alert-circle" size={15} color={C.danger} />
                <Text style={[styles.messageTexte, { color: C.danger }]}>{messageLocalisation}</Text>
              </View>
            )}

            {triActuel === 'distance' && localisation === 'ok' && (
              <>
                <Section titre={tr('Rayon de recherche', 'Search radius')} />
                <View style={styles.ligneWrap}>
                  {RAYONS.map((r) => {
                    const actif = (brouillon.rayon_km ?? null) === r;
                    return (
                      <TouchableOpacity
                        key={String(r)}
                        style={[styles.puce, actif && styles.puceActive]}
                        onPress={() => maj('rayon_km', r ?? undefined)}
                        testID={`rayon-${r ?? 'tous'}`}
                      >
                        <Text style={[styles.puceTexte, actif && styles.puceTexteActif]}>
                          {r ? `${r} km` : tr('Sans limite', 'No limit')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Section titre={tr('Ville', 'City')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ligne}>
              {['', ...villes].map((v) => {
                const actif = (brouillon.ville ?? '') === v;
                return (
                  <TouchableOpacity
                    key={v || 'toutes'}
                    style={[styles.puce, actif && styles.puceActive]}
                    onPress={() => maj('ville', v || undefined)}
                    testID={`ville-${v || 'toutes'}`}
                  >
                    <Text style={[styles.puceTexte, actif && styles.puceTexteActif]}>{v || tr('Toutes', 'All')}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Section titre={tr('Commune / quartier', 'District / neighbourhood')} />
            <View style={styles.champ}>
              <Ionicons name="business-outline" size={16} color={C.muted} />
              <TextInput
                {...clavier.champ('commune')}
                style={styles.champTexte}
                placeholder={tr('Ex : Ratoma, Kaloum, Matoto…', 'E.g. Ratoma, Kaloum, Matoto…')}
                placeholderTextColor={C.muted}
                value={brouillon.commune ?? ''}
                onChangeText={(t) => maj('commune', t)}
                maxLength={80}
                testID="filtre-commune"
              />
              {!!brouillon.commune && (
                <TouchableOpacity onPress={() => maj('commune', undefined)} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={C.muted} />
                </TouchableOpacity>
              )}
            </View>

            <Section titre={tr('Note minimale', 'Minimum rating')} />
            <View style={styles.ligneWrap}>
              {NOTES_MIN.map((n) => {
                const actif = (brouillon.note_min ?? 0) === n;
                return (
                  <TouchableOpacity
                    key={n}
                    style={[styles.puce, actif && styles.puceActive]}
                    onPress={() => maj('note_min', n || undefined)}
                    testID={`note-${n}`}
                  >
                    {n > 0 && <Ionicons name="star" size={12} color={actif ? '#fff' : C.accent} />}
                    <Text style={[styles.puceTexte, actif && styles.puceTexteActif]}>
                      {n === 0 ? tr('Toutes', 'All') : n === 5 ? '5' : tr(`${n} et +`, `${n} & up`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Section titre={tr('Options', 'Options')} />
            <Interrupteur
              actif={!!brouillon.disponible}
              libelle={tr('Disponibles maintenant', 'Available now')}
              icone="checkmark-circle"
              couleurIcone={C.succes}
              onPress={() => maj('disponible', brouillon.disponible ? undefined : 1)}
              testID="filtre-disponible"
            />
            <Interrupteur
              actif={!!brouillon.verifie}
              libelle={tr('Artisans vérifiés uniquement', 'Verified tradespeople only')}
              icone="shield-checkmark"
              couleurIcone={C.primaire}
              onPress={() => maj('verifie', brouillon.verifie ? undefined : 1)}
              testID="filtre-verifie"
            />

            <View style={{ height: 24 }} />
            {clavier.espaceClavier}
          </ScrollView>

          <View style={styles.pied}>
            <TouchableOpacity style={styles.boutonReset} onPress={reinitialiser} testID="filtres-reinitialiser">
              <Ionicons name="refresh-outline" size={16} color={C.primaire} />
              <Text style={styles.boutonResetTexte}>{tr('Réinitialiser', 'Reset')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.boutonAppliquer, localisation === 'encours' && { opacity: 0.6 }]}
              onPress={() => onAppliquer({ ...brouillon, commune: brouillon.commune?.trim() || undefined })}
              disabled={localisation === 'encours'}
              testID="filtres-appliquer"
            >
              <Text style={styles.boutonAppliquerTexte}>{tr('Voir les résultats', 'Show results')}</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  feuille: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%', paddingBottom: 10 },
  poignee: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.bordure, alignSelf: 'center', marginTop: 10 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  titre: { fontSize: 22, fontWeight: '800', color: C.texte, letterSpacing: -0.4 },
  sousTitre: { fontSize: 12, color: C.accent, fontWeight: '700', marginTop: 2 },
  fermer: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  defilement: { paddingHorizontal: 20 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 10 },
  sectionBarre: { width: 4, height: 16, borderRadius: 2, backgroundColor: C.accent },
  sectionTitre: { fontSize: 15, fontWeight: '800', color: C.texte },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ligne: { gap: 8, paddingRight: 8 },
  ligneWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, backgroundColor: '#f8fafc', borderWidth: 1.5, borderColor: C.bordure,
  },
  puceTri: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 14, backgroundColor: '#f8fafc', borderWidth: 1.5, borderColor: C.bordure, minWidth: '30%',
  },
  puceActive: { backgroundColor: C.primaire, borderColor: C.primaire },
  puceTexte: { fontSize: 13, fontWeight: '700', color: C.primaire },
  puceTexteActif: { color: '#fff' },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 10, borderRadius: 12, marginTop: 10 },
  messageOk: { backgroundColor: '#f0fdf4' },
  messageErreur: { backgroundColor: '#fef2f2' },
  messageTexte: { fontSize: 12, fontWeight: '600', flex: 1, lineHeight: 17 },
  champ: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f8fafc', borderRadius: 14,
    borderWidth: 1.5, borderColor: C.bordure, paddingHorizontal: 12, height: 48,
  },
  champTexte: { flex: 1, fontSize: 14, color: C.texte, fontWeight: '500' },
  interrupteurLigne: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12,
    paddingHorizontal: 14, backgroundColor: '#f8fafc', borderRadius: 14, marginBottom: 8, borderWidth: 1, borderColor: C.bordure,
  },
  interrupteurInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  interrupteurLibelle: { fontSize: 14, fontWeight: '600', color: C.texte },
  piste: { width: 46, height: 26, borderRadius: 13, backgroundColor: '#cbd5e1', padding: 3 },
  pisteActive: { backgroundColor: C.primaire },
  curseur: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  curseurActif: { transform: [{ translateX: 20 }] },
  pied: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  boutonReset: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16,
    height: 50, borderRadius: 16, borderWidth: 1.5, borderColor: C.primaire,
  },
  boutonResetTexte: { color: C.primaire, fontWeight: '700', fontSize: 14 },
  boutonAppliquer: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50,
    borderRadius: 16, backgroundColor: C.primaire,
  },
  boutonAppliquerTexte: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
