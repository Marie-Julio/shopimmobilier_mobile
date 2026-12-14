/**
 * Accueil de « Mon compte » (utilisateur connecté) : profil, résumé de
 * l'abonnement / du quota de demandes, accès aux rubriques, déconnexion.
 */
import {
  cibleDuRole,
  COULEURS_COMPTE,
  dateLongue,
  LIBELLES_ROLE,
  pluriel,
} from '@/components/compte/outils';
import { AvatarCompte, Carte, LigneMenu, Pastille } from '@/components/compte/ui';
import { FORM_COLORS, FormAlert, FormButton, FormScreen } from '@/components/form';
import LangueSelecteur from '@/components/LangueSelecteur';
import { nomComplet, useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, getMonAbonnement, getNotificationsNonLues } from '@/services/abonnements';
import type { MonAbonnement } from '@/types/abonnement';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

export default function AccueilCompte() {
  const { utilisateur, role, deconnecter, rafraichir } = useSession();
  const { tr, locale } = useLangue();
  const [nonLues, setNonLues] = useState(0);
  const [abonnement, setAbonnement] = useState<MonAbonnement | null>(null);
  const [actualisation, setActualisation] = useState(false);
  const roleCourant = (role || utilisateur?.role || '').toString().toLowerCase();
  const cible = cibleDuRole(roleCourant);
  const nom = nomComplet(utilisateur) || utilisateur?.email || tr('Mon compte', 'My account');

  const charger = useCallback(async () => {
    const [notif, abo] = await Promise.allSettled([
      getNotificationsNonLues(),
      cible ? getMonAbonnement(cible) : Promise.resolve(null),
    ]);
    if (notif.status === 'fulfilled' && estOk(notif.value)) setNonLues(Number(notif.value.data.non_lues) || 0);
    if (abo.status === 'fulfilled' && abo.value && estOk(abo.value)) setAbonnement(abo.value.data.data);
  }, [cible]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger])
  );

  const actualiser = async () => {
    setActualisation(true);
    await Promise.allSettled([rafraichir(), charger()]);
    setActualisation(false);
  };

  const seDeconnecter = () =>
    showAlert(
      tr('Se déconnecter', 'Sign out'),
      tr('Voulez-vous vraiment vous déconnecter de ShopImmobilier ?', 'Do you really want to sign out of ShopImmobilier?'),
      [
        { text: tr('Annuler', 'Cancel'), style: 'cancel' },
        {
          text: tr('Se déconnecter', 'Sign out'),
          style: 'destructive',
          onPress: async () => {
            await deconnecter();
            Toast.show({ type: 'success', text1: tr('Vous êtes déconnecté', 'You are signed out'), visibilityTime: 1800 });
          },
        },
      ]
    );

  const aller = (chemin: string) => router.push(chemin as Href);
  const quota = abonnement?.quota ?? null;
  const active = abonnement?.souscription_active ?? null;

  let resumeAbonnement: string;
  if (active?.en_cours) {
    resumeAbonnement = tr(
      `Actif jusqu’au ${dateLongue(active.date_fin, locale)}`,
      `Active until ${dateLongue(active.date_fin, locale)}`
    );
  } else if (cible === 'client' && quota) {
    resumeAbonnement = tr(
      `${pluriel(quota.restantes, 'demande gratuite', 'demandes gratuites')} restante${quota.restantes > 1 ? 's' : ''}`,
      `${pluriel(quota.restantes, 'free request')} left`
    );
  } else resumeAbonnement = tr('Aucun abonnement actif', 'No active subscription');

  return (
    <FormScreen
      title={tr('Mon compte', 'My account')}
      headerVariant="hero"
      leftIcon="back"
      fallbackHref={'/' as Href}
      variant="list"
      headerExtra={<LangueSelecteur style={s.langue} />}
      rightIcon="notifications-outline"
      rightBadge={nonLues}
      rightAccessibilityLabel={tr('Notifications', 'Notifications')}
      onRightPress={() => aller('/compte/notifications')}
      refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} tintColor={COULEURS_COMPTE.primaire} colors={[COULEURS_COMPTE.primaire]} />}
    >
      <Carte style={s.profil}>
        <AvatarCompte nom={nom} photo={utilisateur?.photo_profil} taille={66} />
        <View style={{ flex: 1 }}>
          <Text style={s.nom} numberOfLines={1}>{nom}</Text>
          {utilisateur?.email ? <Text style={s.info} numberOfLines={1}>{utilisateur.email}</Text> : null}
          {utilisateur?.telephone ? <Text style={s.info} numberOfLines={1}>{utilisateur.telephone}</Text> : null}
          <View style={{ marginTop: 6 }}>
            <Pastille
              libelle={LIBELLES_ROLE[roleCourant] ?? (roleCourant || tr('Compte', 'Account'))}
              couleur={COULEURS_COMPTE.primaire}
              fond={COULEURS_COMPTE.primairePale}
              icone="person-outline"
            />
          </View>
        </View>
      </Carte>

      {roleCourant === 'artisan' ? (
        <Carte style={s.espace} onPress={() => aller('/artisan-espace')} testID="bouton-espace-artisan">
          <View style={[s.espaceIcone, { backgroundColor: COULEURS_COMPTE.accent }]}>
            <Ionicons name="construct" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.espaceTitre}>{tr('Mon espace artisan', 'My tradesperson space')}</Text>
            <Text style={s.espaceTexte}>
              {tr('Profil, réalisations, demandes reçues et avis clients', 'Profile, projects, received requests and client reviews')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={FORM_COLORS.muted} />
        </Carte>
      ) : null}
      {roleCourant === 'djamabizz' ? (
        <Carte style={s.espace} onPress={() => aller('/djamabizz/dashboard')} testID="bouton-espace-djamabizz">
          <View style={[s.espaceIcone, { backgroundColor: COULEURS_COMPTE.primaire }]}>
            <Ionicons name="briefcase" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.espaceTitre}>{tr('Mon espace DjamaBizz', 'My DjamaBizz space')}</Text>
            <Text style={s.espaceTexte}>
              {tr('Tableau de bord, annonces, visites et portefeuille', 'Dashboard, listings, visits and wallet')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={FORM_COLORS.muted} />
        </Carte>
      ) : null}
      {roleCourant === 'administrateur' ? (
        <FormAlert
          type="info"
          title={tr('Compte administrateur', 'Administrator account')}
          message={tr(
            'La gestion de la plateforme se fait depuis le tableau de bord web. Les abonnements et demandes de devis ne concernent pas ce compte.',
            'The platform is managed from the web dashboard. Subscriptions and quote requests do not apply to this account.'
          )}
        />
      ) : null}

      <Carte>
        {cible ? (
          <LigneMenu
            icone="diamond-outline"
            couleur={COULEURS_COMPTE.accent}
            titre={tr('Mon abonnement', 'My subscription')}
            sousTitre={resumeAbonnement}
            onPress={() => aller('/compte/abonnement')}
            testID="menu-abonnement"
          />
        ) : null}
        {roleCourant !== 'administrateur' ? (
          <LigneMenu
            icone="document-text-outline"
            titre={tr('Mes demandes de devis', 'My quote requests')}
            sousTitre={tr('Suivez les réponses des artisans', 'Follow the replies from tradespeople')}
            onPress={() => aller('/compte/demandes')}
            testID="menu-demandes"
          />
        ) : null}
        <LigneMenu
          icone="heart-outline"
          couleur={COULEURS_COMPTE.favori}
          titre={tr('Mes favoris', 'My favourites')}
          sousTitre={tr('Propriétés, artisans et agents enregistrés', 'Saved properties, tradespeople and agents')}
          onPress={() => aller('/compte/favoris')}
          testID="menu-favoris"
        />
        <LigneMenu
          icone="star-outline"
          couleur="#B45309"
          titre={tr('Mes avis', 'My reviews')}
          sousTitre={tr('Vos notes sur les artisans et les agents', 'Your ratings of tradespeople and agents')}
          onPress={() => aller('/compte/avis')}
          testID="menu-avis"
        />
        <LigneMenu
          icone="notifications-outline"
          titre={tr('Notifications', 'Notifications')}
          badge={nonLues}
          onPress={() => aller('/compte/notifications')}
          testID="menu-notifications"
          derniere
        />
      </Carte>

      <Carte>
        <LigneMenu icone="construct-outline" titre={tr('Trouver un artisan', 'Find a tradesperson')} onPress={() => aller('/artisans')} />
        <LigneMenu icone="home-outline" titre={tr('Voir les propriétés', 'View properties')} onPress={() => aller('/property')} derniere />
      </Carte>

      <FormButton
        title={tr('Se déconnecter', 'Sign out')}
        variant="danger"
        icon="log-out-outline"
        onPress={seDeconnecter}
        style={{ marginTop: 6 }}
        testID="bouton-deconnexion"
      />
    </FormScreen>
  );
}

const s = StyleSheet.create({
  langue: { alignSelf: 'flex-start' },
  profil: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  nom: { fontSize: 18, fontWeight: '800', color: FORM_COLORS.text },
  info: { fontSize: 13, color: FORM_COLORS.muted, marginTop: 2 },
  espace: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  espaceIcone: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  espaceTitre: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  espaceTexte: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
});
