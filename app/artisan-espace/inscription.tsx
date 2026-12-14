import { decrireErreur, erreursDeChamps, toastErreur } from '@/components/artisan-espace/erreurs';
import { COMMUNES_CONAKRY, VILLES_GUINEE } from '@/components/artisan-espace/format';
import MetiersSelecteur, { MAX_METIERS } from '@/components/artisan-espace/MetiersSelecteur';
import { ChampMotDePasse } from '@/components/artisan-espace/formulaire';
import {
  FORM_COLORS,
  FormAlert,
  FormButton,
  FormChips,
  FormField,
  FormInput,
  FormNavigation,
  FormScreen,
  FormSection,
  FormStepper,
  type FormInputProps,
} from '@/components/form';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { demanderCodeInscription, listerMetiers } from '@/services/artisanEspace';
import type { Metier } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

const NB_ETAPES = 4;

/** Étape où se trouve chaque champ (pour y renvoyer l'utilisateur en cas d'erreur serveur). */
const ETAPE_DU_CHAMP: Record<string, number> = {
  prenom: 0,
  nom: 0,
  nom_entreprise: 0,
  telephone: 0,
  email: 0,
  typeCompte: 0,
  metiers: 1,
  ville: 2,
  commune: 2,
  password: 3,
  password_confirmation: 3,
};

type Formulaire = {
  prenom: string;
  nom: string;
  nom_entreprise: string;
  telephone: string;
  email: string;
  ville: string;
  commune: string;
  password: string;
  password_confirmation: string;
};

