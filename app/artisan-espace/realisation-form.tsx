import { alerterErreur, alerterReponse, confirmer, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ajouterChamps, ajouterFichier, choisirImages, type FichierLocal } from '@/components/artisan-espace/fichiers';
import { aujourdhui, dateValide } from '@/components/artisan-espace/format';
import { iconeMetier } from '@/components/artisan-espace/icones';
import {
  FORM_COLORS,
  FORM_RADIUS,
  FormButton,
  FormDateInput,
  FormField,
  FormInput,
  FormRow,
  FormScreen,
  FormSection,
  FormSelect,
} from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { enregistrerRealisation, listerRealisations, lireMoi, supprimerRealisation } from '@/services/artisanEspace';
import type { ArtisanImage, Metier } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const MAX_PAR_ENVOI = 10;
const MAX_TOTAL = 15;

export default function FormulaireRealisation() {
  const router = useRouter();
  const { tr, champ } = useLangue();
  const { autorise } = useArtisanGuard();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const idRealisation = id ? Number(id) : null;
  const [pret, setPret] = useState(false);
  const [metiers, setMetiers] = useState<Metier[]>([]);
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [lieu, setLieu] = useState('');
  const [date, setDate] = useState('');
  const [idMetier, setIdMetier] = useState<number | null>(null);
  const [existantes, setExistantes] = useState<ArtisanImage[]>([]);
  const [aSupprimer, setASupprimer] = useState<number[]>([]);
  const [nouvelles, setNouvelles] = useState<FichierLocal[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [enregistrement, setEnregistrement] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const clavier = useFormulaireClavier(['titre', 'description', 'lieu']);

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/artisan-espace/realisations');
  };

  useEffect(() => {
    if (!autorise) return;
    (async () => {
      try {
        const [resMoi, resListe] = await Promise.all([lireMoi(), idRealisation ? listerRealisations() : Promise.resolve(null)]);
        const mesMetiers = resMoi.status < 400 && resMoi.data?.error === 0 ? resMoi.data.data.metiers ?? [] : [];
        setMetiers(mesMetiers);
        if (idRealisation && resListe) {
          const r = resListe.data?.data?.find((x) => x.id_realisation === idRealisation);
          if (!r) {
            showAlert(tr('Introuvable', 'Not found'), tr("Cette réalisation n'existe plus.", 'This project no longer exists.'));
            quitter();
            return;
          }
          setTitre(r.titre ?? '');
          setDescription(r.description ?? '');
          setLieu(r.lieu ?? '');
          setDate(r.date_realisation ? r.date_realisation.slice(0, 10) : '');
          setIdMetier(r.id_metier ?? r.metier?.id_metier ?? null);
          setExistantes(r.images ?? []);
        } else {
          const principal = mesMetiers.find((m) => m.principal) ?? mesMetiers[0];
          setIdMetier(principal?.id_metier ?? null);
        }
        setPret(true);
      } catch (e) {
        alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
        quitter();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autorise, idRealisation]);

  const effacerErreur = (cle: string) => {
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  const conservees = existantes.filter((img) => !aSupprimer.includes(img.id_image)).length;
  const placesRestantes = Math.max(0, Math.min(MAX_PAR_ENVOI - nouvelles.length, MAX_TOTAL - conservees - nouvelles.length));

  const ajouterPhotos = async () => {
    if (placesRestantes <= 0) {
      toastErreur(
        tr('Nombre maximum de photos atteint', 'Maximum number of photos reached'),
        tr(
          `${MAX_TOTAL} photos par réalisation (dont ${MAX_PAR_ENVOI} nouvelles à la fois).`,
          `${MAX_TOTAL} photos per project (up to ${MAX_PAR_ENVOI} new ones at a time).`
        )
      );
      return;
    }
    const fichiers = await choisirImages({ limite: placesRestantes, prefixe: 'realisation' });
    if (!fichiers.length) return;
    setNouvelles((p) => [...p, ...fichiers].slice(0, MAX_PAR_ENVOI));
    effacerErreur('images');
  };

  const enregistrer = async () => {
    const e: Record<string, string> = {};
    if (!titre.trim()) e.titre = tr('Donnez un titre à cette réalisation.', 'Give this project a title.');
    if (date && !dateValide(date)) e.date_realisation = tr('Date invalide.', 'Invalid date.');
    else if (date && date > aujourdhui()) e.date_realisation = tr('La date ne peut pas être dans le futur.', 'The date cannot be in the future.');
    setErreurs(e);
    if (Object.keys(e).length) {
      toastErreur(tr('Corrigez les champs signalés', 'Please correct the highlighted fields'), Object.values(e)[0]);
      return;
    }

    setEnregistrement(true);
    try {
      const fd = new FormData();
      ajouterChamps(fd, {
        titre: titre.trim(),
        description: description.trim() || null,
        lieu: lieu.trim() || null,
        date_realisation: date || null,
        id_metier: idMetier,
      });
      for (const f of nouvelles) await ajouterFichier(fd, 'images[]', f);
      aSupprimer.forEach((idImage) => fd.append('supprimer_images[]', String(idImage)));

      const res = await enregistrerRealisation(fd, idRealisation);
      if (res.status < 400 && res.data?.error === 0) {
        const nb = res.data.data?.images?.length ?? 0;
        if (nouvelles.length > 0 && nb === 0) {
          showAlert(
            tr('Réalisation enregistrée sans photo', 'Project saved without photos'),
            tr(
              "Les photos n'ont pas pu être envoyées. Réessayez depuis l'écran de modification.",
              'The photos could not be uploaded. Please try again from the edit screen.'
            )
          );
        } else {
          toastSucces(
            idRealisation ? tr('Réalisation mise à jour', 'Project updated') : tr('Réalisation publiée', 'Project published'),
            tr(`${nb} photo${nb > 1 ? 's' : ''}`, `${nb} photo${nb === 1 ? '' : 's'}`)
          );
        }
        quitter();
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      if (Object.keys(champs).length) {
        setErreurs(champs);
        toastErreur(tr('Corrigez les champs signalés', 'Please correct the highlighted fields'), Object.values(champs)[0]);
      } else alerterReponse(res, tr('Enregistrement impossible', 'Unable to save'));
    } catch (err) {
      alerterErreur(err, tr('Enregistrement impossible', 'Unable to save'));
    } finally {
      setEnregistrement(false);
    }
  };

  const supprimer = async () => {
    if (!idRealisation || suppression || enregistrement) return;
    const ok = await confirmer(
      tr('Supprimer la réalisation', 'Delete project'),
      tr('Cette réalisation et toutes ses photos seront définitivement supprimées.', 'This project and all its photos will be permanently deleted.'),
      tr('Supprimer', 'Delete')
    );
    if (!ok) return;
    setSuppression(true);
    try {
      const res = await supprimerRealisation(idRealisation);
      if (res.status < 400 && res.data?.error === 0) {
        toastSucces(tr('Réalisation supprimée', 'Project deleted'));
        quitter();
      } else alerterReponse(res, tr('Suppression impossible', 'Unable to delete'));
    } catch (e) {
      alerterErreur(e, tr('Suppression impossible', 'Unable to delete'));
    } finally {
      setSuppression(false);
    }
  };

  return (
    <FormScreen
      title={idRealisation ? tr('Modifier la réalisation', 'Edit project') : tr('Nouvelle réalisation', 'New project')}
      fallbackHref="/artisan-espace/realisations"
      rightIcon={idRealisation && pret ? 'trash-outline' : undefined}
      onRightPress={supprimer}
      rightAccessibilityLabel={tr('Supprimer cette réalisation', 'Delete this project')}
      loading={!autorise || !pret}
      scrollViewProps={clavier.propsScrollView}
      variant="espace"
      footer={
        <FormButton
          title={idRealisation ? tr('Enregistrer les modifications', 'Save changes') : tr('Publier la réalisation', 'Publish project')}
          icon="cloud-upload-outline"
          onPress={enregistrer}
          loading={enregistrement || suppression}
          testID="bouton-enregistrer-realisation"
        />
      }
    >
      <FormSection
        title={tr('Photos', 'Photos')}
        description={tr('Photos avant / après : JPG, PNG ou WEBP, 5 Mo maximum chacune.', 'Before / after photos: JPG, PNG or WEBP, 5 MB max each.')}
        right={<Text style={s.compteur}>{conservees + nouvelles.length} / {MAX_TOTAL}</Text>}
      >
        <View style={s.grille}>
          {existantes.map((img) => {
            const retiree = aSupprimer.includes(img.id_image);
            return (
              <View key={`e-${img.id_image}`} style={s.vignette}>
                <Image source={{ uri: urlStockage(img.chemin) ?? undefined }} style={[StyleSheet.absoluteFill, retiree && { opacity: 0.3 }]} contentFit="cover" />
                {retiree && <Text style={s.retireeTexte}>{tr('Sera supprimée', 'Will be deleted')}</Text>}
                <Pressable
                  onPress={() => setASupprimer((p) => (retiree ? p.filter((x) => x !== img.id_image) : [...p, img.id_image]))}
                  style={[s.vignetteBouton, retiree && { backgroundColor: FORM_COLORS.primary }]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={retiree ? tr('Garder la photo', 'Keep photo') : tr('Supprimer la photo', 'Delete photo')}
                >
                  <Ionicons name={retiree ? 'arrow-undo' : 'close'} size={16} color="#fff" />
                </Pressable>
              </View>
            );
          })}
          {nouvelles.map((f, i) => (
            <View key={`n-${f.uri}-${i}`} style={s.vignette}>
              <Image source={{ uri: f.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={s.nouvelle}>
                <Text style={s.nouvelleTexte}>{tr('Nouvelle', 'New')}</Text>
              </View>
              <Pressable
                onPress={() => setNouvelles((p) => p.filter((_, j) => j !== i))}
                style={s.vignetteBouton}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={tr('Retirer la photo', 'Remove photo')}
              >
                <Ionicons name="close" size={16} color="#fff" />
              </Pressable>
            </View>
          ))}
          <Pressable
            onPress={ajouterPhotos}
            style={[s.vignette, s.ajouter]}
            accessibilityRole="button"
            accessibilityLabel={tr('Ajouter des photos', 'Add photos')}
            testID="bouton-ajouter-photos"
          >
            <Ionicons name="add-circle-outline" size={28} color={FORM_COLORS.primary} />
            <Text style={s.ajouterTexte}>{tr('Ajouter', 'Add')}</Text>
          </Pressable>
        </View>
        {!!erreurs.images && <Text style={s.erreur}>{erreurs.images}</Text>}
        {!!erreurs.supprimer_images && <Text style={s.erreur}>{erreurs.supprimer_images}</Text>}
      </FormSection>

      <FormSection title={tr('Description du chantier', 'Job description')} divider={false}>
        <FormField label={tr('Titre', 'Title')} required error={erreurs.titre}>
          <FormInput
            {...clavier.champ('titre')}
            value={titre}
            onChangeText={(v) => {
              setTitre(v);
              effacerErreur('titre');
            }}
            placeholder={tr("ex : Rénovation d'une salle de bain", 'e.g. Bathroom renovation')}
            maxLength={255}
            error={!!erreurs.titre}
            testID="champ-titre"
          />
        </FormField>
        <FormField label={tr('Description', 'Description')} error={erreurs.description}>
          <FormInput
            {...clavier.champ('description', { multiligne: true })}
            value={description}
            onChangeText={setDescription}
            placeholder={tr('Travaux réalisés, matériaux utilisés, durée…', 'Work carried out, materials used, duration…')}
            maxLength={3000}
            error={!!erreurs.description}
            testID="champ-description"
          />
        </FormField>
        <FormField label={tr('Lieu', 'Location')} error={erreurs.lieu}>
          <FormInput
            {...clavier.champ('lieu')}
            value={lieu}
            onChangeText={setLieu}
            leftIcon="location-outline"
            placeholder={tr('ex : Kipé, Ratoma', 'e.g. Kipé, Ratoma')}
            autoCapitalize="words"
            error={!!erreurs.lieu}
            testID="champ-lieu"
          />
        </FormField>
        <FormRow>
          <FormField label={tr('Fin des travaux', 'Completion date')} error={erreurs.date_realisation} style={{ flex: 1 }}>
            <FormDateInput
              value={date || null}
              onChange={(v) => {
                setDate(v ?? '');
                effacerErreur('date_realisation');
              }}
              maxDate={aujourdhui()}
              placeholder={tr('Choisir', 'Choose')}
              error={!!erreurs.date_realisation}
            />
          </FormField>
          {metiers.length > 0 ? (
            <FormField label={tr('Métier concerné', 'Related trade')} error={erreurs.id_metier} style={{ flex: 1 }}>
              <FormSelect<number>
                value={idMetier}
                options={metiers.map((m) => ({ label: champ(m, 'nom'), value: m.id_metier, icon: iconeMetier(m) }))}
                onChange={(v) => {
                  setIdMetier(v);
                  effacerErreur('id_metier');
                }}
                placeholder={tr('Aucun', 'None')}
                title={tr('Métier concerné', 'Related trade')}
                allowClear
                onClear={() => setIdMetier(null)}
                error={!!erreurs.id_metier}
              />
            </FormField>
          ) : (
            <View style={{ flex: 1 }} />
          )}
        </FormRow>
      </FormSection>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  compteur: { fontWeight: '700', color: FORM_COLORS.text },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vignette: { width: '31.5%', aspectRatio: 1, borderRadius: FORM_RADIUS.input, overflow: 'hidden', backgroundColor: FORM_COLORS.chip },
  vignetteBouton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(217,45,32,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retireeTexte: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: FORM_COLORS.danger,
    fontWeight: '700',
    fontSize: 11.5,
  },
  nouvelle: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: FORM_COLORS.accent,
    borderRadius: FORM_RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  nouvelleTexte: { color: '#fff', fontWeight: '700', fontSize: 10.5 },
  ajouter: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: FORM_COLORS.secondaryBorder,
    backgroundColor: '#fff',
    gap: 2,
  },
  ajouterTexte: { color: FORM_COLORS.primary, fontWeight: '600', fontSize: 12.5 },
  erreur: { color: FORM_COLORS.danger, fontSize: 12, marginTop: 8 },
});
