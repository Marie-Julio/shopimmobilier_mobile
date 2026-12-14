import { alerterErreur, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ChampMotDePasse } from '@/components/artisan-espace/formulaire';
import { FormButton, FormField, FormScreen, FormSection } from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { changerMotDePasse } from '@/services/artisanEspace';
import { showAlert } from '@/utils/alert';
import { useRouter } from 'expo-router';
import { useState } from 'react';

type Champs = { current_password: string; password: string; password_confirmation: string };

/** Changement du mot de passe depuis les paramètres de l'espace artisan. */
export default function ChangerMotDePasse() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const [mdp, setMdp] = useState<Champs>({ current_password: '', password: '', password_confirmation: '' });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [enregistrement, setEnregistrement] = useState(false);
  const clavier = useFormulaireClavier(['current_password', 'password', 'password_confirmation']);

  const maj = (cle: keyof Champs) => (v: string) => {
    setMdp((p) => ({ ...p, [cle]: v }));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  const changer = async () => {
    const e: Record<string, string> = {};
    if (!mdp.current_password) e.current_password = tr('Saisissez votre mot de passe actuel.', 'Enter your current password.');
    if (mdp.password.length < 6) e.password = tr('Au moins 6 caractères.', 'At least 6 characters.');
    if (mdp.password !== mdp.password_confirmation) {
      e.password_confirmation = tr('Les deux mots de passe sont différents.', 'The two passwords do not match.');
    }
    setErreurs(e);
    if (Object.keys(e).length) return;
    setEnregistrement(true);
    try {
      const res = await changerMotDePasse(mdp.current_password, mdp.password, mdp.password_confirmation);
      if (res.status < 400 && res.data?.error === 0) {
        setMdp({ current_password: '', password: '', password_confirmation: '' });
        toastSucces(tr('Mot de passe modifié', 'Password changed'), res.data.message);
        if (router.canGoBack()) router.back();
        else router.replace('/artisan-espace/parametres');
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      if (Object.keys(champs).length) {
        setErreurs(champs);
        toastErreur(tr('Mot de passe non modifié', 'Password not changed'), Object.values(champs)[0]);
      } else {
        showAlert(
          tr('Échec', 'Failed'),
          res.data?.message || tr('Impossible de modifier le mot de passe.', 'Unable to change the password.')
        );
      }
    } catch (err) {
      alerterErreur(err, tr('Échec', 'Failed'));
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <FormScreen
      title={tr('Mot de passe', 'Password')}
      subtitle={tr('Sécurité du compte', 'Account security')}
      variant="espace"
      fallbackHref="/artisan-espace/parametres"
      loading={!autorise}
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormButton
          title={tr('Mettre à jour le mot de passe', 'Update password')}
          icon="shield-checkmark-outline"
          onPress={changer}
          loading={enregistrement}
          testID="bouton-changer-mdp"
        />
      }
    >
      <FormSection
        title={tr('Changer de mot de passe', 'Change password')}
        description={tr(
          "Choisissez un mot de passe d'au moins 6 caractères que vous n'utilisez pas ailleurs.",
          "Choose a password with at least 6 characters that you don't use anywhere else."
        )}
        divider={false}
      >
        <FormField label={tr('Mot de passe actuel', 'Current password')} required error={erreurs.current_password}>
          <ChampMotDePasse
            {...clavier.champ('current_password')}
            value={mdp.current_password}
            onChangeText={maj('current_password')}
            leftIcon="key-outline"
            autoComplete="current-password"
            error={!!erreurs.current_password}
            testID="champ-mdp-actuel"
          />
        </FormField>
        <FormField label={tr('Nouveau mot de passe', 'New password')} required error={erreurs.password}>
          <ChampMotDePasse
            {...clavier.champ('password')}
            value={mdp.password}
            onChangeText={maj('password')}
            placeholder={tr('6 caractères minimum', 'At least 6 characters')}
            autoComplete="new-password"
            error={!!erreurs.password}
            testID="champ-mdp-nouveau"
          />
        </FormField>
        <FormField
          label={tr('Confirmez le nouveau mot de passe', 'Confirm the new password')}
          required
          error={erreurs.password_confirmation}
        >
          <ChampMotDePasse
            {...clavier.champ('password_confirmation', { onSubmitEditing: changer })}
            value={mdp.password_confirmation}
            onChangeText={maj('password_confirmation')}
            autoComplete="new-password"
            error={!!erreurs.password_confirmation}
            testID="champ-mdp-confirmation"
          />
        </FormField>
      </FormSection>
      {clavier.espaceClavier}
    </FormScreen>
  );
}
