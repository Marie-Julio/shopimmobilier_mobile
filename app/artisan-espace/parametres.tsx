import { alerterErreur, confirmer } from '@/components/artisan-espace/erreurs';
import { route } from '@/components/artisan-espace/format';
import { LigneInfo, LigneMenu } from '@/components/artisan-espace/formulaire';
import { FORM_COLORS, FormButton, FormRow, FormScreen, FormSection } from '@/components/form';
import LangueSelecteur from '@/components/LangueSelecteur';
import useAuth from '@/hooks/useAuth';
import useArtisanGuard, { oublierVerificationArtisan } from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { lireMoi } from '@/services/artisanEspace';
import type { ArtisanPrive } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const STATUTS = {
  actif: { fr: 'Profil actif', en: 'Active profile', couleur: FORM_COLORS.success, fond: FORM_COLORS.successBg, icone: 'checkmark-circle' as const },
  en_attente: {
    fr: 'En attente de validation',
    en: 'Awaiting approval',
    couleur: FORM_COLORS.warning,
    fond: FORM_COLORS.warningBg,
    icone: 'hourglass-outline' as const,
  },
  suspendu: { fr: 'Suspendu', en: 'Suspended', couleur: FORM_COLORS.danger, fond: FORM_COLORS.dangerBg, icone: 'ban-outline' as const },
};

