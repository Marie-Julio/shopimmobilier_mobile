import { alerterErreur, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import MetiersSelecteur, { MAX_METIERS } from '@/components/artisan-espace/MetiersSelecteur';
import { FormButton, FormScreen, FormSection } from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { trad, useLangue } from '@/i18n';
import { listerMetiers, lireMoi, majMetiers } from '@/services/artisanEspace';
import type { Metier } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

export default function MesMetiers() {
  const router = useRouter();
  const { autorise } = useArtisanGuard();
  const { tr } = useLangue();
  const [metiers, setMetiers] = useState<Metier[] | null>(null);
  const [selection, setSelection] = useState<number[]>([]);
  const [initiale, setInitiale] = useState<number[]>([]);
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  useEffect(() => {
    if (!autorise) return;
    (async () => {
      try {
        const [resMetiers, resMoi] = await Promise.all([listerMetiers(), lireMoi()]);
        if (resMetiers.status < 400 && Array.isArray(resMetiers.data?.data)) setMetiers(resMetiers.data.data);
        else setMetiers((m) => m ?? []);
        if (resMoi.status < 400 && resMoi.data?.error === 0) {
          const actuels = [...(resMoi.data.data.metiers ?? [])]
            .sort((a, b) => Number(!!b.principal) - Number(!!a.principal))
            .map((m) => m.id_metier);
          setSelection(actuels);
          setInitiale(actuels);
        }
      } catch (e) {
        // trad() : évalué à l'appel, sans relancer le chargement à chaque changement de langue.
        alerterErreur(e, trad('Chargement impossible', 'Unable to load'));
        setMetiers((m) => m ?? []);
      }
    })();
  }, [autorise]);

  const modifie = selection.join(',') !== initiale.join(',');

  const enregistrer = async () => {
    if (selection.length === 0) {
      setErreur(tr('Choisissez au moins un métier.', 'Choose at least one trade.'));
      return;
    }
    setEnregistrement(true);
    try {
      const res = await majMetiers(selection, selection[0]);
      if (res.status < 400 && res.data?.error === 0) {
        setInitiale(selection);
        toastSucces(tr('Métiers enregistrés', 'Trades saved'), tr('Votre profil public est à jour.', 'Your public profile is up to date.'));
        if (router.canGoBack()) router.back();
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      const message = champs.metiers || champs.principal || res.data?.message;
      if (champs.metiers || champs.principal) setErreur(message ?? '');
      else
        showAlert(
          tr('Enregistrement impossible', 'Unable to save'),
          message || tr('Vos métiers n’ont pas pu être enregistrés.', 'Your trades could not be saved.')
        );
    } catch (e) {
      alerterErreur(e, tr('Enregistrement impossible', 'Unable to save'));
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <FormScreen
      title={tr('Mes métiers', 'My trades')}
      subtitle={tr(`De 1 à ${MAX_METIERS} métiers`, `1 to ${MAX_METIERS} trades`)}
      leftIcon="back"
      fallbackHref="/artisan-espace/dashboard"
      variant="espace"
      loading={!autorise || metiers === null}
      footer={
        <FormButton
          title={tr('Enregistrer mes métiers', 'Save my trades')}
          icon="checkmark"
          onPress={enregistrer}
          loading={enregistrement}
          disabled={!modifie || selection.length === 0}
          testID="bouton-enregistrer-metiers"
        />
      }
    >
      {metiers && (
        <FormSection
          title={tr('Vos métiers', 'Your trades')}
          description={tr(
            "Touchez un métier pour l'ajouter ou le retirer. Votre métier principal apparaît en premier sur votre profil et dans les recherches.",
            'Tap a trade to add or remove it. Your main trade appears first on your profile and in search results.'
          )}
          divider={false}
        >
          <MetiersSelecteur
            metiers={metiers}
            selection={selection}
            onChange={(ids) => {
              setSelection(ids);
              setErreur('');
            }}
            onLimite={() =>
              toastErreur(
                tr(`${MAX_METIERS} métiers maximum`, `${MAX_METIERS} trades maximum`),
                tr('Retirez un métier pour en choisir un autre.', 'Remove a trade to choose another one.')
              )
            }
            erreur={erreur}
          />
        </FormSection>
      )}
    </FormScreen>
  );
}
