import { trad } from '@/i18n';
import { showAlert } from '@/utils/alert';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Fichier local choisi par l'utilisateur, prêt à être envoyé en multipart.
 * `file` n'existe que sur le web (objet File du navigateur).
 */
export type FichierLocal = {
  uri: string;
  name: string;
  type: string;
  taille?: number | null;
  file?: File;
};

export const TAILLE_MAX_OCTETS = 5 * 1024 * 1024;
const TYPES_IMAGES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function typeDepuisNom(nom: string, defaut: string): string {
  const ext = nom.split('?')[0].split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'pdf':
      return 'application/pdf';
    case 'heic':
      return 'image/heic';
    default:
      return defaut;
  }
}

function extensionDepuisType(type: string): string {
  if (type.includes('png')) return 'png';
  if (type.includes('webp')) return 'webp';
  if (type.includes('pdf')) return 'pdf';
  return 'jpg';
}

function depuisImage(asset: ImagePicker.ImagePickerAsset, prefixe: string, index: number): FichierLocal {
  // Sur mobile, le fichier compressé (quality < 1) est souvent un JPEG même si
  // la photo d'origine était en HEIC : l'extension de l'URI fait foi.
  const typeUri = asset.uri.startsWith('file:') ? typeDepuisNom(asset.uri, '') : '';
  const type =
    typeUri || asset.mimeType || asset.file?.type || typeDepuisNom(asset.fileName || '', 'image/jpeg');
  const base = (asset.fileName || asset.file?.name || `${prefixe}_${Date.now()}_${index}`).replace(/\.[^.]+$/, '');
  const name = `${base}.${extensionDepuisType(type)}`;
  return { uri: asset.uri, name, type, taille: asset.fileSize ?? asset.file?.size ?? null, file: asset.file };
}

/** Garde uniquement les formats et tailles acceptés par le serveur. */
function filtrerImages(fichiers: FichierLocal[]): FichierLocal[] {
  const refuses: string[] = [];
  const valides = fichiers.filter((f) => {
    if (f.taille && f.taille > TAILLE_MAX_OCTETS) {
      refuses.push(`${f.name} : ${trad('plus de 5 Mo', 'larger than 5 MB')}`);
      return false;
    }
    if (f.type && !TYPES_IMAGES.includes(f.type.toLowerCase()) && !/hei[cf]/i.test(f.type)) {
      refuses.push(`${f.name} : ${trad('format non accepté', 'format not accepted')}`);
      return false;
    }
    return true;
  });
  if (refuses.length) {
    showAlert(
      trad('Certaines photos ont été ignorées', 'Some photos were skipped'),
      `${trad('Formats acceptés : JPG, PNG, WEBP (5 Mo maximum).', 'Accepted formats: JPG, PNG, WEBP (5 MB maximum).')}\n\n${refuses
        .slice(0, 5)
        .join('\n')}`
    );
  }
  return valides;
}

async function autoriserGalerie(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    showAlert(
      trad('Autorisation refusée', 'Permission denied'),
      trad(
        "Autorisez l'accès à vos photos dans les réglages du téléphone pour ajouter des images.",
        'Allow access to your photos in your phone settings to add images.'
      )
    );
    return false;
  }
  return true;
}

/** Ouvre la galerie du téléphone. `limite` > 1 active la sélection multiple. */
export async function choisirImages(options: { limite?: number; prefixe?: string; recadrer?: boolean } = {}) {
  const limite = Math.max(1, options.limite ?? 1);
  if (!(await autoriserGalerie())) return [] as FichierLocal[];
  const resultat = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsMultipleSelection: limite > 1,
    selectionLimit: limite > 1 ? limite : undefined,
    allowsEditing: limite === 1 && options.recadrer === true,
  });
  if (resultat.canceled || !resultat.assets?.length) return [] as FichierLocal[];
  const fichiers = resultat.assets
    .slice(0, limite)
    .map((a, i) => depuisImage(a, options.prefixe ?? 'photo', i));
  return filtrerImages(fichiers);
}

/** Prend une photo avec l'appareil (repli sur la galerie si indisponible, ex. web). */
export async function prendrePhoto(prefixe = 'photo'): Promise<FichierLocal | null> {
  if (Platform.OS === 'web') {
    const [f] = await choisirImages({ prefixe });
    return f ?? null;
  }
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    showAlert(
      trad('Autorisation refusée', 'Permission denied'),
      trad(
        "Autorisez l'accès à l'appareil photo dans les réglages du téléphone.",
        'Allow access to the camera in your phone settings.'
      )
    );
    return null;
  }
  const resultat = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
  if (resultat.canceled || !resultat.assets?.length) return null;
  const [f] = filtrerImages([depuisImage(resultat.assets[0], prefixe, 0)]);
  return f ?? null;
}

/** Sélection d'un document PDF ou image (diplômes). */
export async function choisirDocument(): Promise<FichierLocal | null> {
  const resultat = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (resultat.canceled || !resultat.assets?.length) return null;
  const asset = resultat.assets[0];
  const type = asset.mimeType || asset.file?.type || typeDepuisNom(asset.name, 'application/octet-stream');
  const fichier: FichierLocal = { uri: asset.uri, name: asset.name, type, taille: asset.size ?? null, file: asset.file };
  if (fichier.taille && fichier.taille > TAILLE_MAX_OCTETS) {
    showAlert(
      trad('Fichier trop volumineux', 'File too large'),
      trad('Le fichier ne doit pas dépasser 5 Mo.', 'The file must not exceed 5 MB.')
    );
    return null;
  }
  if (!['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'].includes(type.toLowerCase())) {
    showAlert(
      trad('Format non accepté', 'Format not accepted'),
      trad('Formats acceptés : PDF, JPG ou PNG.', 'Accepted formats: PDF, JPG or PNG.')
    );
    return null;
  }
  return fichier;
}

/**
 * Ajoute un fichier au FormData. Sur Android / iOS, React Native attend un
 * objet { uri, name, type } ; sur le web il faut un vrai File / Blob.
 */
export async function ajouterFichier(fd: FormData, cle: string, fichier: FichierLocal) {
  if (Platform.OS === 'web') {
    if (fichier.file) {
      fd.append(cle, fichier.file, fichier.name);
      return;
    }
    const blob = await (await fetch(fichier.uri)).blob();
    fd.append(cle, blob, fichier.name);
    return;
  }
  fd.append(cle, { uri: fichier.uri, name: fichier.name, type: fichier.type } as any);
}

/**
 * Ajoute des champs texte au FormData. `null` / `undefined` sont envoyés
 * comme chaîne vide (convertie en null par Laravel) ; les booléens en 1 / 0.
 */
export function ajouterChamps(fd: FormData, champs: Record<string, string | number | boolean | null | undefined>) {
  Object.entries(champs).forEach(([cle, valeur]) => {
    if (valeur === undefined) return;
    if (typeof valeur === 'boolean') fd.append(cle, valeur ? '1' : '0');
    else fd.append(cle, valeur === null ? '' : String(valeur));
  });
}
