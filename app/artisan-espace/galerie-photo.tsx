import { alerterErreur, alerterReponse, confirmer, erreursDeChamps, toastSucces } from '@/components/artisan-espace/erreurs';
import { FORM_COLORS, FORM_RADIUS, FormButton, FormField, FormInput, FormScreen } from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { listerGalerie, majImageGalerie, supprimerImageGalerie } from '@/services/artisanEspace';
import type { ArtisanImage } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

/** Visionneuse d'une photo de la galerie : navigation, légende et suppression. */
export default function PhotoGalerie() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [images, setImages] = useState<ArtisanImage[] | null>(null);
  const [idCourant, setIdCourant] = useState<number | null>(id ? Number(id) : null);
  const [legende, setLegende] = useState('');
  const [erreur, setErreur] = useState('');
  const [sauvegarde, setSauvegarde] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const clavier = useFormulaireClavier(['legende']);

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/artisan-espace/galerie');
  };

  useEffect(() => {
    if (!autorise) return;
    (async () => {
      try {
        const res = await listerGalerie();
        if (res.status < 400 && res.data?.error === 0) {
          const liste = res.data.data ?? [];
          const courante = liste.find((img) => img.id_image === idCourant) ?? liste[0];
          if (!courante) {
            showAlert(tr('Introuvable', 'Not found'), tr("Cette photo n'existe plus.", 'This photo no longer exists.'));
            quitter();
            return;
          }
          setImages(liste);
          setIdCourant(courante.id_image);
          setLegende(courante.legende ?? '');
        } else {
          alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
          quitter();
        }
      } catch (e) {
        alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
        quitter();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autorise]);

  const index = images ? Math.max(0, images.findIndex((img) => img.id_image === idCourant)) : 0;
  const courante = images?.[index] ?? null;
  const modifiee = !!courante && legende.trim() !== (courante.legende ?? '');

  const afficher = (img?: ArtisanImage) => {
    if (!img) return;
    setIdCourant(img.id_image);
    setLegende(img.legende ?? '');
    setErreur('');
  };

  const naviguer = (sens: 1 | -1) => {
    if (!images?.length) return;
    afficher(images[(index + sens + images.length) % images.length]);
  };

  const enregistrerLegende = async () => {
    if (!courante || !modifiee) return;
    setSauvegarde(true);
    try {
      const valeur = legende.trim() || null;
      const res = await majImageGalerie(courante.id_image, { legende: valeur });
      if (res.status < 400 && res.data?.error === 0) {
        setImages((l) => (l ?? []).map((img) => (img.id_image === courante.id_image ? { ...img, legende: valeur } : img)));
        setErreur('');
        toastSucces(tr('Légende enregistrée', 'Caption saved'));
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (champs.legende) setErreur(champs.legende);
        else alerterReponse(res, tr('Enregistrement impossible', 'Unable to save'));
      }
    } catch (e) {
      alerterErreur(e, tr('Enregistrement impossible', 'Unable to save'));
    } finally {
      setSauvegarde(false);
    }
  };

  const supprimer = async () => {
    if (!courante || suppression) return;
    const ok = await confirmer(
      tr('Supprimer la photo', 'Delete photo'),
      tr('Cette photo sera définitivement retirée de votre galerie.', 'This photo will be permanently removed from your gallery.'),
      tr('Supprimer', 'Delete')
    );
    if (!ok) return;
    setSuppression(true);
    try {
      const res = await supprimerImageGalerie(courante.id_image);
      if (res.status < 400 && res.data?.error === 0) {
        const restantes = (images ?? []).filter((img) => img.id_image !== courante.id_image);
        toastSucces(tr('Photo supprimée', 'Photo deleted'));
        if (!restantes.length) {
          quitter();
          return;
        }
        setImages(restantes);
        afficher(restantes[Math.min(index, restantes.length - 1)]);
      } else alerterReponse(res, tr('Suppression impossible', 'Unable to delete'));
    } catch (e) {
      alerterErreur(e, tr('Suppression impossible', 'Unable to delete'));
    } finally {
      setSuppression(false);
    }
  };

  return (
    <FormScreen
      title={images ? `Photo ${index + 1} / ${images.length}` : 'Photo'}
      subtitle={tr('Ma galerie', 'My gallery')}
      leftIcon="back"
      fallbackHref="/artisan-espace/galerie"
      rightIcon={courante ? 'trash-outline' : undefined}
      onRightPress={supprimer}
      rightAccessibilityLabel={tr('Supprimer la photo', 'Delete photo')}
      loading={!autorise || !courante}
      scrollViewProps={clavier.propsScrollView}
      variant="espace"
      footer={
        <FormButton
          title={tr('Enregistrer la légende', 'Save caption')}
          icon="checkmark"
          onPress={enregistrerLegende}
          loading={sauvegarde}
          disabled={!modifiee || suppression}
          testID="bouton-enregistrer-legende"
        />
      }
    >
      {courante && (
        <>
          <View style={s.visionneuse}>
            <Image source={{ uri: urlStockage(courante.chemin) ?? undefined }} style={StyleSheet.absoluteFill} contentFit="contain" transition={120} />
            {(images?.length ?? 0) > 1 && (
              <>
                <Pressable
                  onPress={() => naviguer(-1)}
                  style={[s.fleche, { left: 8 }]}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={tr('Photo précédente', 'Previous photo')}
                >
                  <Ionicons name="chevron-back" size={24} color="#fff" />
                </Pressable>
                <Pressable
                  onPress={() => naviguer(1)}
                  style={[s.fleche, { right: 8 }]}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={tr('Photo suivante', 'Next photo')}
                >
                  <Ionicons name="chevron-forward" size={24} color="#fff" />
                </Pressable>
              </>
            )}
          </View>
          <FormField
            label={tr('Légende', 'Caption')}
            error={erreur}
            hint={tr('Décrivez ce que montre la photo (facultatif).', 'Describe what the photo shows (optional).')}
          >
            <FormInput
              {...clavier.champ('legende', { onSubmitEditing: enregistrerLegende })}
              value={legende}
              onChangeText={(v) => {
                setLegende(v);
                if (erreur) setErreur('');
              }}
              leftIcon="text-outline"
              placeholder={tr('ex : Pose de carrelage, villa à Kipé', 'e.g. Tiling work, villa in Kipé')}
              maxLength={255}
              error={!!erreur}
              testID="champ-legende"
            />
          </FormField>
        </>
      )}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  visionneuse: {
    height: 340,
    borderRadius: FORM_RADIUS.card,
    overflow: 'hidden',
    backgroundColor: FORM_COLORS.header,
    marginBottom: 18,
  },
  fleche: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(6,84,131,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
