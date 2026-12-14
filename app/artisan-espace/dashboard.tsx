import { alerterErreur, confirmer, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { ELEMENTS_PROFIL, formaterDate, formaterNombre, LIBELLES_DISPONIBILITE, route } from '@/components/artisan-espace/format';
import { iconeMetier } from '@/components/artisan-espace/icones';
import { memoriserAvis } from '@/components/artisan-espace/memoire';
import { COULEURS, OMBRE } from '@/components/artisan-espace/theme';
import { Badge, Bandeau, Bouton, Carte, Chargement, Etoiles, TitreSection } from '@/components/artisan-espace/ui';
import { IMAGE_ARTISAN_DEFAUT } from '@/components/artisans/utils';
import LangueSelecteur from '@/components/LangueSelecteur';
import useAuth from '@/hooks/useAuth';
import useArtisanGuard, { oublierVerificationArtisan } from '@/hooks/useArtisanGuard';
import { trad, useLangue, type Langue } from '@/i18n';
import { lireMoi, lireTableauDeBord, type TableauDeBordArtisanV2 } from '@/services/artisanEspace';
import type { ArtisanPrive } from '@/types/artisan';
import { lienAvisArtisan } from '@/utils/lienAvis';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** `id` : identifiant stable (clé de liste et testID), indépendant de la langue. */
type Tuile = {
  id: string;
  titre: string;
  icone: keyof typeof Ionicons.glyphMap;
  route: Href;
  couleur: string;
  detail?: string;
  badge?: number;
};

function salutation(langue: Langue) {
  const h = new Date().getHours();
  const soir = h >= 18 || h < 4;
  if (langue === 'en') return soir ? 'Good evening' : 'Hello';
  return soir ? 'Bonsoir' : 'Bonjour';
}

export default function TableauDeBord() {
  const router = useRouter();
  const { autorise } = useArtisanGuard();
  const { deconnecter } = useAuth();
  const { tr, langue, champ } = useLangue();
  const [stats, setStats] = useState<TableauDeBordArtisanV2 | null>(null);
  const [moi, setMoi] = useState<ArtisanPrive | null>(null);
  const [chargement, setChargement] = useState(true);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [deconnexion, setDeconnexion] = useState(false);

  const charger = useCallback(async () => {
    try {
      const [resStats, resMoi] = await Promise.all([lireTableauDeBord(), lireMoi()]);
      if (resStats.status < 400 && resStats.data?.error === 0) setStats(resStats.data.data);
      if (resMoi.status < 400 && resMoi.data?.error === 0) setMoi(resMoi.data.data);
    } catch (e) {
      // trad() : évalué à l'appel, sans recharger l'écran à chaque changement de langue.
      alerterErreur(e, trad('Chargement impossible', 'Unable to load'));
    } finally {
      setChargement(false);
      setRafraichissement(false);
    }
  }, []);

  // Rechargé à chaque retour sur l'écran (après une modification du profil, etc.).
  useFocusEffect(
    useCallback(() => {
      if (autorise) charger();
    }, [autorise, charger])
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

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  if (!autorise || (chargement && !stats)) return <Chargement texte={tr('Chargement de votre espace…', 'Loading your area…')} />;

  const completion = stats?.profil_completion ?? moi?.profil_completion;
  const statut = stats?.statut ?? moi?.statut;
  const prenom = moi?.utilisateur?.prenom || moi?.prenom || '';
  const photo = urlStockage(moi?.photo_profil);
  const dispo = moi?.disponibilite ? LIBELLES_DISPONIBILITE[moi.disponibilite] : null;

  const nouvelles = stats?.demandes_nouvelles ?? 0;
  const abonnement = stats?.abonnement ?? null;
  const joursRestants = abonnement?.jours_restants ?? null;
  const abonnementBientotFini = !!abonnement?.actif && joursRestants !== null && joursRestants <= 3;

  // Lien d'avis : la fiche publique n'existe que pour un profil actif avec au moins un métier.
  const profilPublic = statut === 'actif' && (moi?.metiers?.length ?? 0) > 0;
  const lienAvis = moi?.slug ? lienAvisArtisan(moi.slug) : '';
  const messageAvis = tr(
    `Bonjour${moi?.nom_affiche ? `, c'est ${moi.nom_affiche}` : ''}. Merci pour votre confiance ! ` +
      `Votre avis compte beaucoup pour moi : pourriez-vous me laisser une note et un commentaire sur Shop Immobilier ?\n${lienAvis}`,
    `Hello${moi?.nom_affiche ? `, it's ${moi.nom_affiche}` : ''}. Thank you for your trust! ` +
      `Your feedback means a lot to me: could you leave me a rating and a review on Shop Immobilier?\n${lienAvis}`
  );

  const copierLienAvis = async () => {
    try {
      await Clipboard.setStringAsync(lienAvis);
      toastSucces(tr('Lien copié', 'Link copied'), tr('Collez-le dans un message à vos clients.', 'Paste it into a message to your customers.'));
    } catch {
      toastErreur(tr('Copie impossible', 'Unable to copy'), tr('Réessayez ou utilisez le bouton Partager.', 'Try again or use the Share button.'));
    }
  };

  const partagerLienAvis = async () => {
    try {
      if (Platform.OS === 'web') {
        const nav = (globalThis as { navigator?: { share?: (d: object) => Promise<void> } }).navigator;
        if (nav?.share) await nav.share({ title: tr('Votre avis compte', 'Your feedback matters'), text: messageAvis });
        else await copierLienAvis();
        return;
      }
      await Share.share({ message: messageAvis });
    } catch {
      // Partage annulé par l'utilisateur.
    }
  };

  const nbMetiers = moi?.metiers?.length ?? 0;
  const nbRealisations = stats?.nombre_realisations ?? 0;
  const nbPhotos = moi?.galerie?.length ?? 0;
  const nbDiplomes = stats?.nombre_diplomes ?? 0;
  const nbAvis = stats?.nombre_avis ?? 0;
  const nbDemandes = stats?.demandes_total ?? 0;
  const pluriel = (n: number) => (n > 1 ? 's' : '');
  const plurielEn = (n: number) => (n === 1 ? '' : 's');

  const tuiles: Tuile[] = [
    {
      id: 'Demandes',
      titre: tr('Demandes', 'Requests'),
      icone: 'mail-unread-outline',
      route: route('/artisan-espace/demandes'),
      couleur: '#ea580c',
      detail: nouvelles
        ? tr(`${nouvelles} nouvelle${pluriel(nouvelles)}`, `${nouvelles} new`)
        : tr(`${nbDemandes} au total`, `${nbDemandes} in total`),
      badge: nouvelles,
    },
    {
      id: 'Abonnement',
      titre: tr('Abonnement', 'Subscription'),
      icone: 'card-outline',
      route: route('/artisan-espace/abonnement'),
      couleur: '#0f766e',
      detail: abonnement?.actif
        ? tr(`Actif · ${joursRestants ?? 0} j restants`, `Active · ${joursRestants ?? 0} day${plurielEn(joursRestants ?? 0)} left`)
        : tr('Inactif', 'Inactive'),
    },
    {
      id: 'Mon profil',
      titre: tr('Mon profil', 'My profile'),
      icone: 'person-circle-outline',
      route: '/artisan-espace/profil',
      couleur: '#0a6ba8',
      detail: tr('Photo, contact, position', 'Photo, contact, location'),
    },
    {
      id: 'Mes métiers',
      titre: tr('Mes métiers', 'My trades'),
      icone: 'construct-outline',
      route: '/artisan-espace/metiers',
      couleur: '#7c3aed',
      detail: `${nbMetiers} / 5`,
    },
    {
      id: 'Réalisations',
      titre: tr('Réalisations', 'Projects'),
      icone: 'images-outline',
      route: '/artisan-espace/realisations',
      couleur: '#EC9107',
      detail: tr(`${nbRealisations} chantier(s)`, `${nbRealisations} project${plurielEn(nbRealisations)}`),
    },
    {
      id: 'Galerie',
      titre: tr('Galerie', 'Gallery'),
      icone: 'grid-outline',
      route: '/artisan-espace/galerie',
      couleur: '#0891b2',
      detail: tr(`${nbPhotos} photo(s)`, `${nbPhotos} photo${plurielEn(nbPhotos)}`),
    },
    {
      id: 'Diplômes',
      titre: tr('Diplômes', 'Certificates'),
      icone: 'ribbon-outline',
      route: '/artisan-espace/diplomes',
      couleur: '#16a34a',
      detail: tr(`${nbDiplomes} document(s)`, `${nbDiplomes} document${plurielEn(nbDiplomes)}`),
    },
    {
      id: 'Avis clients',
      titre: tr('Avis clients', 'Customer reviews'),
      icone: 'chatbubbles-outline',
      route: '/artisan-espace/avis',
      couleur: '#db2777',
      detail: tr(`${nbAvis} avis`, `${nbAvis} review${plurielEn(nbAvis)}`),
    },
    {
      id: 'Paramètres',
      titre: tr('Paramètres', 'Settings'),
      icone: 'settings-outline',
      route: '/artisan-espace/parametres',
      couleur: '#475569',
      detail: tr('Compte, mot de passe', 'Account, password'),
    },
  ];

  const statistiques: { id: string; libelle: string; valeur: string; icone: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'vues', libelle: tr('Vues du profil', 'Profile views'), valeur: formaterNombre(stats?.vues), icone: 'eye-outline' },
    { id: 'contacts', libelle: tr('Contacts', 'Contacts'), valeur: formaterNombre(stats?.contacts), icone: 'call-outline' },
    {
      id: 'note',
      libelle: tr('Note', 'Rating'),
      valeur: stats?.nombre_avis ? `${Number(stats.note_moyenne).toFixed(1)}/5` : '—',
      icone: 'star-outline',
    },
    { id: 'avis', libelle: tr('Avis', 'Reviews'), valeur: formaterNombre(stats?.nombre_avis), icone: 'chatbubble-ellipses-outline' },
    { id: 'realisations', libelle: tr('Réalisations', 'Projects'), valeur: formaterNombre(stats?.nombre_realisations), icone: 'hammer-outline' },
    { id: 'photos', libelle: tr('Photos', 'Photos'), valeur: formaterNombre(stats?.nombre_images), icone: 'camera-outline' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: COULEURS.fond }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={rafraichissement}
            onRefresh={() => {
              setRafraichissement(true);
              charger();
            }}
            colors={[COULEURS.primaire]}
            tintColor={COULEURS.primaire}
          />
        }
      >
        <LinearGradient colors={[COULEURS.primaireClair, COULEURS.primaireFonce]} style={s.entete}>
          <StatusBar style="light" />
          <SafeAreaView edges={['top']}>
            <View style={s.enteteHaut}>
              <Pressable
                onPress={quitter}
                style={s.enteteBouton}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={tr("Quitter l'espace artisan", 'Leave the artisan area')}
              >
                <Ionicons name="home-outline" size={20} color="#fff" />
              </Pressable>
              <Text style={s.enteteEspace} numberOfLines={1}>
                {tr('Espace artisan', 'Artisan area')}
              </Text>
              <View style={s.enteteDroite}>
                <LangueSelecteur />
                <Pressable
                  onPress={seDeconnecter}
                  style={s.enteteBouton}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={tr('Se déconnecter', 'Sign out')}
                  testID="bouton-deconnexion-entete"
                >
                  <Ionicons name="log-out-outline" size={20} color="#fff" />
                </Pressable>
              </View>
            </View>

            <View style={s.identite}>
              <Pressable
                onPress={() => router.push('/artisan-espace/profil')}
                style={s.avatar}
                accessibilityRole="button"
                accessibilityLabel={tr('Mon profil', 'My profile')}
              >
                <Image source={photo ? { uri: photo } : IMAGE_ARTISAN_DEFAUT} style={s.avatarImage} contentFit="cover" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={s.bonjour}>
                  {salutation(langue)}
                  {prenom ? ` ${prenom}` : ''} 👋
                </Text>
                <Text style={s.nom} numberOfLines={1}>
                  {moi?.nom_affiche ?? ''}
                </Text>
                {moi?.metier_principal && (
                  <View style={s.metier}>
                    <Ionicons name={iconeMetier(moi.metier_principal)} size={13} color={COULEURS.accent} />
                    <Text style={s.metierTexte}>{champ(moi.metier_principal, 'nom')}</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={s.badges}>
              {stats?.verifie && <Badge texte={tr('Vérifié', 'Verified')} icone="shield-checkmark" couleur="#fff" fond="rgba(22,163,74,0.9)" />}
              {stats?.en_vedette && (
                <Badge texte={tr('En vedette', 'Featured')} icone="star" couleur={COULEURS.primaireFonce} fond={COULEURS.accent} />
              )}
              {dispo && <Badge texte={dispo.libelle} icone={dispo.icone} couleur="#fff" fond="rgba(255,255,255,0.18)" />}
              {!!moi?.nombre_avis && (
                <View style={s.noteBadge}>
                  <Etoiles note={moi.note_moyenne} taille={12} />
                  <Text style={s.noteTexte}>{Number(moi.note_moyenne).toFixed(1)}</Text>
                </View>
              )}
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={s.corps}>
          {statut === 'en_attente' && (
            <Bandeau
              icone="hourglass-outline"
              titre={tr('Profil en cours de validation', 'Profile under review')}
              texte={tr(
                "Votre profil sera visible dans l'annuaire dès sa validation par notre équipe. Profitez-en pour le compléter.",
                'Your profile will appear in the directory as soon as our team approves it. Use this time to complete it.'
              )}
              couleur={COULEURS.avertissement}
              fond={COULEURS.avertissementPale}
            />
          )}
          {statut === 'suspendu' && (
            <Bandeau
              icone="ban-outline"
              titre={tr('Profil suspendu', 'Profile suspended')}
              texte={tr(
                "Votre profil n'est plus visible publiquement. Contactez Shop Immobilier pour en savoir plus.",
                'Your profile is no longer publicly visible. Contact Shop Immobilier to find out more.'
              )}
              couleur={COULEURS.danger}
              fond={COULEURS.dangerPale}
            />
          )}

          <View style={s.stats}>
            {statistiques.map((st) => (
              <View key={st.id} style={s.stat}>
                <Ionicons name={st.icone} size={18} color={COULEURS.primaireClair} />
                <Text style={s.statValeur}>{st.valeur}</Text>
                <Text style={s.statLibelle} numberOfLines={1}>
                  {st.libelle}
                </Text>
              </View>
            ))}
          </View>

          {/* Demandes de devis et abonnement (CONTRACT-V2) */}
          <View style={s.cartesV2}>
            <Pressable
              onPress={() => router.push(route('/artisan-espace/demandes'))}
              style={({ pressed }) => [s.carteV2, nouvelles > 0 && s.carteV2Alerte, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
              accessibilityLabel={tr(
                `Demandes de devis : ${nouvelles} nouvelle(s)`,
                `Quote requests: ${nouvelles} new`
              )}
              testID="carte-demandes"
            >
              <View style={s.carteV2Haut}>
                <View style={[s.carteV2Icone, { backgroundColor: '#ea580c18' }]}>
                  <Ionicons name="mail-unread-outline" size={20} color="#ea580c" />
                </View>
                {nouvelles > 0 && (
                  <View style={s.pastille}>
                    <Text style={s.pastilleTexte}>{nouvelles > 99 ? '99+' : nouvelles}</Text>
                  </View>
                )}
              </View>
              <Text style={s.carteV2Valeur}>{nouvelles}</Text>
              <Text style={s.carteV2Titre}>
                {nouvelles > 1 ? tr('Nouvelles demandes', 'New requests') : tr('Nouvelle demande', 'New request')}
              </Text>
              <Text style={s.carteV2Detail} numberOfLines={1}>
                {tr(`${nbDemandes} demande(s) au total`, `${nbDemandes} request${plurielEn(nbDemandes)} in total`)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push(route('/artisan-espace/abonnement'))}
              style={({ pressed }) => [
                s.carteV2,
                abonnement?.actif ? (abonnementBientotFini ? s.carteV2Alerte : null) : s.carteV2Inactif,
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={tr('Mon abonnement', 'My subscription')}
              testID="carte-abonnement"
            >
              <View style={s.carteV2Haut}>
                <View style={[s.carteV2Icone, { backgroundColor: abonnement?.actif ? '#16a34a18' : 'rgba(255,255,255,0.2)' }]}>
                  <Ionicons
                    name={abonnement?.actif ? 'shield-checkmark-outline' : 'lock-closed-outline'}
                    size={20}
                    color={abonnement?.actif ? COULEURS.succes : '#fff'}
                  />
                </View>
              </View>
              {abonnement?.actif ? (
                <>
                  <Text style={[s.carteV2Valeur, abonnementBientotFini && { color: COULEURS.avertissement }]}>
                    {tr(`${joursRestants ?? 0} j`, `${joursRestants ?? 0} d`)}
                  </Text>
                  <Text style={s.carteV2Titre}>{tr('Abonnement actif', 'Active subscription')}</Text>
                  <Text style={s.carteV2Detail} numberOfLines={1}>
                    {abonnementBientotFini
                      ? tr('À renouveler bientôt', 'Renew soon')
                      : abonnement.date_fin
                        ? tr(`Jusqu'au ${formaterDate(abonnement.date_fin, langue)}`, `Until ${formaterDate(abonnement.date_fin, langue)}`)
                        : tr('En cours', 'Ongoing')}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={[s.carteV2Titre, { color: '#fff', marginTop: 10 }]}>{tr('Aucun abonnement', 'No subscription')}</Text>
                  <Text style={[s.carteV2Detail, { color: 'rgba(255,255,255,0.85)' }]} numberOfLines={2}>
                    {tr('Débloquez les coordonnées de vos clients', "Unlock your customers' contact details")}
                  </Text>
                  <Text style={s.carteV2Action}>{tr("S'abonner ›", 'Subscribe ›')}</Text>
                </>
              )}
            </Pressable>
          </View>

          {completion && (
            <Carte>
              <TitreSection
                titre={tr('Profil complété', 'Profile completion')}
                icone="trending-up-outline"
                droite={<Text style={s.pourcentage}>{completion.pourcentage} %</Text>}
              />
              <View style={s.barre}>
                <View
                  style={[
                    s.barreRemplie,
                    {
                      width: `${Math.max(4, Math.min(100, completion.pourcentage))}%`,
                      backgroundColor: completion.pourcentage >= 100 ? COULEURS.succes : COULEURS.accent,
                    },
                  ]}
                />
              </View>
              {completion.manquants.length === 0 ? (
                <Text style={s.complet}>
                  {tr(
                    'Bravo, votre profil est complet ! Les profils complets inspirent davantage confiance.',
                    'Well done, your profile is complete! Complete profiles inspire more trust.'
                  )}
                </Text>
              ) : (
                <>
                  <Text style={s.manquantsIntro}>
                    {tr('Un profil complet attire plus de clients. Il vous reste :', 'A complete profile attracts more customers. Still to do:')}
                  </Text>
                  {completion.manquants.map((cle) => {
                    const el = ELEMENTS_PROFIL[cle];
                    if (!el) return null;
                    return (
                      <Pressable
                        key={cle}
                        onPress={() => router.push(el.route)}
                        style={({ pressed }) => [s.manquant, pressed && { opacity: 0.7 }]}
                        accessibilityRole="button"
                      >
                        <View style={s.manquantIcone}>
                          <Ionicons name={el.icone} size={18} color={COULEURS.accent} />
                        </View>
                        <Text style={s.manquantTexte}>{el.libelle}</Text>
                        <Ionicons name="chevron-forward" size={18} color={COULEURS.texteTresDoux} />
                      </Pressable>
                    );
                  })}
                </>
              )}
            </Carte>
          )}

          {!!lienAvis && (
            <Carte>
              <TitreSection titre={tr("Mon lien d'avis clients", 'My customer review link')} icone="star-outline" />
              <Text style={s.avisLienIntro}>
                {tr(
                  "Après une prestation, envoyez ce lien à vos clients : ils arrivent directement sur le formulaire d'avis de votre profil.",
                  'After a job, send this link to your customers: it takes them straight to the review form on your profile.'
                )}
              </Text>
              <View style={s.avisLienBoite}>
                <Ionicons name="link-outline" size={16} color={COULEURS.texteDoux} />
                <Text style={s.avisLienTexte} numberOfLines={1} selectable testID="lien-avis">
                  {lienAvis}
                </Text>
              </View>
              <View style={s.avisLienActions}>
                <Bouton
                  titre={tr('Copier', 'Copy')}
                  icone="copy-outline"
                  variante="secondaire"
                  petit
                  onPress={copierLienAvis}
                  desactive={!profilPublic}
                  style={{ flex: 1 }}
                  testID="bouton-copier-lien-avis"
                />
                <Bouton
                  titre={tr('Partager', 'Share')}
                  icone="share-social-outline"
                  petit
                  onPress={partagerLienAvis}
                  desactive={!profilPublic}
                  style={{ flex: 1 }}
                  testID="bouton-partager-lien-avis"
                />
              </View>
              <Text style={profilPublic ? s.avisLienNote : s.avisLienAvertissement}>
                {profilPublic
                  ? tr(
                      'Vos clients devront se connecter (ou créer un compte gratuit) pour publier leur avis.',
                      'Your customers will need to sign in (or create a free account) to post their review.'
                    )
                  : tr(
                      "Votre profil n'est pas encore visible publiquement : vous pourrez partager ce lien dès qu'il sera actif (profil validé et au moins un métier choisi).",
                      'Your profile is not publicly visible yet: you can share this link once it is active (profile approved and at least one trade selected).'
                    )}
              </Text>
            </Carte>
          )}

          <Text style={s.sectionTitre}>{tr('Gérer mon activité', 'Manage my business')}</Text>
          <View style={s.tuiles}>
            {tuiles.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => router.push(t.route)}
                style={({ pressed }) => [s.tuile, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}
                accessibilityRole="button"
                accessibilityLabel={t.detail ? `${t.titre}, ${t.detail}` : t.titre}
                testID={`tuile-${t.id}`}
              >
                <View style={[s.tuileIcone, { backgroundColor: `${t.couleur}18` }]}>
                  <Ionicons name={t.icone} size={26} color={t.couleur} />
                </View>
                {!!t.badge && (
                  <View style={[s.pastille, s.tuileBadge]}>
                    <Text style={s.pastilleTexte}>{t.badge > 99 ? '99+' : t.badge}</Text>
                  </View>
                )}
                <Text style={s.tuileTitre}>{t.titre}</Text>
                {!!t.detail && <Text style={s.tuileDetail} numberOfLines={1}>{t.detail}</Text>}
              </Pressable>
            ))}
            {!!moi?.slug && (
              <Pressable
                onPress={() => router.push(`/artisans/${moi.slug}` as Href)}
                style={({ pressed }) => [s.tuile, s.tuilePublic, pressed && { opacity: 0.9 }]}
                accessibilityRole="button"
                testID="tuile-profil-public"
              >
                <View style={[s.tuileIcone, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
                  <Ionicons name="open-outline" size={26} color="#fff" />
                </View>
                <Text style={[s.tuileTitre, { color: '#fff' }]}>{tr('Mon profil public', 'My public profile')}</Text>
                <Text style={[s.tuileDetail, { color: 'rgba(255,255,255,0.8)' }]}>
                  {tr('Comme le voient les clients', 'As customers see it')}
                </Text>
              </Pressable>
            )}
          </View>

          {!!stats?.avis_recents?.length && (
            <Carte style={{ marginTop: 6 }}>
              <TitreSection
                titre={tr('Derniers avis', 'Latest reviews')}
                icone="chatbubbles-outline"
                droite={
                  <Pressable onPress={() => router.push('/artisan-espace/avis')} hitSlop={8} accessibilityRole="button">
                    <Text style={s.lien}>{tr('Tout voir', 'See all')}</Text>
                  </Pressable>
                }
              />
              {stats.avis_recents.slice(0, 3).map((a) => (
                <View key={a.id_avis} style={s.avis}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={s.avisAuteur}>{a.nom_auteur}</Text>
                    <Etoiles note={a.note} taille={12} />
                  </View>
                  <Text style={s.avisTexte} numberOfLines={2}>
                    {a.commentaire}
                  </Text>
                  {!a.reponse && (
                    <Pressable
                      onPress={() => {
                        memoriserAvis(a);
                        router.push(route(`/artisan-espace/avis-reponse?id=${a.id_avis}&mode=repondre`));
                      }}
                      hitSlop={6}
                      accessibilityRole="button"
                    >
                      <Text style={[s.lien, { marginTop: 4 }]}>{tr('Répondre', 'Reply')}</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </Carte>
          )}

          <Bouton
            titre={tr('Se déconnecter', 'Sign out')}
            icone="log-out-outline"
            variante="danger"
            onPress={seDeconnecter}
            chargement={deconnexion}
            style={{ marginTop: 10 }}
            testID="bouton-deconnexion"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  entete: { paddingHorizontal: 18, paddingBottom: 48, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  enteteHaut: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  enteteDroite: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  enteteBouton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  enteteEspace: {
    flex: 1,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    fontSize: 12.5,
  },
  identite: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  avatarImage: { width: '100%', height: '100%' },
  bonjour: { color: 'rgba(255,255,255,0.85)', fontSize: 14.5, fontWeight: '600' },
  nom: { color: '#fff', fontSize: 21, fontWeight: '900', marginTop: 2 },
  metier: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metierTexte: { color: '#fff', fontWeight: '700', fontSize: 13 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  noteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  noteTexte: { color: '#fff', fontWeight: '800', fontSize: 12 },
  corps: { paddingHorizontal: 16, marginTop: -30 },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#fff',
    borderRadius: 22,
    paddingVertical: 8,
    marginBottom: 14,
    ...OMBRE,
  },
  stat: { width: '33.33%', alignItems: 'center', paddingVertical: 10 },
  statValeur: { fontSize: 19, fontWeight: '900', color: COULEURS.texte, marginTop: 4 },
  statLibelle: { fontSize: 11.5, color: COULEURS.texteDoux, marginTop: 1 },
  pourcentage: { fontWeight: '900', color: COULEURS.primaire, fontSize: 16 },
  barre: { height: 10, borderRadius: 5, backgroundColor: '#e8eef5', marginTop: 10, overflow: 'hidden' },
  barreRemplie: { height: '100%', borderRadius: 5 },
  complet: { color: COULEURS.succes, marginTop: 10, fontWeight: '600', fontSize: 13.5 },
  manquantsIntro: { color: COULEURS.texteDoux, marginTop: 10, marginBottom: 4, fontSize: 13.5 },
  manquant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 10,
    marginTop: 6,
    backgroundColor: COULEURS.accentPale,
  },
  manquantIcone: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manquantTexte: { flex: 1, fontWeight: '700', color: COULEURS.texte, fontSize: 14 },
  sectionTitre: { fontSize: 17, fontWeight: '900', color: COULEURS.texte, marginTop: 6, marginBottom: 10 },
  tuiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 14 },
  tuile: {
    width: '47%',
    flexGrow: 1,
    minHeight: 120,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 14,
    ...OMBRE,
  },
  tuilePublic: { backgroundColor: COULEURS.primaire },
  tuileIcone: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tuileTitre: { fontWeight: '800', color: COULEURS.texte, fontSize: 15, marginTop: 12 },
  tuileDetail: { color: COULEURS.texteDoux, fontSize: 12, marginTop: 2 },
  lien: { color: COULEURS.primaireClair, fontWeight: '800', fontSize: 13.5 },
  avisLienIntro: { color: COULEURS.texteDoux, fontSize: 13.5, marginTop: 6, lineHeight: 19 },
  avisLienBoite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COULEURS.bordure,
    backgroundColor: COULEURS.champ,
  },
  avisLienTexte: { flex: 1, color: COULEURS.texte, fontSize: 13 },
  avisLienActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  avisLienNote: { color: COULEURS.texteDoux, fontSize: 12, marginTop: 10 },
  avisLienAvertissement: { color: COULEURS.avertissement, fontSize: 12.5, fontWeight: '600', marginTop: 10 },
  cartesV2: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  carteV2: {
    flex: 1,
    minHeight: 132,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...OMBRE,
  },
  carteV2Alerte: { borderColor: COULEURS.accent },
  carteV2Inactif: { backgroundColor: COULEURS.accent },
  carteV2Haut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  carteV2Icone: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  carteV2Valeur: { fontSize: 24, fontWeight: '900', color: COULEURS.texte, marginTop: 8 },
  carteV2Titre: { fontSize: 13.5, fontWeight: '800', color: COULEURS.texte },
  carteV2Detail: { fontSize: 12, color: COULEURS.texteDoux, marginTop: 2 },
  carteV2Action: { color: '#fff', fontWeight: '900', fontSize: 13, marginTop: 8 },
  pastille: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: COULEURS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleTexte: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
  tuileBadge: { position: 'absolute', top: 12, right: 12 },
  avis: { borderTopWidth: 1, borderTopColor: COULEURS.bordure, paddingTop: 10, marginTop: 10 },
  avisAuteur: { fontWeight: '800', color: COULEURS.texte },
  avisTexte: { color: COULEURS.texteDoux, marginTop: 4, fontSize: 13.5, lineHeight: 19 },
});
