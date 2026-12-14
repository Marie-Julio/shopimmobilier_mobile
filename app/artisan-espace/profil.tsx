import CarteApercu from '@/components/artisan-espace/CarteApercu';
import { alerterErreur, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ajouterChamps, ajouterFichier, choisirImages, prendrePhoto, type FichierLocal } from '@/components/artisan-espace/fichiers';
import { COMMUNES_CONAKRY, LIBELLES_DISPONIBILITE } from '@/components/artisan-espace/format';
import { iconeMetier } from '@/components/artisan-espace/icones';
import { IMAGE_ARTISAN_DEFAUT } from '@/components/artisans/utils';
import {
  FORM_COLORS,
  FORM_RADIUS,
  FormAlert,
  FormButton,
  FormChips,
  FormField,
  FormInput,
  FormLink,
  FormPillButton,
  FormRow,
  FormScreen,
  FormSection,
  FormSegmented,
  type FormInputProps,
} from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { lireMoi, majProfil } from '@/services/artisanEspace';
import type { ArtisanPrive, Disponibilite } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type Formulaire = {
  prenom: string;
  nom: string;
  nom_entreprise: string;
  bio: string;
  annees_experience: string;
  tarif_indicatif: string;
  disponibilite: Disponibilite;
  telephone: string;
  whatsapp: string;
  email_pro: string;
  site_web: string;
  facebook: string;
  pays: string;
  ville: string;
  commune: string;
  quartier: string;
  adresse: string;
  zone_intervention: string;
  latitude: string;
  longitude: string;
};

type ChampTexte = Exclude<keyof Formulaire, 'disponibilite'>;

const CHAMPS: ChampTexte[] = [
  'prenom',
  'nom',
  'nom_entreprise',
  'bio',
  'annees_experience',
  'tarif_indicatif',
  'telephone',
  'whatsapp',
  'email_pro',
  'site_web',
  'facebook',
  'pays',
  'ville',
  'commune',
  'quartier',
  'adresse',
  'zone_intervention',
  'latitude',
  'longitude',
];

const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));

function depuisArtisan(a: ArtisanPrive): Formulaire {
  return {
    prenom: texte(a.utilisateur?.prenom ?? a.prenom),
    nom: texte(a.utilisateur?.nom ?? a.nom),
    nom_entreprise: texte(a.nom_entreprise),
    bio: texte(a.bio),
    annees_experience: a.annees_experience ? String(a.annees_experience) : '',
    tarif_indicatif: texte(a.tarif_indicatif),
    disponibilite: a.disponibilite ?? 'disponible',
    telephone: texte(a.telephone),
    whatsapp: texte(a.whatsapp),
    email_pro: texte(a.email_pro),
    site_web: texte(a.site_web),
    facebook: texte(a.facebook),
    pays: texte(a.pays) || 'Guinée',
    ville: texte(a.ville),
    commune: texte(a.commune),
    quartier: texte(a.quartier),
    adresse: texte(a.adresse),
    zone_intervention: texte(a.zone_intervention),
    latitude: a.latitude !== null && a.latitude !== undefined ? String(a.latitude) : '',
    longitude: a.longitude !== null && a.longitude !== undefined ? String(a.longitude) : '',
  };
}

const nombre = (v: string) => {
  const n = Number(v.replace(',', '.').trim());
  return v.trim() !== '' && Number.isFinite(n) ? n : null;
};

// Sans signal GPS, la recherche de position peut durer indéfiniment.
const DELAI_POSITION_MS = 20000;

type OptionsChamp = Omit<FormInputProps, 'value' | 'onChangeText'> & {
  requis?: boolean;
  aide?: string;
  multiligne?: boolean;
  filtre?: (v: string) => string;
  style?: StyleProp<ViewStyle>;
  apres?: ReactNode;
};

