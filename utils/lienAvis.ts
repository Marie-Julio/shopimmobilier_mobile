// Le formulaire d'avis est servi par le site web : le lien s'ouvre partout, application installée ou non.
const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL || 'https://shopimmobilier.com';

export const lienAvisAgent = (idAgent: number | string) => `${SITE_URL}/agent/${idAgent}/avis`;

/** Fiche publique de l'artisan, ouverte directement sur le formulaire d'avis. */
export const lienAvisArtisan = (slug: string) => `${SITE_URL}/artisans/${encodeURIComponent(slug)}#laisser-avis`;
