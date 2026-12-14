import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { rafraichirSession, useSession } from '@/hooks/useSession';
import { trad, useLangue } from '@/i18n';
import { listerCommentairesRealisation, messageErreur, publierCommentaire } from '@/services/artisansPublic';
import type { Commentaire, Realisation } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GalerieViewer from './GalerieViewer';
import { iconeMetier } from './MetierChips';
import { C, couleurAvatar, dateRelative, formaterDate, IMAGE_GALERIE_DEFAUT, initiales } from './utils';

interface Props {
  visible: boolean;
  realisation: Realisation;
  onFermer: () => void;
  /** Appelé après l'ajout d'un commentaire (mise à jour du compteur côté fiche). */
  onCommentaireAjoute?: (idRealisation: number) => void;
}

const MAX_CONTENU = 1000;

/** Détail d'une réalisation : photos, description et commentaires. À monter avec une `key` par réalisation. */
export default function RealisationModal({ visible, realisation, onFermer, onCommentaireAjoute }: Props) {
  const { tr, langue, champ } = useLangue();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const largeur = Math.min(width, 700);
  const [page, setPage] = useState(0);
  const [visionneuse, setVisionneuse] = useState<number | null>(null);

  const [commentaires, setCommentaires] = useState<Commentaire[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);

  const [nom, setNom] = useState('');
  const [contenu, setContenu] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const [sessionExpiree, setSessionExpiree] = useState(false);
  const { estConnecte } = useSession();
  const connexionRequise = !estConnecte || sessionExpiree;
  const clavier = useFormulaireClavier<'nom' | 'contenu'>(['nom', 'contenu'], { modal: true });

  const images = realisation.images ?? [];
  const imagesVisionneuse = images
    .map((img) => ({ uri: urlStockage(img.chemin) ?? '', legende: img.legende }))
    .filter((i) => !!i.uri);

  const charger = useCallback(async () => {
    setChargement(true);
    setErreurChargement(null);
    try {
      setCommentaires(await listerCommentairesRealisation(realisation.id_realisation));
    } catch (e: any) {
      // trad() : message évalué à l'appel, sans recharger les commentaires à chaque changement de langue.
      setErreurChargement(e?.message || trad('Impossible de charger les commentaires.', 'Unable to load comments.'));
    } finally {
      setChargement(false);
    }
  }, [realisation.id_realisation]);

  useEffect(() => {
    charger();
  }, [charger]);

  const envoyer = async () => {
    setErreurEnvoi(null);
    if (contenu.trim().length < 2) return setErreurEnvoi(tr('Votre commentaire est trop court.', 'Your comment is too short.'));
    setEnvoi(true);
    // Nom facultatif : le serveur reprend celui du compte connecté.
    const resultat = await publierCommentaire(realisation.id_realisation, { nom_auteur: nom.trim(), contenu: contenu.trim() });
    setEnvoi(false);
    if (resultat.ok && resultat.data) {
      setCommentaires((prev) => [...prev, resultat.data!]);
      setContenu('');
      onCommentaireAjoute?.(realisation.id_realisation);
      return;
    }
    if (resultat.status === 401) {
      setSessionExpiree(true);
      rafraichirSession();
      return;
    }
    setErreurEnvoi(messageErreur(resultat, tr("Impossible d'envoyer votre commentaire.", 'Unable to send your comment.')));
  };

  const surDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, largeur));
    if (p !== page) setPage(p);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onFermer} statusBarTranslucent>
      <View style={[styles.fond, { paddingBottom: clavier.decalageClavier }]}>
        <ScrollView {...clavier.propsScrollView} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
          <View style={[styles.photos, { width: largeur, alignSelf: 'center' }]}>
            {images.length > 0 ? (
              <FlatList
                data={images}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(img) => String(img.id_image)}
                onScroll={surDefilement}
                scrollEventThrottle={32}
                renderItem={({ item, index }) => (
                  <TouchableOpacity activeOpacity={0.95} onPress={() => setVisionneuse(index)} testID={`realisation-photo-${index}`}>
                    <Image
                      source={{ uri: urlStockage(item.chemin) ?? undefined }}
                      placeholder={IMAGE_GALERIE_DEFAUT}
                      style={{ width: largeur, height: 300 }}
                      contentFit="cover"
                      transition={150}
                    />
                  </TouchableOpacity>
                )}
              />
            ) : (
              <View style={[styles.sansPhoto, { width: largeur }]}>
                <Image source={IMAGE_GALERIE_DEFAUT} style={{ width: largeur, height: 300 }} contentFit="cover" />
              </View>
            )}

            <TouchableOpacity
              style={[styles.fermer, { top: insets.top + 12 }]}
              onPress={onFermer}
              accessibilityLabel={tr('Fermer', 'Close')}
              testID="realisation-fermer"
            >
              <Ionicons name="close" size={22} color="#fff" />
            </TouchableOpacity>

            {images.length > 1 && (
              <>
                <View style={[styles.compteurPhotos, { top: insets.top + 18 }]}>
                  <Ionicons name="images-outline" size={13} color="#fff" />
                  <Text style={styles.compteurPhotosTexte}>
                    {page + 1}/{images.length}
                  </Text>
                </View>
                <View style={styles.points}>
                  {images.map((img, i) => (
                    <View key={img.id_image} style={[styles.point, i === page && styles.pointActif]} />
                  ))}
                </View>
              </>
            )}
          </View>

          <View style={styles.corps}>
            {realisation.metier && (
              <View style={styles.metier}>
                <Ionicons name={iconeMetier(realisation.metier)} size={13} color={C.primaire} />
                <Text style={styles.metierTexte}>{champ(realisation.metier, 'nom')}</Text>
              </View>
            )}
            <Text style={styles.titre}>{realisation.titre}</Text>
            <View style={styles.meta}>
              {!!realisation.lieu && (
                <View style={styles.metaItem}>
                  <Ionicons name="location-sharp" size={14} color={C.accent} />
                  <Text style={styles.metaTexte}>{realisation.lieu}</Text>
                </View>
              )}
              {!!realisation.date_realisation && (
                <View style={styles.metaItem}>
                  <Ionicons name="calendar-outline" size={14} color={C.accent} />
                  <Text style={styles.metaTexte}>
                    {formaterDate(realisation.date_realisation, { month: 'long', year: 'numeric' }, langue)}
                  </Text>
                </View>
              )}
            </View>
            {!!realisation.description && <Text style={styles.description}>{realisation.description}</Text>}

            <View style={styles.separateur} />

            <Text style={styles.sectionTitre}>
              {tr('Commentaires', 'Comments')} {commentaires.length > 0 ? `(${commentaires.length})` : ''}
            </Text>

            {chargement ? (
              <ActivityIndicator color={C.primaire} style={{ marginVertical: 20 }} />
            ) : erreurChargement ? (
              <View style={styles.vide}>
                <Text style={styles.videTexte}>{erreurChargement}</Text>
                <TouchableOpacity onPress={charger} style={styles.lienBouton}>
                  <Text style={styles.lienBoutonTexte}>{tr('Réessayer', 'Try again')}</Text>
                </TouchableOpacity>
              </View>
            ) : commentaires.length === 0 ? (
              <View style={styles.vide}>
                <Ionicons name="chatbubbles-outline" size={28} color={C.muted} />
                <Text style={styles.videTexte}>
                  {tr('Aucun commentaire. Soyez le premier à réagir !', 'No comments yet. Be the first to react!')}
                </Text>
              </View>
            ) : (
              commentaires.map((c) => (
                <View key={c.id_commentaire} style={styles.commentaire} testID="commentaire">
                  <View style={[styles.avatar, { backgroundColor: couleurAvatar(c.nom_auteur) }]}>
                    <Text style={styles.avatarTexte}>{initiales(c.nom_auteur)}</Text>
                  </View>
                  <View style={styles.bulle}>
                    <View style={styles.bulleEntete}>
                      <Text style={styles.auteur} numberOfLines={1}>{c.nom_auteur}</Text>
                      <Text style={styles.date}>{dateRelative(c.created_at, langue)}</Text>
                    </View>
                    <Text style={styles.contenu}>{c.contenu}</Text>
                  </View>
                </View>
              ))
            )}

            {connexionRequise ? (
              <View style={{ marginTop: 10 }}>
                <ConnexionRequise
                  compact
                  message={
                    sessionExpiree
                      ? tr(
                          'Votre session a expiré : reconnectez-vous pour commenter.',
                          'Your session has expired: sign in again to comment.'
                        )
                      : tr('Connectez-vous pour commenter cette réalisation.', 'Sign in to comment on this project.')
                  }
                  onOuvrir={onFermer}
                />
              </View>
            ) : (
            <View {...clavier.bloc('formulaire')} style={styles.formulaire}>
              <Text style={styles.formulaireTitre}>{tr('Ajouter un commentaire', 'Add a comment')}</Text>
              <TextInput
                {...clavier.champ('nom')}
                style={styles.champ}
                placeholder={tr('Nom affiché (facultatif : nom de votre compte)', 'Display name (optional: your account name)')}
                placeholderTextColor={C.muted}
                value={nom}
                onChangeText={setNom}
                maxLength={100}
                testID="commentaire-nom"
              />
              <TextInput
                {...clavier.champ('contenu', { multiligne: true })}
                style={[styles.champ, styles.zoneTexte]}
                placeholder={tr('Votre commentaire *', 'Your comment *')}
                placeholderTextColor={C.muted}
                value={contenu}
                onChangeText={setContenu}
                maxLength={MAX_CONTENU}
                multiline
                testID="commentaire-contenu"
              />
              {!!erreurEnvoi && (
                <Text style={styles.erreur} testID="commentaire-erreur">
                  {erreurEnvoi}
                </Text>
              )}
              <TouchableOpacity style={[styles.bouton, envoi && { opacity: 0.7 }]} onPress={envoyer} disabled={envoi} testID="commentaire-envoyer">
                {envoi ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="chatbubble-ellipses" size={17} color="#fff" />
                    <Text style={styles.boutonTexte}>{tr('Publier', 'Post')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            )}
          </View>
          {clavier.espaceClavier}
        </ScrollView>
      </View>

      {visionneuse !== null && (
        <GalerieViewer
          key={`photo-${visionneuse}`}
          visible
          images={imagesVisionneuse}
          indexInitial={visionneuse}
          onFermer={() => setVisionneuse(null)}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: '#fff' },
  photos: { backgroundColor: '#043a5b', position: 'relative' },
  sansPhoto: { height: 300, backgroundColor: '#fff' },
  fermer: {
    position: 'absolute', left: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  compteurPhotos: {
    position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12,
  },
  compteurPhotosTexte: { color: '#fff', fontWeight: '700', fontSize: 12 },
  points: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  point: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  pointActif: { width: 16, backgroundColor: '#fff' },
  corps: { paddingHorizontal: 20, paddingTop: 18, maxWidth: 700, width: '100%', alignSelf: 'center' },
  metier: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: C.bleuClair,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 8,
  },
  metierTexte: { fontSize: 12, fontWeight: '700', color: C.primaire },
  titre: { fontSize: 22, fontWeight: '800', color: C.texte, letterSpacing: -0.4, marginBottom: 8 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaTexte: { fontSize: 13, color: C.sous, fontWeight: '600' },
  description: { fontSize: 14, color: C.sous, lineHeight: 22 },
  separateur: { height: 1, backgroundColor: C.bordure, marginVertical: 18 },
  sectionTitre: { fontSize: 17, fontWeight: '800', color: C.texte, marginBottom: 12 },
  vide: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  videTexte: { fontSize: 13, color: C.muted, textAlign: 'center' },
  lienBouton: { paddingHorizontal: 14, paddingVertical: 8 },
  lienBoutonTexte: { color: C.primaire, fontWeight: '800' },
  commentaire: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarTexte: { color: '#fff', fontWeight: '800', fontSize: 13 },
  bulle: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 16, borderTopLeftRadius: 4, padding: 12 },
  bulleEntete: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  auteur: { fontSize: 13, fontWeight: '800', color: C.texte, flexShrink: 1 },
  date: { fontSize: 11, color: C.muted, fontWeight: '500' },
  contenu: { fontSize: 13, color: C.sous, lineHeight: 19 },
  formulaire: { backgroundColor: '#f8fafc', borderRadius: 20, padding: 16, marginTop: 10, borderWidth: 1, borderColor: C.bordure },
  formulaireTitre: { fontSize: 15, fontWeight: '800', color: C.texte, marginBottom: 10 },
  champ: {
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.5, borderColor: C.bordure, paddingHorizontal: 14,
    paddingVertical: 11, fontSize: 14, color: C.texte, marginBottom: 10,
  },
  zoneTexte: { minHeight: 90, textAlignVertical: 'top' },
  erreur: { color: C.danger, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  bouton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primaire,
    borderRadius: 14, height: 48,
  },
  boutonTexte: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
