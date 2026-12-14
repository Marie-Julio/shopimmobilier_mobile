import { alerterErreur, alerterReponse, confirmer, toastSucces } from '@/components/artisan-espace/erreurs';
import { formaterDate } from '@/components/artisan-espace/format';
import { iconeMetier } from '@/components/artisan-espace/icones';
import { COULEURS, OMBRE } from '@/components/artisan-espace/theme';
import { Bouton, BoutonFlottant, Chargement, EcranEspace, EtatVide } from '@/components/artisan-espace/ui';
import { IMAGE_GALERIE_DEFAUT } from '@/components/artisans/utils';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { listerRealisations, supprimerRealisation } from '@/services/artisanEspace';
import type { Realisation } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

export default function MesRealisations() {
  const router = useRouter();
  const { tr, langue, champ } = useLangue();
  const { autorise } = useArtisanGuard();
  const [liste, setListe] = useState<Realisation[] | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [suppression, setSuppression] = useState<number | null>(null);

  const charger = useCallback(async () => {
    try {
      const res = await listerRealisations();
      if (res.status < 400 && res.data?.error === 0) setListe(res.data.data ?? []);
      else {
        alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
        setListe((l) => l ?? []);
      }
    } catch (e) {
      alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
      setListe((l) => l ?? []);
    } finally {
      setRafraichissement(false);
    }
  }, [tr]);

  useFocusEffect(
    useCallback(() => {
      if (autorise) charger();
    }, [autorise, charger])
  );

  const supprimer = async (r: Realisation) => {
    const n = r.images.length;
    const ok = await confirmer(
      tr('Supprimer la réalisation', 'Delete project'),
      n > 0
        ? tr(
            `« ${r.titre} » et ${n > 1 ? `ses ${n} photos` : 'sa photo'} seront définitivement supprimées.`,
            `"${r.titre}" and its ${n > 1 ? `${n} photos` : 'photo'} will be permanently deleted.`
          )
        : tr(`« ${r.titre} » sera définitivement supprimée.`, `"${r.titre}" will be permanently deleted.`),
      tr('Supprimer', 'Delete')
    );
    if (!ok) return;
    setSuppression(r.id_realisation);
    try {
      const res = await supprimerRealisation(r.id_realisation);
      if (res.status < 400 && res.data?.error === 0) {
        setListe((l) => (l ?? []).filter((x) => x.id_realisation !== r.id_realisation));
        toastSucces(tr('Réalisation supprimée', 'Project deleted'));
      } else alerterReponse(res, tr('Suppression impossible', 'Unable to delete'));
    } catch (e) {
      alerterErreur(e, tr('Suppression impossible', 'Unable to delete'));
    } finally {
      setSuppression(null);
    }
  };

  const ouvrir = (r?: Realisation) =>
    router.push(r ? { pathname: '/artisan-espace/realisation-form', params: { id: String(r.id_realisation) } } : '/artisan-espace/realisation-form');

  return (
    <EcranEspace
      titre={tr('Mes réalisations', 'My projects')}
      sousTitre={
        liste
          ? tr(`${liste.length} réalisation${liste.length > 1 ? 's' : ''}`, `${liste.length} project${liste.length === 1 ? '' : 's'}`)
          : undefined
      }
    >
      {!autorise || liste === null ? (
        <Chargement />
      ) : (
        <>
          <FlatList
            data={liste}
            keyExtractor={(r) => String(r.id_realisation)}
            contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
            refreshControl={
              <RefreshControl
                refreshing={rafraichissement}
                onRefresh={() => {
                  setRafraichissement(true);
                  charger();
                }}
                colors={[COULEURS.primaire]}
                tintColor={COULEURS.primaire}
              />
            }
            ListHeaderComponent={
              liste.length > 0 ? (
                <Text style={s.intro}>
                  {tr(
                    "Vos chantiers en photos : c'est ce que les clients regardent en premier.",
                    'Your jobs in pictures: this is what clients look at first.'
                  )}
                </Text>
              ) : null
            }
            ListEmptyComponent={
              <EtatVide
                icone="images-outline"
                titre={tr("Aucune réalisation pour l'instant", 'No projects yet')}
                texte={tr(
                  "Publiez vos chantiers terminés avec quelques photos : c'est la meilleure façon de rassurer vos futurs clients.",
                  'Publish your completed jobs with a few photos: it is the best way to reassure your future clients.'
                )}
                action={
                  <Bouton
                    titre={tr('Ajouter ma première réalisation', 'Add my first project')}
                    icone="add-circle-outline"
                    variante="accent"
                    onPress={() => ouvrir()}
                  />
                }
              />
            }
            renderItem={({ item: r }) => {
              const couverture = urlStockage(r.images[0]?.chemin);
              return (
                <Pressable onPress={() => ouvrir(r)} style={({ pressed }) => [s.carte, pressed && { opacity: 0.92 }]} testID={`realisation-${r.id_realisation}`}>
                  <View style={s.couverture}>
                    <Image source={couverture ? { uri: couverture } : IMAGE_GALERIE_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                    <View style={s.nbPhotos}>
                      <Ionicons name="images" size={13} color="#fff" />
                      <Text style={s.nbPhotosTexte}>{r.images.length}</Text>
                    </View>
                  </View>
                  <View style={s.corps}>
                    <Text style={s.titre} numberOfLines={2}>
                      {r.titre}
                    </Text>
                    <View style={s.infos}>
                      {!!r.metier && (
                        <View style={s.info}>
                          <Ionicons name={iconeMetier(r.metier)} size={13} color={COULEURS.primaireClair} />
                          <Text style={s.infoTexte}>{champ(r.metier, 'nom')}</Text>
                        </View>
                      )}
                      {!!r.lieu && (
                        <View style={s.info}>
                          <Ionicons name="location-outline" size={13} color={COULEURS.texteDoux} />
                          <Text style={s.infoTexte} numberOfLines={1}>
                            {r.lieu}
                          </Text>
                        </View>
                      )}
                      {!!r.date_realisation && (
                        <View style={s.info}>
                          <Ionicons name="calendar-outline" size={13} color={COULEURS.texteDoux} />
                          <Text style={s.infoTexte}>{formaterDate(r.date_realisation, langue)}</Text>
                        </View>
                      )}
                      <View style={s.info}>
                        <Ionicons name="chatbubble-outline" size={13} color={COULEURS.texteDoux} />
                        <Text style={s.infoTexte}>
                          {tr(
                            `${r.nombre_commentaires} commentaire${r.nombre_commentaires > 1 ? 's' : ''}`,
                            `${r.nombre_commentaires} comment${r.nombre_commentaires === 1 ? '' : 's'}`
                          )}
                        </Text>
                      </View>
                    </View>
                    <View style={s.actions}>
                      <Bouton titre={tr('Modifier', 'Edit')} icone="create-outline" petit variante="secondaire" onPress={() => ouvrir(r)} style={{ flex: 1 }} />
                      <Bouton
                        titre={tr('Supprimer', 'Delete')}
                        icone="trash-outline"
                        petit
                        variante="danger"
                        onPress={() => supprimer(r)}
                        chargement={suppression === r.id_realisation}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </View>
                </Pressable>
              );
            }}
          />
          {liste.length > 0 && <BoutonFlottant onPress={() => ouvrir()} libelle={tr('Ajouter', 'Add')} testID="fab-ajouter-realisation" />}
        </>
      )}
    </EcranEspace>
  );
}

const s = StyleSheet.create({
  intro: { color: COULEURS.texteDoux, fontSize: 13.5, marginBottom: 12 },
  carte: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', marginBottom: 14, ...OMBRE },
  couverture: { height: 170, backgroundColor: '#e8eef5' },
  couvertureVide: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  couvertureVideTexte: { color: COULEURS.texteTresDoux, fontWeight: '600' },
  nbPhotos: {
    position: 'absolute',
    right: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(6,84,131,0.85)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  nbPhotosTexte: { color: '#fff', fontWeight: '800', fontSize: 12 },
  corps: { padding: 14 },
  titre: { fontSize: 16.5, fontWeight: '800', color: COULEURS.texte },
  infos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  infoTexte: { color: COULEURS.texteDoux, fontSize: 12.5 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
