import type { Metier } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';

type NomIcone = keyof typeof Ionicons.glyphMap;

/** Correspondance icônes Bootstrap (`metiers.icone`) → Ionicons. */
const CORRESPONDANCES: Record<string, NomIcone> = {
  'bi-droplet': 'water-outline',
  'bi-lightning-charge': 'flash-outline',
  'bi-lightning': 'flash-outline',
  'bi-bricks': 'business-outline',
  'bi-hammer': 'hammer-outline',
  'bi-brush': 'brush-outline',
  'bi-paint-bucket': 'color-fill-outline',
  'bi-grid-3x3': 'grid-outline',
  'bi-grid': 'grid-outline',
  'bi-fire': 'flame-outline',
  'bi-snow': 'snow-outline',
  'bi-house': 'home-outline',
  'bi-umbrella': 'umbrella-outline',
  'bi-layers': 'layers-outline',
  'bi-window': 'browsers-outline',
  'bi-key': 'key-outline',
  'bi-sun': 'sunny-outline',
  'bi-cloud-rain': 'rainy-outline',
  'bi-stars': 'sparkles-outline',
  'bi-tree': 'leaf-outline',
  'bi-water': 'water-outline',
  'bi-tools': 'construct-outline',
  'bi-wrench': 'build-outline',
  'bi-gear': 'settings-outline',
  'bi-truck': 'car-outline',
  'bi-scissors': 'cut-outline',
  'bi-camera': 'camera-outline',
  'bi-car-front': 'car-outline',
};

export function iconeMetier(metier?: Pick<Metier, 'icone'> | null): NomIcone {
  const brute = (metier?.icone || '').trim().split(/\s+/).find((c) => c.startsWith('bi-')) ?? '';
  if (CORRESPONDANCES[brute]) return CORRESPONDANCES[brute];
  const nom = brute.replace(/^bi-/, '');
  const candidat = `${nom}-outline`;
  if (nom && candidat in Ionicons.glyphMap) return candidat as NomIcone;
  if (nom && nom in Ionicons.glyphMap) return nom as NomIcone;
  return 'construct-outline';
}