/** « 12 mars 2026 » / « 12 Mar 2026 » depuis une date ISO ou AAAA-MM-JJ (sans décalage de fuseau). */
function formaterDateLocale(valeur: string | null | undefined, locale: string): string {
  if (!valeur) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valeur);
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valeur);
  if (Number.isNaN(date.getTime())) return valeur;
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Parametres() {
  const router = useRouter();
  const { tr, langue, locale } = useLangue();
  const { autorise } = useArtisanGuard();
  const { deconnecter } = useAuth();
  const [moi, setMoi] = useState<ArtisanPrive | null>(null);
  const [deconnexion, setDeconnexion] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!autorise) return;
      (async () => {
        try {
          const res = await lireMoi();
          if (res.status < 400 && res.data?.error === 0) setMoi(res.data.data);
        } catch (e) {
          alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
        }
      })();
    }, [autorise, tr])
  );

  const seDeconnecter = async () => {
    const ok = await confirmer(
      tr('Se déconnecter', 'Sign out'),
      tr('Voulez-vous vraiment vous déconnecter de votre espace artisan ?', 'Do you really want to sign out of your artisan area?'),
      tr('Me déconnecter', 'Sign me out')
    );
    if (!ok) return;
    setDeconnexion(true);
    oublierVerificationArtisan();
    await deconnecter();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/artisan-espace');
  };

  const statut = moi ? STATUTS[moi.statut] ?? null : null;

  return (
    <FormScreen
      title={tr('Paramètres', 'Settings')}
      subtitle={tr('Compte et sécurité', 'Account and security')}
      variant="espace"
      leftIcon="back"
      fallbackHref="/artisan-espace/dashboard"
      loading={!autorise || !moi}
      footer={
        <FormButton
          title={tr('Se déconnecter', 'Sign out')}
          icon="log-out-outline"
          variant="danger"
          onPress={seDeconnecter}
          loading={deconnexion}
          testID="bouton-deconnexion-parametres"
        />
      }
    >
      {moi && (
        <>
          <FormSection
            title={tr('Mon compte', 'My account')}
            right={
              statut ? (
                <View style={[s.statut, { backgroundColor: statut.fond }]}>
                  <Ionicons name={statut.icone} size={12} color={statut.couleur} />
                  <Text style={[s.statutTexte, { color: statut.couleur }]}>{statut[langue]}</Text>
                </View>
              ) : null
            }
          >
            <LigneInfo
              icone="person-outline"
              libelle={tr('Nom', 'Name')}
              valeur={[moi.utilisateur?.prenom, moi.utilisateur?.nom].filter(Boolean).join(' ')}
            />
            <LigneInfo icone="mail-outline" libelle={tr('E-mail', 'Email')} valeur={moi.utilisateur?.email} />
            <LigneInfo icone="call-outline" libelle={tr('Téléphone', 'Phone')} valeur={moi.utilisateur?.telephone} />
            <LigneInfo
              icone="calendar-outline"
              libelle={tr('Membre depuis', 'Member since')}
              valeur={formaterDateLocale(moi.membre_depuis, locale)}
            />
            <LigneInfo icone="link-outline" libelle={tr('Adresse du profil', 'Profile address')} valeur={moi.slug} dernier />
            <View style={{ marginTop: 12 }}>
              <FormRow gap={8}>
                <FormButton
                  title={tr('Modifier mon profil', 'Edit my profile')}
                  icon="create-outline"
                  size="small"
                  variant="secondary"
                  onPress={() => router.push('/artisan-espace/profil')}
                  style={{ flex: 1 }}
                />
                <FormButton
                  title={tr('Profil public', 'Public profile')}
                  icon="open-outline"
                  size="small"
                  variant="secondary"
                  onPress={() => router.push(`/artisans/${moi.slug}` as Href)}
                  style={{ flex: 1 }}
                />
              </FormRow>
            </View>
            <Text style={s.aide}>
              {tr(
                "Pour changer l'adresse e-mail de connexion, contactez Shop Immobilier.",
                'To change your sign-in email address, contact Shop Immobilier.'
              )}
            </Text>
          </FormSection>

          <FormSection title={tr('Sécurité', 'Security')}>
            <LigneMenu
              icone="lock-closed-outline"
              titre={tr('Changer mon mot de passe', 'Change my password')}
              description={tr('Mot de passe actuel puis nouveau mot de passe', 'Current password, then new password')}
              onPress={() => router.push(route('/artisan-espace/changer-mot-de-passe'))}
              testID="lien-changer-mdp"
            />
          </FormSection>

          <FormSection title={tr('Préférences', 'Preferences')}>
            <View style={s.langue} testID="ligne-langue">
              <View style={s.langueIcone}>
                <Ionicons name="language-outline" size={19} color={FORM_COLORS.text} />
              </View>
              <Text style={s.langueTexte}>Langue / Language</Text>
              <LangueSelecteur variante="sombre" />
            </View>
          </FormSection>

          <FormSection title={tr('Clients et abonnement', 'Clients and subscription')}>
            <LigneMenu
              icone="mail-unread-outline"
              titre={tr('Demandes de devis', 'Quote requests')}
              description={tr('Les demandes envoyées par les clients', 'Requests sent by clients')}
              onPress={() => router.push(route('/artisan-espace/demandes'))}
            />
            <LigneMenu
              icone="card-outline"
              titre={tr('Mon abonnement', 'My subscription')}
              description={tr(
                'Coordonnées complètes des clients et réponses aux demandes',
                'Full client contact details and replies to requests'
              )}
              onPress={() => router.push(route('/artisan-espace/abonnement'))}
            />
          </FormSection>

          <FormSection title={tr('Aide', 'Help')} divider={false}>
            <LigneMenu
              icone="chatbubbles-outline"
              titre={tr('Contacter Shop Immobilier', 'Contact Shop Immobilier')}
              onPress={() => router.push('/(tabs)/contact')}
            />
            <View style={s.info}>
              <Ionicons name="gift-outline" size={18} color={FORM_COLORS.success} />
              <Text style={s.infoTexte}>
                {tr(
                  "Votre profil artisan est gratuit et sans commission. L'abonnement sert uniquement à voir les coordonnées des clients et à répondre à leurs demandes.",
                  'Your artisan profile is free and commission-free. The subscription is only used to see client contact details and reply to their requests.'
                )}
              </Text>
            </View>
          </FormSection>
        </>
      )}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  statut: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statutTexte: { fontSize: 11.5, fontWeight: '700' },
  aide: { color: FORM_COLORS.muted, fontSize: 12, marginTop: 10 },
  langue: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 6 },
  langueIcone: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: FORM_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langueTexte: { flex: 1, fontSize: 14.5, fontWeight: '600', color: FORM_COLORS.text },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: FORM_COLORS.successBg,
    marginTop: 8,
  },
  infoTexte: { flex: 1, color: FORM_COLORS.text, fontSize: 13, lineHeight: 18 },
});