const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export default function InscriptionArtisan() {
  const router = useRouter();
  const { tr } = useLangue();
  const etapes = [tr('Identité', 'Identity'), tr('Métiers', 'Trades'), tr('Zone', 'Area'), tr('Sécurité', 'Security')];
  const [etape, setEtape] = useState(0);
  const [form, setForm] = useState<Formulaire>({
    prenom: '',
    nom: '',
    nom_entreprise: '',
    telephone: '',
    email: '',
    ville: '',
    commune: '',
    password: '',
    password_confirmation: '',
  });
  const [metiers, setMetiers] = useState<Metier[] | null>(null);
  const [erreurMetiers, setErreurMetiers] = useState(false);
  const [selection, setSelection] = useState<number[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(false);

  const clavier = useFormulaireClavier<keyof Formulaire>([
    'prenom',
    'nom',
    'nom_entreprise',
    'telephone',
    'email',
    'ville',
    'commune',
    'password',
    'password_confirmation',
  ]);

  const chargerMetiers = async () => {
    setErreurMetiers(false);
    try {
      const res = await listerMetiers();
      if (res.status < 400 && Array.isArray(res.data?.data)) setMetiers(res.data.data);
      else setErreurMetiers(true);
    } catch {
      setErreurMetiers(true);
    }
  };

  useEffect(() => {
    chargerMetiers();
  }, []);

  const maj = (cle: keyof Formulaire) => (v: string) => {
    setForm((p) => ({ ...p, [cle]: v }));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  /** Champ texte du kit relié au formulaire, au clavier et aux erreurs. */
  const champ = (
    cle: Exclude<keyof Formulaire, 'password' | 'password_confirmation'>,
    label: string,
    props: Omit<FormInputProps, 'value' | 'onChangeText'> & { requis?: boolean; aide?: string } = {}
  ) => {
    const { requis, aide, ...reste } = props;
    return (
      <FormField label={label} required={requis} error={erreurs[cle]} hint={aide}>
        <FormInput
          {...clavier.champ(cle)}
          value={form[cle]}
          onChangeText={maj(cle)}
          error={!!erreurs[cle]}
          accessibilityLabel={label}
          {...reste}
        />
      </FormField>
    );
  };

  const validerEtape = (n: number): Record<string, string> => {
    const e: Record<string, string> = {};
    if (n === 0) {
      if (!form.prenom.trim()) e.prenom = tr('Votre prénom est obligatoire.', 'Your first name is required.');
      if (!form.nom.trim()) e.nom = tr('Votre nom est obligatoire.', 'Your last name is required.');
      if (form.telephone.replace(/\D/g, '').length < 8) {
        e.telephone = tr('Saisissez un numéro de téléphone valide.', 'Enter a valid phone number.');
      }
      if (!emailValide(form.email)) e.email = tr('Saisissez une adresse e-mail valide.', 'Enter a valid email address.');
    }
    if (n === 1 && selection.length === 0) e.metiers = tr('Choisissez au moins un métier.', 'Choose at least one trade.');
    if (n === 2 && !form.ville.trim()) e.ville = tr('Indiquez la ville où vous travaillez.', 'Enter the city where you work.');
    if (n === 3) {
      if (form.password.length < 6) e.password = tr('Au moins 6 caractères.', 'At least 6 characters.');
      if (form.password_confirmation !== form.password) {
        e.password_confirmation = tr('Les deux mots de passe sont différents.', 'The two passwords do not match.');
      }
    }
    return e;
  };

  const allerA = (n: number) => {
    setEtape(n);
    clavier.revenirEnHaut();
  };

  const suivant = () => {
    const e = validerEtape(etape);
    setErreurs(e);
    if (Object.keys(e).length) return;
    if (etape < NB_ETAPES - 1) allerA(etape + 1);
    else envoyer();
  };

  const precedent = () => {
    setErreurs({});
    if (etape > 0) allerA(etape - 1);
  };

  const envoyer = async () => {
    setChargement(true);
    try {
      const res = await demanderCodeInscription({
        prenom: form.prenom.trim(),
        nom: form.nom.trim(),
        nom_entreprise: form.nom_entreprise.trim() || undefined,
        telephone: form.telephone.trim(),
        email: form.email.trim(),
        metiers: selection,
        ville: form.ville.trim() || undefined,
        commune: form.commune.trim() || undefined,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      if (res.status < 400 && res.data?.error === 0) {
        router.push({
          pathname: '/artisan-espace/verification',
          params: { email: form.email.trim(), prenom: form.prenom.trim() },
        });
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      if (Object.keys(champs).length) {
        setErreurs(champs);
        const etapeErreur = Math.min(...Object.keys(champs).map((c) => ETAPE_DU_CHAMP[c] ?? 0));
        allerA(etapeErreur);
        toastErreur(tr('Corrigez les champs signalés', 'Please correct the highlighted fields'), Object.values(champs)[0]);
      } else {
        showAlert(
          tr('Inscription refusée', 'Sign-up refused'),
          res.data?.message || tr("Cette inscription n'a pas pu aboutir.", 'This sign-up could not be completed.')
        );
      }
    } catch (e) {
      const { titre, message } = decrireErreur(e, tr('Inscription impossible', 'Unable to sign up'));
      showAlert(titre, message);
    } finally {
      setChargement(false);
    }
  };

  const derniere = etape === NB_ETAPES - 1;

  return (
    <FormScreen
      title={tr('Créer mon compte artisan', 'Create my artisan account')}
      subtitle={tr('Profil gratuit · sans commission', 'Free profile · no commission')}
      variant="espace"
      fallbackHref="/artisan-espace"
      headerExtra={<FormStepper steps={etapes} current={etape} />}
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormNavigation
          onPrev={etape > 0 ? precedent : undefined}
          onNext={suivant}
          nextLabel={derniere ? tr('Recevoir mon code', 'Get my code') : tr('Suivant', 'Next')}
          loading={chargement}
        />
      }
    >
      {etape === 0 && (
        <FormSection
          title={tr('Qui êtes-vous ?', 'Who are you?')}
          description={tr(
            'Ces informations permettent aux clients de vous reconnaître et de vous contacter.',
            'This information helps clients recognise and contact you.'
          )}
          divider={false}
        >
          {champ('prenom', tr('Prénom', 'First name'), {
            requis: true,
            leftIcon: 'person-outline',
            placeholder: tr('ex : Mamadou', 'e.g. Mamadou'),
            autoCapitalize: 'words',
            testID: 'champ-prenom',
          })}
          {champ('nom', tr('Nom', 'Last name'), {
            requis: true,
            leftIcon: 'person-outline',
            placeholder: tr('ex : Bah', 'e.g. Bah'),
            autoCapitalize: 'words',
            testID: 'champ-nom',
          })}
          {champ('nom_entreprise', tr("Nom de l'entreprise", 'Company name'), {
            leftIcon: 'briefcase-outline',
            placeholder: tr('Facultatif — ex : Bah Plomberie', 'Optional — e.g. Bah Plomberie'),
            autoCapitalize: 'words',
            aide: tr('Laissez vide si vous travaillez à votre nom.', 'Leave blank if you work under your own name.'),
            testID: 'champ-entreprise',
          })}
          {champ('telephone', tr('Téléphone', 'Phone'), {
            requis: true,
            leftIcon: 'call-outline',
            placeholder: tr('ex : 620 00 00 00', 'e.g. 620 00 00 00'),
            keyboardType: 'phone-pad',
            testID: 'champ-telephone',
          })}
          {champ('email', tr('Adresse e-mail', 'Email address'), {
            requis: true,
            leftIcon: 'mail-outline',
            placeholder: tr('ex : mamadou@gmail.com', 'e.g. mamadou@gmail.com'),
            keyboardType: 'email-address',
            autoCapitalize: 'none',
            autoCorrect: false,
            aide: tr(
              'Un code de confirmation vous sera envoyé à cette adresse.',
              'A confirmation code will be sent to this address.'
            ),
            testID: 'champ-email',
          })}
        </FormSection>
      )}

      {etape === 1 && (
        <FormSection
          title={tr('Quels sont vos métiers ?', 'What are your trades?')}
          description={tr(
            `Choisissez de 1 à ${MAX_METIERS} métiers. Le premier choisi sera votre métier principal (modifiable).`,
            `Choose 1 to ${MAX_METIERS} trades. The first one you choose will be your main trade (you can change it).`
          )}
          divider={false}
        >
          {metiers === null && !erreurMetiers && <ActivityIndicator color={FORM_COLORS.primary} style={{ marginVertical: 30 }} />}
          {erreurMetiers && (
            <FormAlert
              type="danger"
              title={tr('Impossible de charger les métiers', 'Unable to load the trades')}
              message={tr('Vérifiez votre connexion puis réessayez.', 'Check your connection and try again.')}
              action={
                <FormButton
                  title={tr('Réessayer', 'Try again')}
                  icon="refresh"
                  size="small"
                  variant="secondary"
                  onPress={chargerMetiers}
                />
              }
            />
          )}
          {metiers && (
            <MetiersSelecteur
              metiers={metiers}
              selection={selection}
              onChange={(ids) => {
                setSelection(ids);
                if (erreurs.metiers) setErreurs((p) => ({ ...p, metiers: '' }));
              }}
              onLimite={() =>
                toastErreur(
                  tr(`${MAX_METIERS} métiers maximum`, `${MAX_METIERS} trades maximum`),
                  tr('Retirez un métier pour en choisir un autre.', 'Remove a trade to choose another one.')
                )
              }
              erreur={erreurs.metiers}
            />
          )}
        </FormSection>
      )}

      {etape === 2 && (
        <FormSection
          title={tr('Où travaillez-vous ?', 'Where do you work?')}
          description={tr(
            'Les clients recherchent souvent un artisan proche de chez eux.',
            'Clients often look for an artisan close to home.'
          )}
          divider={false}
        >
          {champ('ville', tr('Ville', 'City'), {
            requis: true,
            leftIcon: 'business-outline',
            placeholder: tr('ex : Conakry', 'e.g. Conakry'),
            autoCapitalize: 'words',
            testID: 'champ-ville',
          })}
          <View style={s.puces}>
            <FormChips<string>
              options={VILLES_GUINEE.map((v) => ({ label: v, value: v }))}
              values={form.ville ? [form.ville] : []}
              onToggle={(v) => maj('ville')(v)}
            />
          </View>
          {champ('commune', tr('Commune / quartier', 'District / neighbourhood'), {
            leftIcon: 'navigate-outline',
            placeholder: tr('ex : Ratoma', 'e.g. Ratoma'),
            autoCapitalize: 'words',
            testID: 'champ-commune',
          })}
          {form.ville.trim().toLowerCase() === 'conakry' && (
            <View style={s.puces}>
              <FormChips<string>
                options={COMMUNES_CONAKRY.map((c) => ({ label: c, value: c }))}
                values={form.commune ? [form.commune] : []}
                onToggle={(c) => maj('commune')(c)}
              />
            </View>
          )}
          <Text style={s.aide}>
            {tr(
              'Vous pourrez préciser votre adresse et votre position sur la carte plus tard.',
              'You can add your address and your location on the map later.'
            )}
          </Text>
        </FormSection>
      )}

      {etape === 3 && (
        <FormSection
          title={tr('Sécurisez votre compte', 'Secure your account')}
          description={tr("Choisissez un mot de passe d'au moins 6 caractères.", 'Choose a password with at least 6 characters.')}
          divider={false}
        >
          <FormField label={tr('Mot de passe', 'Password')} required error={erreurs.password}>
            <ChampMotDePasse
              {...clavier.champ('password')}
              value={form.password}
              onChangeText={maj('password')}
              placeholder={tr('6 caractères minimum', 'At least 6 characters')}
              autoComplete="new-password"
              error={!!erreurs.password}
              testID="champ-password"
            />
          </FormField>
          <FormField label={tr('Confirmez le mot de passe', 'Confirm the password')} required error={erreurs.password_confirmation}>
            <ChampMotDePasse
              {...clavier.champ('password_confirmation', { onSubmitEditing: suivant })}
              value={form.password_confirmation}
              onChangeText={maj('password_confirmation')}
              placeholder={tr('Ressaisissez le mot de passe', 'Re-enter the password')}
              autoComplete="new-password"
              error={!!erreurs.password_confirmation}
              testID="champ-password-confirmation"
            />
          </FormField>
          <FormAlert
            type="success"
            title={tr('Récapitulatif', 'Summary')}
            message={tr(
              `${form.prenom} ${form.nom} · ${selection.length} métier${selection.length > 1 ? 's' : ''} · ${form.ville}`,
              `${form.prenom} ${form.nom} · ${selection.length} trade${selection.length > 1 ? 's' : ''} · ${form.ville}`
            )}
          />
          <Text style={s.aide}>
            {tr(
              "En créant votre compte, vous acceptez que votre profil professionnel soit visible publiquement dans l'annuaire des artisans.",
              'By creating your account, you agree that your professional profile will be publicly visible in the artisan directory.'
            )}
          </Text>
        </FormSection>
      )}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  puces: { marginTop: -6, marginBottom: 16 },
  aide: { fontSize: 12.5, color: FORM_COLORS.muted, lineHeight: 18 },
});
