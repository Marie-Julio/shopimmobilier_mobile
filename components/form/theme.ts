/**
 * Jetons de design des formulaires mobiles : en-tête et boutons principaux au bleu du site (#065483),
 * champs clairs aux bords arrondis, bouton pilule fixé en bas.
 */
export const FORM_COLORS = {
  header: '#065483',
  headerText: '#FFFFFF',
  headerBorder: 'rgba(255,255,255,0.35)',
  background: '#FFFFFF',
  screen: '#F4F5F7',
  /** Fond bleu clair des espaces Artisan et DjamaBizz (pages « Ma galerie », « Avis & commentaires »). */
  espace: '#eef3f8',
  label: '#3A3A3C',
  text: '#141416',
  muted: '#8A8F98',
  placeholder: '#A1A6AE',
  border: '#E3E5E9',
  borderFocus: '#065483',
  inputBg: '#FFFFFF',
  inputDisabled: '#F2F3F5',
  divider: '#ECEEF1',
  primary: '#065483',
  primaryText: '#FFFFFF',
  secondaryBorder: '#D5D8DD',
  danger: '#D92D20',
  dangerBg: '#FEF3F2',
  success: '#039855',
  successBg: '#ECFDF3',
  warning: '#B54708',
  warningBg: '#FFFAEB',
  info: '#065483',
  infoBg: '#EEF6FB',
  accent: '#EC9107',
  chip: '#F2F3F5',
} as const;

export const FORM_RADIUS = { input: 10, pill: 999, card: 14 } as const;
export const FORM_SPACING = { screen: 18, field: 16 } as const;
export const FORM_INPUT_HEIGHT = 48;
export const FORM_FOOTER_BUTTON_HEIGHT = 52;