export default function ProfilArtisan() {
  const router = useRouter();
  const { autorise } = useArtisanGuard();
  const { tr, champ: champLangue } = useLangue();
  const { bienvenue } = useLocalSearchParams<{ bienvenue?: string }>();
  const [artisan, setArtisan] = useState<ArtisanPrive | null>(null);
  const [form, setForm] = useState<Formulaire | null>(null);
  const [photoProfil, setPhotoProfil] = useState<FichierLocal | null>(null);
  const [photoCouverture, setPhotoCouverture] = useState<FichierLocal | null>(null);
  const [supprimerCouverture, setSupprimerCouverture] = useState(false);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [enregistrement, setEnregistrement] = useState(false);
  const [localisation, setLocalisation] = useState(false);
  const formCharge = useRef(false);
  const clavier = useFormulaireClavier(CHAMPS);

  // Rechargé à chaque retour sur l'écran (ex. après « Mes métiers ») sans
  // écraser une saisie en cours : seul le premier chargement remplit le formulaire.
  useFocusEffect(
    useCallback(() => {
      if (!autorise) return;
      let actif = true;
      (async () => {
        try {
          const res = await lireMoi();
          if (!actif) return;
          if (res.status < 400 && res.data?.error === 0) {
            setArtisan(res.data.data);
            if (!formCharge.current) {
              formCharge.current = true;
              setForm(depuisArtisan(res.data.data));
            }
          } else if (!formCharge.current) {
            toastErreur(trad('Chargement impossible', 'Unable to load'), res.data?.message);
          }
        } catch (e) {
          if (actif && !formCharge.current) alerterErreur(e, trad('Chargement impossible', 'Unable to load'));
        }
      })();
      return () => {
        actif = false;
      };
    }, [autorise])
  );

  if (!autorise || !form || !artisan) {
    return (
      <FormScreen title={tr('Mon profil', 'My profile')} leftIcon="back" fallbackHref="/artisan-espace/dashboard" variant="espace" loading>
        {null}
      </FormScreen>
    );
  }

  const maj = (cle: keyof Formulaire) => (v: string) => {
    setForm((p) => (p ? { ...p, [cle]: v } : p));
    if (erreurs[cle]) setErreurs((p) => ({ ...p, [cle]: '' }));
  };

  /** Champ texte du kit relié au formulaire, au clavier et aux erreurs. */
  const champ = (cle: ChampTexte, label: string, options: OptionsChamp = {}) => {
    const { requis, aide, multiligne, filtre, style, apres, ...props } = options;
    return (
      <FormField label={label} required={requis} error={erreurs[cle]} hint={aide} style={style}>
        <FormInput
          {...clavier.champ(cle, multiligne ? { multiligne: true } : {})}
          value={form[cle]}
          onChangeText={(v) => maj(cle)(filtre ? filtre(v) : v)}
          error={!!erreurs[cle]}
          accessibilityLabel={label}
          {...props}
        />
        {apres}
      </FormField>
    );
  };

  const lat = nombre(form.latitude);
  const lng = nombre(form.longitude);
  const positionValide = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const choisirPhoto = async (type: 'profil' | 'couverture', camera = false) => {
    const fichier = camera ? await prendrePhoto(type) : (await choisirImages({ prefixe: type }))[0];
    if (!fichier) return;
    if (type === 'profil') setPhotoProfil(fichier);
    else {
      setPhotoCouverture(fichier);
      setSupprimerCouverture(false);
    }
  };

  const utiliserMaPosition = async () => {
    setLocalisation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        showAlert(
          tr('Localisation refusée', 'Location denied'),
          tr(
            "Autorisez l'accès à votre position dans les réglages, ou saisissez la latitude et la longitude à la main.",
            'Allow access to your location in the settings, or enter the latitude and longitude manually.'
          )
        );
        return;
      }
      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), DELAI_POSITION_MS)),
      ]).then(async (p) => p ?? (Platform.OS !== 'web' ? await Location.getLastKnownPositionAsync() : null));
      if (!position) throw new Error('Position indisponible');
      const { latitude, longitude } = position.coords;
      setForm((p) => (p ? { ...p, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) } : p));
      setErreurs((p) => ({ ...p, latitude: '', longitude: '' }));

      // Complète la ville / commune / quartier encore vides (pas disponible sur le web).
      if (Platform.OS !== 'web') {
        try {
          const [adresse] = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (adresse) {
            setForm((p) =>
              p
                ? {
                    ...p,
                    ville: p.ville || adresse.city || adresse.region || '',
                    commune: p.commune || adresse.subregion || adresse.district || '',
                    quartier: p.quartier || adresse.district || adresse.street || '',
                    pays: p.pays || adresse.country || 'Guinée',
                  }
                : p
            );
          }
        } catch {
          // Le géocodage inverse est facultatif.
        }
      }
      toastSucces(tr('Position enregistrée', 'Location saved'), tr('Pensez à enregistrer votre profil.', 'Remember to save your profile.'));
    } catch {
      showAlert(
        tr('Position introuvable', 'Location not found'),
        tr(
          'Activez la localisation (GPS) de votre téléphone puis réessayez, ou saisissez les coordonnées à la main.',
          "Turn on your phone's location (GPS) and try again, or enter the coordinates manually."
        )
      );
    } finally {
      setLocalisation(false);
    }
  };

  const valider = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.prenom.trim()) e.prenom = tr('Le prénom est obligatoire.', 'First name is required.');
    if (!form.nom.trim()) e.nom = tr('Le nom est obligatoire.', 'Last name is required.');
    if (form.bio.length > 3000) e.bio = tr('3000 caractères maximum.', '3000 characters maximum.');
    const annees = nombre(form.annees_experience);
    if (form.annees_experience.trim() && (annees === null || annees < 0 || annees > 70 || !Number.isInteger(annees)))
      e.annees_experience = tr('Un nombre entier entre 0 et 70.', 'A whole number between 0 and 70.');
    if (form.email_pro.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email_pro.trim()))
      e.email_pro = tr('Adresse e-mail invalide.', 'Invalid email address.');
    if (form.latitude.trim() && (lat === null || Math.abs(lat) > 90)) e.latitude = tr('Entre -90 et 90.', 'Between -90 and 90.');
    if (form.longitude.trim() && (lng === null || Math.abs(lng) > 180)) e.longitude = tr('Entre -180 et 180.', 'Between -180 and 180.');
    if (!!form.latitude.trim() !== !!form.longitude.trim()) {
      e[form.latitude.trim() ? 'longitude' : 'latitude'] = tr(
        'Renseignez la latitude ET la longitude.',
        'Enter both the latitude AND the longitude.'
      );
    }
    return e;
  };

  const enregistrer = async () => {
    const e = valider();
    setErreurs(e);
    if (Object.keys(e).length) {
      toastErreur(tr('Corrigez les champs signalés', 'Please fix the highlighted fields'), Object.values(e)[0]);
      return;
    }

    let siteWeb = form.site_web.trim();
    if (siteWeb && !/^https?:\/\//i.test(siteWeb)) siteWeb = `https://${siteWeb}`;

    const donnees: Record<string, string | number | boolean | null> = {
      prenom: form.prenom.trim(),
      nom: form.nom.trim(),
      nom_entreprise: form.nom_entreprise.trim() || null,
      bio: form.bio.trim() || null,
      annees_experience: nombre(form.annees_experience) ?? null,
      tarif_indicatif: form.tarif_indicatif.trim() || null,
      disponibilite: form.disponibilite,
      telephone: form.telephone.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      email_pro: form.email_pro.trim() || null,
      site_web: siteWeb || null,
      facebook: form.facebook.trim() || null,
      pays: form.pays.trim() || null,
      ville: form.ville.trim() || null,
      commune: form.commune.trim() || null,
      quartier: form.quartier.trim() || null,
      adresse: form.adresse.trim() || null,
      zone_intervention: form.zone_intervention.trim() || null,
      latitude: lat,
      longitude: lng,
    };
    if (supprimerCouverture) donnees.supprimer_photo_couverture = true;

    setEnregistrement(true);
    try {
      let charge: Record<string, any> | FormData = donnees;
      if (photoProfil || photoCouverture) {
        const fd = new FormData();
        ajouterChamps(fd, donnees);
        if (photoProfil) await ajouterFichier(fd, 'photo_profil', photoProfil);
        if (photoCouverture) await ajouterFichier(fd, 'photo_couverture', photoCouverture);
        charge = fd;
      }
      const res = await majProfil(charge);
      if (res.status < 400 && res.data?.error === 0) {
        const a = res.data.data;
        if (a) {
          setArtisan(a);
          setForm(depuisArtisan(a));
        }
        setPhotoProfil(null);
        setPhotoCouverture(null);
        setSupprimerCouverture(false);
        setErreurs({});
        toastSucces(tr('Profil enregistré', 'Profile saved'), res.data.message || tr('Vos informations sont à jour.', 'Your details are up to date.'));
        return;
      }
      const champs = erreursDeChamps(res.data?.errors);
      if (Object.keys(champs).length) {
        setErreurs(champs);
        toastErreur(tr('Corrigez les champs signalés', 'Please fix the highlighted fields'), Object.values(champs)[0]);
      } else {
        showAlert(
          tr('Enregistrement impossible', 'Unable to save'),
          res.data?.message || tr('Vos modifications n’ont pas pu être enregistrées.', 'Your changes could not be saved.')
        );
      }
    } catch (err) {
      alerterErreur(err, tr('Enregistrement impossible', 'Unable to save'));
    } finally {
      setEnregistrement(false);
    }
  };

  const urlProfil = photoProfil?.uri ?? urlStockage(artisan.photo_profil);
  const urlCouverture = supprimerCouverture ? null : photoCouverture?.uri ?? urlStockage(artisan.photo_couverture);
  const metiers = [...(artisan.metiers ?? [])].sort((a, b) => Number(!!b.principal) - Number(!!a.principal));
  const principal = metiers.find((m) => m.principal)?.id_metier ?? metiers[0]?.id_metier ?? null;
  const ouvrirMetiers = () => router.push('/artisan-espace/metiers');

  return (
    <FormScreen
      title={tr('Mon profil', 'My profile')}
      subtitle={artisan.nom_affiche}
      leftIcon="back"
      fallbackHref="/artisan-espace/dashboard"
      variant="espace"
      scrollViewProps={clavier.propsScrollView}
      footer={
        <FormButton
          title={tr('Enregistrer mon profil', 'Save my profile')}
          icon="checkmark"
          onPress={enregistrer}
          loading={enregistrement}
          testID="bouton-enregistrer-profil"
        />
      }
    >
      {bienvenue === '1' && (
        <FormAlert
          type="success"
          title={tr('Bienvenue dans votre espace artisan !', 'Welcome to your artisan area!')}
          message={tr(
            'Votre compte est créé. Ajoutez une photo, présentez votre activité et indiquez votre position : un profil complet inspire confiance et attire plus de clients.',
            'Your account has been created. Add a photo, describe your business and set your location: a complete profile inspires trust and attracts more customers.'
          )}
        />
      )}

      {/* Photos : couverture et profil (image par défaut : artisan-defaut.png) */}
      <FormSection
        title={tr('Photos', 'Photos')}
        description={tr(
          'Une photo nette de vous ou de votre atelier rassure les clients.',
          'A clear photo of you or your workshop reassures customers.'
        )}
      >
        <Pressable
          onPress={() => choisirPhoto('couverture')}
          style={s.couverture}
          accessibilityRole="button"
          accessibilityLabel={tr('Changer la photo de couverture', 'Change the cover photo')}
          testID="photo-couverture"
        >
          <Image source={urlCouverture ? { uri: urlCouverture } : IMAGE_ARTISAN_DEFAUT} style={StyleSheet.absoluteFill} contentFit="cover" />
          {!urlCouverture && (
            <View style={s.couvertureVide}>
              <Ionicons name="image-outline" size={26} color="#fff" />
              <Text style={s.couvertureTexte}>{tr('Ajouter une photo de couverture', 'Add a cover photo')}</Text>
            </View>
          )}
          <View style={s.couvertureBouton}>
            <Ionicons name="camera" size={15} color="#fff" />
            <Text style={s.couvertureBoutonTexte}>{tr('Couverture', 'Cover')}</Text>
          </View>
        </Pressable>
        <View style={s.avatarLigne}>
          <Pressable
            onPress={() => choisirPhoto('profil')}
            style={s.avatar}
            accessibilityRole="button"
            accessibilityLabel={tr('Changer la photo de profil', 'Change the profile photo')}
            testID="photo-profil"
          >
            <Image source={urlProfil ? { uri: urlProfil } : IMAGE_ARTISAN_DEFAUT} style={s.avatarImage} contentFit="cover" />
            <View style={s.avatarCamera}>
              <Ionicons name="camera" size={14} color="#fff" />
            </View>
          </Pressable>
          <View style={s.avatarActions}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <FormButton
                title={tr('Galerie', 'Gallery')}
                icon="images-outline"
                size="small"
                variant="secondary"
                onPress={() => choisirPhoto('profil')}
              />
              {Platform.OS !== 'web' && (
                <FormButton
                  title={tr('Photo', 'Camera')}
                  icon="camera-outline"
                  size="small"
                  variant="secondary"
                  onPress={() => choisirPhoto('profil', true)}
                />
              )}
            </View>
            {!!urlCouverture && !!(artisan.photo_couverture || photoCouverture) && (
              <FormLink
                label={tr('Retirer la couverture', 'Remove the cover')}
                icon="trash-outline"
                color={FORM_COLORS.danger}
                onPress={() => {
                  if (photoCouverture) setPhotoCouverture(null);
                  else setSupprimerCouverture(true);
                }}
              />
            )}
            {supprimerCouverture && (
              <FormLink
                label={tr('Annuler le retrait', 'Undo removal')}
                icon="arrow-undo-outline"
                onPress={() => setSupprimerCouverture(false)}
              />
            )}
          </View>
        </View>
        {(photoProfil || photoCouverture || supprimerCouverture) && (
          <Text style={s.photosAide}>
            {tr(
              "Modifications prêtes : elles seront envoyées à l'enregistrement.",
              'Changes ready: they will be uploaded when you save.'
            )}
          </Text>
        )}
      </FormSection>

      <FormSection title={tr('Identité', 'Identity')}>
        <FormRow>
          {champ('prenom', tr('Prénom', 'First name'), { requis: true, autoCapitalize: 'words', style: { flex: 1 } })}
          {champ('nom', tr('Nom', 'Last name'), { requis: true, autoCapitalize: 'words', style: { flex: 1 } })}
        </FormRow>
        {champ('nom_entreprise', tr("Nom de l'entreprise", 'Company name'), {
          leftIcon: 'briefcase-outline',
          placeholder: tr('Facultatif', 'Optional'),
          autoCapitalize: 'words',
          aide: tr("Changer ce nom modifie l'adresse de votre profil public.", 'Changing this name changes the address of your public profile.'),
        })}
      </FormSection>

      <FormSection
        title={tr('Mes métiers', 'My trades')}
        description={tr(
          'Votre métier principal apparaît en premier dans les recherches.',
          'Your main trade appears first in search results.'
        )}
        right={<FormPillButton label={tr('Modifier', 'Edit')} icon="create-outline" onPress={ouvrirMetiers} />}
      >
        {metiers.length ? (
          <FormChips<number>
            options={metiers.map((m) => ({ label: champLangue(m, 'nom'), value: m.id_metier, icon: iconeMetier(m) }))}
            values={metiers.map((m) => m.id_metier)}
            onToggle={ouvrirMetiers}
            badgeFor={principal}
          />
        ) : (
          <FormAlert
            type="warning"
            message={tr(
              'Aucun métier choisi : les clients ne peuvent pas vous trouver.',
              'No trade selected: customers cannot find you.'
            )}
            action={<FormButton title={tr('Choisir mes métiers', 'Choose my trades')} size="small" onPress={ouvrirMetiers} />}
          />
        )}
      </FormSection>

      <FormSection title={tr('Mon activité', 'My business')}>
        {champ('bio', tr('Présentation', 'About'), {
          multiligne: true,
          placeholder: tr(
            'Décrivez vos services, votre savoir-faire, vos points forts…',
            'Describe your services, your expertise, your strengths…'
          ),
          maxLength: 3000,
          aide: tr(`${form.bio.length} / 3000 caractères`, `${form.bio.length} / 3000 characters`),
          testID: 'champ-bio',
        })}
        <FormRow>
          {champ('annees_experience', tr('Expérience', 'Experience'), {
            placeholder: tr('ex : 10', 'e.g. 10'),
            keyboardType: 'number-pad',
            suffix: tr('ans', 'yrs'),
            filtre: (v) => v.replace(/\D/g, '').slice(0, 2),
            style: { flex: 1 },
            testID: 'champ-experience',
          })}
          <View style={{ flex: 1.6 }} />
        </FormRow>
        {champ('tarif_indicatif', tr('Tarif indicatif', 'Indicative rate'), {
          leftIcon: 'cash-outline',
          placeholder: tr('ex : Devis gratuit, à partir de 100 000 GNF', 'e.g. Free quote, from 100,000 GNF'),
        })}
        <FormField label={tr('Disponibilité', 'Availability')} error={erreurs.disponibilite}>
          <FormSegmented<Disponibilite>
            value={form.disponibilite}
            onChange={(v) => setForm((p) => (p ? { ...p, disponibilite: v } : p))}
            options={(Object.keys(LIBELLES_DISPONIBILITE) as Disponibilite[]).map((d) => ({
              value: d,
              label: LIBELLES_DISPONIBILITE[d].libelle,
              icon: LIBELLES_DISPONIBILITE[d].icone,
            }))}
          />
        </FormField>
      </FormSection>

      <FormSection title={tr('Contact', 'Contact')}>
        {champ('telephone', tr('Téléphone', 'Phone'), {
          leftIcon: 'call-outline',
          placeholder: tr('ex : +224 620 00 00 00', 'e.g. +224 620 00 00 00'),
          keyboardType: 'phone-pad',
          testID: 'champ-telephone-profil',
        })}
        {champ('whatsapp', 'WhatsApp', {
          leftIcon: 'logo-whatsapp',
          placeholder: tr('ex : +224620000000', 'e.g. +224620000000'),
          keyboardType: 'phone-pad',
          apres:
            !form.whatsapp.trim() && !!form.telephone.trim() ? (
              <FormLink
                label={tr('Même numéro que le téléphone', 'Same number as the phone')}
                icon="copy-outline"
                onPress={() => maj('whatsapp')(form.telephone)}
              />
            ) : null,
        })}
        {champ('email_pro', tr('E-mail professionnel', 'Business email'), {
          leftIcon: 'mail-outline',
          placeholder: tr('Facultatif', 'Optional'),
          keyboardType: 'email-address',
          autoCapitalize: 'none',
          autoCorrect: false,
        })}
        {champ('site_web', tr('Site web', 'Website'), {
          leftIcon: 'globe-outline',
          placeholder: tr('Facultatif — ex : www.monsite.com', 'Optional — e.g. www.mysite.com'),
          keyboardType: 'url',
          autoCapitalize: 'none',
          autoCorrect: false,
        })}
        {champ('facebook', tr('Page Facebook', 'Facebook page'), {
          leftIcon: 'logo-facebook',
          placeholder: tr('Facultatif — lien ou nom de la page', 'Optional — page link or name'),
          autoCapitalize: 'none',
        })}
      </FormSection>

      <FormSection title={tr('Adresse', 'Address')}>
        <FormRow>
          {champ('pays', tr('Pays', 'Country'), { autoCapitalize: 'words', style: { flex: 1 } })}
          {champ('ville', tr('Ville', 'City'), { autoCapitalize: 'words', style: { flex: 1 }, testID: 'champ-ville-profil' })}
        </FormRow>
        <FormRow>
          {champ('commune', tr('Commune', 'District'), { autoCapitalize: 'words', style: { flex: 1 } })}
          {champ('quartier', tr('Quartier', 'Neighbourhood'), { autoCapitalize: 'words', style: { flex: 1 } })}
        </FormRow>
        {form.ville.trim().toLowerCase() === 'conakry' && (
          <View style={{ marginTop: -4, marginBottom: 16 }}>
            <FormChips<string>
              options={COMMUNES_CONAKRY.map((c) => ({ label: c, value: c }))}
              values={form.commune ? [form.commune] : []}
              onToggle={(c) => maj('commune')(form.commune === c ? '' : c)}
            />
          </View>
        )}
        {champ('adresse', tr('Adresse / repère', 'Address / landmark'), {
          leftIcon: 'navigate-outline',
          placeholder: tr('ex : Derrière la mosquée, 2e rue à gauche', 'e.g. Behind the mosque, 2nd street on the left'),
        })}
        {champ('zone_intervention', tr("Zone d'intervention", 'Service area'), {
          leftIcon: 'map-outline',
          placeholder: tr('ex : Ratoma, Dixinn, Matam', 'e.g. Ratoma, Dixinn, Matam'),
          aide: tr('Les quartiers ou communes où vous vous déplacez.', 'The neighbourhoods or districts you travel to.'),
        })}
      </FormSection>

      <FormSection
        title={tr('Position sur la carte', 'Location on the map')}
        description={tr(
          'Placez votre atelier sur la carte pour apparaître dans les recherches « autour de moi ».',
          'Place your workshop on the map to appear in “near me” searches.'
        )}
        divider={false}
      >
        <FormButton
          title={tr('Utiliser ma position actuelle', 'Use my current location')}
          icon="locate-outline"
          variant="secondary"
          size="small"
          onPress={utiliserMaPosition}
          loading={localisation}
          style={{ marginBottom: 16 }}
          testID="bouton-position"
        />
        <FormRow>
          {champ('latitude', 'Latitude', {
            placeholder: tr('ex : 9.6412', 'e.g. 9.6412'),
            keyboardType: 'numbers-and-punctuation',
            filtre: (v) => v.replace(/[^0-9.,-]/g, ''),
            style: { flex: 1 },
            testID: 'champ-latitude',
          })}
          {champ('longitude', 'Longitude', {
            placeholder: tr('ex : -13.5784', 'e.g. -13.5784'),
            keyboardType: 'numbers-and-punctuation',
            filtre: (v) => v.replace(/[^0-9.,-]/g, ''),
            style: { flex: 1 },
            testID: 'champ-longitude',
          })}
        </FormRow>
        {positionValide ? (
          <>
            <CarteApercu latitude={lat!} longitude={lng!} />
            <View style={s.carteActions}>
              <FormLink
                label={tr('Ouvrir dans Google Maps', 'Open in Google Maps')}
                icon="open-outline"
                color={FORM_COLORS.info}
                onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`)}
              />
              <FormLink
                label={tr('Effacer', 'Clear')}
                icon="close-circle-outline"
                color={FORM_COLORS.danger}
                onPress={() => setForm((p) => (p ? { ...p, latitude: '', longitude: '' } : p))}
              />
            </View>
          </>
        ) : (
          <View style={s.carteVide}>
            <Ionicons name="map-outline" size={28} color={FORM_COLORS.muted} />
            <Text style={s.carteVideTexte}>{tr('Aucune position enregistrée', 'No location saved')}</Text>
          </View>
        )}
      </FormSection>
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  couverture: {
    height: 150,
    borderRadius: FORM_RADIUS.card,
    overflow: 'hidden',
    backgroundColor: FORM_COLORS.chip,
  },
  couvertureVide: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,20,22,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  couvertureTexte: { color: '#fff', fontWeight: '600', fontSize: 13.5 },
  couvertureBouton: {
    position: 'absolute',
    right: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(6,84,131,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: FORM_RADIUS.pill,
  },
  couvertureBoutonTexte: { color: '#fff', fontWeight: '600', fontSize: 12 },
  avatarLigne: { flexDirection: 'row', gap: 14, paddingHorizontal: 12, marginTop: -40 },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: FORM_COLORS.chip,
    borderWidth: 4,
    borderColor: '#fff',
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 46 },
  avatarCamera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: FORM_COLORS.accent,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarActions: { flex: 1, paddingTop: 46, gap: 4 },
  photosAide: { color: FORM_COLORS.info, fontSize: 12.5, marginTop: 10, fontWeight: '500' },
  carteActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  carteVide: {
    height: 110,
    borderRadius: FORM_RADIUS.card,
    backgroundColor: FORM_COLORS.screen,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: FORM_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  carteVideTexte: { color: FORM_COLORS.muted, fontWeight: '500' },
});
