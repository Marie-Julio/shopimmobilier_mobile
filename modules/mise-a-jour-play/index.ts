import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type EtatMiseAJour = {
  /** Une version plus récente est publiée sur le Play Store. */
  disponible: boolean;
  /** Une mise à jour lancée précédemment a été interrompue : il faut la reprendre. */
  enCours: boolean;
  immediateAutorisee: boolean;
  versionPlay: number;
};

type ModuleMiseAJourPlay = {
  /** Rejette si l'app n'a pas été installée depuis le Play Store, ou sans réseau. */
  verifier(): Promise<EtatMiseAJour>;
  /** Ouvre l'écran de mise à jour de Google. false s'il n'a pas pu s'ouvrir. */
  lancer(): Promise<boolean>;
  ouvrirFichePlay(): Promise<boolean>;
};

/** null hors Android, ou si l'app a été compilée sans ce module (Expo Go). */
const MiseAJourPlay =
  Platform.OS === 'android' ? requireOptionalNativeModule<ModuleMiseAJourPlay>('MiseAJourPlay') : null;

export default MiseAJourPlay;
