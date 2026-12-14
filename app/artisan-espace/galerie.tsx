import { alerterErreur, alerterReponse, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ajouterFichier, choisirImages } from '@/components/artisan-espace/fichiers';
import { route } from '@/components/artisan-espace/format';
import { COULEURS } from '@/components/artisan-espace/theme';
import { Bouton, BoutonEnTete, Chargement, EcranEspace, EtatVide } from '@/components/artisan-espace/ui';
import { IMAGE_GALERIE_DEFAUT } from '@/components/artisans/utils';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { ajouterGalerie, listerGalerie } from '@/services/artisanEspace';
import type { ArtisanImage } from '@/types/artisan';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

const MAX_GALERIE = 60;
const MAX_PAR_ENVOI = 10;

export default function Galerie() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const { width } = useWindowDimensions();
  const [images, setImages] = useState<ArtisanImage[] | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [envoi, setEnvoi] = useState<number>(0);

  const charger = useCallback(async () => {
    try {
      const res = await listerGalerie();
      if (res.status < 400 && res.data?.error === 0) setImages(res.data.data ?? []);
      else {
        alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
        setImages((l) => l ?? []);
      }
    } catch (e) {
      alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
      setImages((l) => l ?? []);
    } finally {
      setRafraichissement(false);
    }
  }, [tr]);

  // Rechargé au retour de la visionneuse (légende modifiée, photo supprimée).
  useFocusEffect(
    useCallback(() => {
      if (autorise) charger();
    }, [autorise, charger])
  );

  const ajouter = async () => {
    const restantes = MAX_GALERIE - (images?.length ?? 0);
    if (restantes <= 0) {
      toastErreur(
        tr('Galerie pleine', 'Gallery full'),
        tr(`${MAX_GALERIE} photos maximum. Supprimez-en pour en ajouter.`, `${MAX_GALERIE} photos maximum. Delete some to add more.`)
      );
      return;
    }
    const fichiers = await choisirImages({ limite: Math.min(MAX_PAR_ENVOI, restantes), prefixe: 'galerie' });
    if (!fichiers.length) return;
    setEnvoi(fichiers.length);
    try {
      const fd = new FormData();
      for (const f of fichiers) await ajouterFichier(fd, 'images[]', f);
      const res = await ajouterGalerie(fd);
      if (res.status < 400 && res.data?.error === 0) {
        const n = res.data.data?.length ?? fichiers.length;
        toastSucces(tr(`${n} photo${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''}`, `${n} photo${n === 1 ? '' : 's'} added`));
        await charger();
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (Object.keys(champs).length) toastErreur(tr('Envoi refusé', 'Upload rejected'), Object.values(champs)[0]);
        else alerterReponse(res, tr('Envoi impossible', 'Unable to upload'));
      }
    } catch (e) {
      alerterErreur(e, tr('Envoi impossible', 'Unable to upload'));
    } finally {
      setEnvoi(0);
    }
  };

  const ouvrir = (img: ArtisanImage) => router.push(route(`/artisan-espace/galerie-photo?id=${img.id_image}`));

  const taille = (width - 16 * 2 - 8 * 2) / 3;

  return (
    <EcranEspace
      titre={tr('Ma galerie', 'My gallery')}
      sousTitre={images ? `${images.length} / ${MAX_GALERIE} photos` : undefined}
      droite={
        <BoutonEnTete
          icone="add"
          libelle={tr('Ajouter des photos', 'Add photos')}
          onPress={ajouter}
          chargement={!!envoi}
          testID="bouton-ajouter-galerie"
        />
      }
    >
      {!autorise || images === null ? (
        <Chargement />
      ) : (
        <FlatList
          data={images}
          keyExtractor={(img) => String(img.id_image)}
          numColumns={3}
          columnWrapperStyle={{ gap: 8 }}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 40 }}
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
            <View style={{ marginBottom: 6 }}>
              <Text style={s.intro}>
                {tr(
                  "Photos de votre atelier, de votre équipe, de vos outils ou de vos travaux. Touchez une photo pour l'agrandir, ajouter une légende ou la supprimer.",
                  'Photos of your workshop, your team, your tools or your work. Tap a photo to enlarge it, add a caption or delete it.'
                )}
              </Text>
              {envoi > 0 && (
                <View style={s.envoi}>
                  <ActivityIndicator color={COULEURS.primaire} />
                  <Text style={s.envoiTexte}>
                    {tr(`Envoi de ${envoi} photo${envoi > 1 ? 's' : ''}…`, `Uploading ${envoi} photo${envoi === 1 ? '' : 's'}…`)}
                  </Text>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            <EtatVide
              icone="grid-outline"
              image={IMAGE_GALERIE_DEFAUT}
              titre={tr('Votre galerie est vide', 'Your gallery is empty')}
              texte={tr(
                'Ajoutez des photos de votre atelier, de votre équipe ou de vos plus beaux travaux.',
                'Add photos of your workshop, your team or your finest work.'
              )}
              action={
                <Bouton titre={tr('Ajouter des photos', 'Add photos')} icone="images-outline" variante="accent" onPress={ajouter} chargement={!!envoi} />
              }
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => ouvrir(item)}
              style={[s.vignette, { width: taille, height: taille }]}
              accessibilityRole="button"
              accessibilityLabel={item.legende || tr('Ouvrir la photo', 'Open photo')}
              testID={`galerie-${item.id_image}`}
            >
              <Image source={{ uri: urlStockage(item.chemin) ?? undefined }} placeholder={IMAGE_GALERIE_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
              {!!item.legende && (
                <View style={s.legendeBadge}>
                  <Ionicons name="text" size={11} color="#fff" />
                </View>
              )}
            </Pressable>
          )}
        />
      )}
    </EcranEspace>
  );
}

const s = StyleSheet.create({
  intro: { color: COULEURS.texteDoux, fontSize: 13.5, lineHeight: 19 },
  envoi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COULEURS.primairePale,
  },
  envoiTexte: { color: COULEURS.primaire, fontWeight: '700' },
  vignette: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#dfe7f0' },
  legendeBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(6,84,131,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
