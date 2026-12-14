import { alerterErreur, alerterReponse, confirmer, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ajouterChamps, ajouterFichier, choisirDocument, choisirImages, prendrePhoto, type FichierLocal } from '@/components/artisan-espace/fichiers';
import {
  FORM_COLORS,
  FORM_RADIUS,
  FormAlert,
  FormButton,
  FormField,
  FormInput,
  FormScreen,
  FormSection,
} from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { enregistrerDiplome, listerDiplomes, supprimerDiplome } from '@/services/artisanEspace';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

type Champs = { intitule: string; etablissement: string; annee: string };

const ANNEE_MIN = 1950;
const estPdf = (nom?: string | null) => !!nom && /\.pdf($|\?)/i.test(nom);

/** Ajout / modification d'un diplôme ou certificat (avec justificatif PDF ou photo). */
export default function FormulaireDiplome() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const idDiplome = id ? Number(id) : null;
  const [pret, setPret] = useState(!idDiplome);
  const [champs, setChamps] = useState<Champs>({ intitule: '', etablissement: '', annee: '' });
  const [fichierActuel, setFichierActuel] = useState<string | null>(null);
  const [fichier, setFichier] = useState<FichierLocal | null>(null);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [enregistrement, setEnregistrement] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const clavier = useFormulaireClavier(['intitule', 'etablissement', 'annee']);

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/artisan-espace/diplomes');
  };

  useEffect(() => {
    if (!autorise || !idDiplome) return;
    (async () => {
      try {
        const res = await listerDiplomes();
        const d = res.status < 400 && res.data?.error === 0 ? res.data.data?.find((x) => x.id_diplome === idDiplome) : null;
        if (!d) {
          showAlert(tr('Introuvable', 'Not found'), tr("Ce diplôme n'existe plus.", 'This certificate no longer exists.'));
          quitter();
          return;
        }
        setChamps({ intitule: d.intitule ?? '', etablissement: d.etablissement ?? '', annee: d.annee ? String(d.annee) : '' });
        setFichierActuel(d.fichier ?? null);
        setPret(true);
      } catch (e) {
        alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
        quitter();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autorise, idDiplome]);

  const maj = (cle: keyof Champs) => (v: string) => {
    setChamps((p) => ({ ...p, [cle]: v }));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  const choisirFichier = async (source: 'document' | 'galerie' | 'camera') => {
    const f =
      source === 'document'
        ? await choisirDocument()
        : source === 'camera'
          ? await prendrePhoto('diplome')
          : (await choisirImages({ prefixe: 'diplome' }))[0] ?? null;
    if (!f) return;
    if (!['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'].includes(f.type.toLowerCase())) {
      showAlert(
        tr('Format non accepté', 'Unsupported format'),
        tr('Pour un diplôme, utilisez un PDF, un JPG ou un PNG.', 'For a certificate, please use a PDF, JPG or PNG file.')
      );
      return;
    }
    setFichier(f);
    if (erreurs.fichier) setErreurs((p) => ({ ...p, fichier: '' }));
  };

  const enregistrer = async () => {
    const e: Record<string, string> = {};
    if (!champs.intitule.trim()) e.intitule = tr("Indiquez l'intitulé du diplôme ou du certificat.", 'Enter the name of the diploma or certificate.');
    const anneeMax = new Date().getFullYear();
    if (champs.annee.trim()) {
      const a = Number(champs.annee);
      if (!Number.isInteger(a) || a < ANNEE_MIN || a > anneeMax) {
        e.annee = tr(`Une année entre ${ANNEE_MIN} et ${anneeMax}.`, `A year between ${ANNEE_MIN} and ${anneeMax}.`);
      }
    }
    setErreurs(e);
    if (Object.keys(e).length) {
      toastErreur(tr('Corrigez les champs signalés', 'Please correct the highlighted fields'), Object.values(e)[0]);
      return;
    }

    setEnregistrement(true);
    try {
      const fd = new FormData();
      ajouterChamps(fd, {
        intitule: champs.intitule.trim(),
        etablissement: champs.etablissement.trim() || null,
        annee: champs.annee.trim() || null,
      });
      if (fichier) await ajouterFichier(fd, 'fichier', fichier);
      const res = await enregistrerDiplome(fd, idDiplome);
      if (res.status < 400 && res.data?.error === 0) {
        toastSucces(
          idDiplome ? tr('Diplôme mis à jour', 'Certificate updated') : tr('Diplôme ajouté', 'Certificate added'),
          fichier && idDiplome ? tr('Il sera de nouveau vérifié par notre équipe.', 'It will be verified again by our team.') : undefined
        );
        quitter();
        return;
      }
      const erreursServeur = erreursDeChamps(res.data?.errors);
      if (Object.keys(erreursServeur).length) {
        setErreurs(erreursServeur);
        toastErreur(tr('Corrigez les champs signalés', 'Please correct the highlighted fields'), Object.values(erreursServeur)[0]);
      } else alerterReponse(res, tr('Enregistrement impossible', 'Unable to save'));
    } catch (err) {
      alerterErreur(err, tr('Enregistrement impossible', 'Unable to save'));
    } finally {
      setEnregistrement(false);
    }
  };

  const supprimer = async () => {
    if (!idDiplome || suppression || enregistrement) return;
    const ok = await confirmer(
      tr('Supprimer le diplôme', 'Delete certificate'),
      tr(`« ${champs.intitule} » sera supprimé de votre profil.`, `"${champs.intitule}" will be removed from your profile.`),
      tr('Supprimer', 'Delete')
    );
    if (!ok) return;
    setSuppression(true);
    try {
      const res = await supprimerDiplome(idDiplome);
      if (res.status < 400 && res.data?.error === 0) {
        toastSucces(tr('Diplôme supprimé', 'Certificate deleted'));
        quitter();
      } else alerterReponse(res, tr('Suppression impossible', 'Unable to delete'));
    } catch (e) {
      alerterErreur(e, tr('Suppression impossible', 'Unable to delete'));
    } finally {
      setSuppression(false);
    }
  };

  const ouvrirFichierActuel = () => {
    const url = urlStockage(fichierActuel);
    if (url) {
      Linking.openURL(url).catch(() =>
        showAlert(tr('Ouverture impossible', 'Unable to open'), tr("Le fichier n'a pas pu être ouvert.", 'The file could not be opened.'))
      );
    }
  };

  return (
    <FormScreen
      title={idDiplome ? tr('Modifier le diplôme', 'Edit certificate') : tr('Nouveau diplôme', 'New certificate')}
      fallbackHref="/artisan-espace/diplomes"
      rightIcon={idDiplome && pret ? 'trash-outline' : undefined}
      onRightPress={supprimer}
      rightAccessibilityLabel={tr('Supprimer ce diplôme', 'Delete this certificate')}
      loading={!autorise || !pret}
      scrollViewProps={clavier.propsScrollView}
      variant="espace"
      footer={
        <FormButton
          title={idDiplome ? tr('Enregistrer', 'Save') : tr('Ajouter le diplôme', 'Add certificate')}
          icon="checkmark"
          onPress={enregistrer}
          loading={enregistrement || suppression}
          testID="bouton-enregistrer-diplome"
        />
      }
    >
      <FormSection title={tr('Informations', 'Information')}>
        <FormField label={tr('Intitulé', 'Title')} required error={erreurs.intitule}>
          <FormInput
            {...clavier.champ('intitule')}
            value={champs.intitule}
            onChangeText={maj('intitule')}
            placeholder={tr('ex : CAP Plomberie, Habilitation électrique', 'e.g. Plumbing certificate, Electrical safety clearance')}
            maxLength={255}
            error={!!erreurs.intitule}
            testID="champ-intitule"
          />
        </FormField>
        <FormField label={tr('Établissement', 'Institution')} error={erreurs.etablissement}>
          <FormInput
            {...clavier.champ('etablissement')}
            value={champs.etablissement}
            onChangeText={maj('etablissement')}
            leftIcon="school-outline"
            placeholder={tr('ex : Centre de formation de Matoto', 'e.g. Matoto training centre')}
            maxLength={255}
            error={!!erreurs.etablissement}
            testID="champ-etablissement"
          />
        </FormField>
        <FormField label={tr("Année d'obtention", 'Year obtained')} error={erreurs.annee} style={{ width: '50%' }}>
          <FormInput
            {...clavier.champ('annee')}
            value={champs.annee}
            onChangeText={(v) => maj('annee')(v.replace(/\D/g, '').slice(0, 4))}
            leftIcon="calendar-outline"
            placeholder={tr('ex : 2015', 'e.g. 2015')}
            keyboardType="number-pad"
            maxLength={4}
            error={!!erreurs.annee}
            testID="champ-annee"
          />
        </FormField>
      </FormSection>

      <FormSection
        title={tr('Justificatif', 'Supporting document')}
        description={tr('PDF ou photo du document, 5 Mo maximum.', 'PDF or photo of the document, 5 MB max.')}
        divider={false}
      >
        {fichier ? (
          <View style={s.fichier}>
            {fichier.type.startsWith('image/') ? (
              <Image source={{ uri: fichier.uri }} style={s.fichierApercu} contentFit="cover" />
            ) : (
              <View style={[s.fichierApercu, s.fichierIcone]}>
                <Ionicons name="document-text" size={24} color={FORM_COLORS.danger} />
              </View>
            )}
            <Text style={s.fichierNom} numberOfLines={2}>
              {fichier.name}
            </Text>
            <Pressable onPress={() => setFichier(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Retirer le fichier', 'Remove file')}>
              <Ionicons name="close-circle" size={24} color={FORM_COLORS.danger} />
            </Pressable>
          </View>
        ) : fichierActuel ? (
          <Pressable onPress={ouvrirFichierActuel} style={s.fichier} accessibilityRole="button">
            <View style={[s.fichierApercu, s.fichierIcone]}>
              <Ionicons name={estPdf(fichierActuel) ? 'document-text' : 'image'} size={24} color={FORM_COLORS.info} />
            </View>
            <Text style={s.fichierNom}>{tr("Fichier actuel — toucher pour l'ouvrir", 'Current file — tap to open it')}</Text>
            <Ionicons name="open-outline" size={18} color={FORM_COLORS.muted} />
          </Pressable>
        ) : null}
        <View style={s.sources}>
          <FormButton
            title={tr('Document', 'Document')}
            icon="document-attach-outline"
            size="small"
            variant="secondary"
            onPress={() => choisirFichier('document')}
            style={{ flex: 1 }}
            testID="bouton-fichier-document"
          />
          <FormButton
            title={tr('Galerie', 'Gallery')}
            icon="images-outline"
            size="small"
            variant="secondary"
            onPress={() => choisirFichier('galerie')}
            style={{ flex: 1 }}
            testID="bouton-fichier-galerie"
          />
          {Platform.OS !== 'web' && (
            <FormButton title={tr('Photo', 'Photo')} icon="camera-outline" size="small" variant="secondary" onPress={() => choisirFichier('camera')} style={{ flex: 1 }} />
          )}
        </View>
        {!!erreurs.fichier && <Text style={s.erreur}>{erreurs.fichier}</Text>}
        {!!idDiplome && !!fichier && (
          <View style={{ marginTop: 14 }}>
            <FormAlert
              type="warning"
              message={tr(
                'Remplacer le fichier relance la vérification du diplôme par notre équipe.',
                'Replacing the file restarts the verification of the certificate by our team.'
              )}
            />
          </View>
        )}
      </FormSection>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  fichier: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: FORM_RADIUS.input,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  fichierApercu: { width: 46, height: 46, borderRadius: 8, overflow: 'hidden' },
  fichierIcone: { backgroundColor: FORM_COLORS.chip, alignItems: 'center', justifyContent: 'center' },
  fichierNom: { flex: 1, color: FORM_COLORS.text, fontWeight: '500', fontSize: 13.5 },
  sources: { flexDirection: 'row', gap: 8 },
  erreur: { color: FORM_COLORS.danger, fontSize: 12, marginTop: 8 },
});
