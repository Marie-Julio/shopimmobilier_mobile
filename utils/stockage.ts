const BASE_STOCKAGE = (process.env.EXPO_PUBLIC_STORAGE_URL || 'http://localhost:8000').replace(/\/+$/, '');

/** URL complète d'un fichier du disque public Laravel (chemin relatif renvoyé par l'API). */
export function urlStockage(chemin?: string | null): string | null {
  if (!chemin) return null;
  if (/^https?:\/\//.test(chemin)) return chemin;
  return `${BASE_STOCKAGE}/storage/${chemin.replace(/^\/+/, '')}`;
}
