import AbonnementRequis from '@/components/abonnement/AbonnementRequis';
import { BadgeStatutDemande, FILTRES_DEMANDES, ilYA, lieuDemande, nomClient } from '@/components/artisan-espace/demandes';
import { decrireErreur } from '@/components/artisan-espace/erreurs';
import { formaterDate, route } from '@/components/artisan-espace/format';
import { iconeMetier } from '@/components/artisan-espace/icones';
import { FORM_COLORS, FORM_RADIUS, FormAlert, FormButton, FormScreen } from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { estOk, getDemandesRecues } from '@/services/abonnements';
import type { DemandeRecue, StatutDemande } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

type Pagination = { page: number; derniere: number; total: number };

/** Demandes de devis reçues par l'artisan (filtre par statut, badge des nouvelles). */
export default function DemandesRecues() {
  const router = useRouter();
  const { tr, langue, champ } = useLangue();
  const { autorise } = useArtisanGuard();
  const [filtre, setFiltre] = useState<StatutDemande | null>(null);
  const [liste, setListe] = useState<DemandeRecue[] | null>(null);
  const [pagination, setPagination] = useState<Pagination>({ page: 0, derniere: 1, total: 0 });
  const [abonnementActif, setAbonnementActif] = useState(true);
  const [nonLues, setNonLues] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [chargementPlus, setChargementPlus] = useState(false);
  const filtreRef = useRef<StatutDemande | null>(null);
  const requete = useRef(0);

  const charger = useCallback(async (page: number, statut: StatutDemande | null) => {
    const numero = ++requete.current;
    try {
      const res = await getDemandesRecues({ page, ...(statut ? { statut } : {}) });
      if (numero !== requete.current) return;
      if (estOk(res)) {
        const corps = res.data;
        const donnees = corps.data ?? [];
        setListe((p) => (page === 1 ? donnees : [...(p ?? []), ...donnees]));
        setPagination({
          page: corps.meta?.current_page ?? page,
          derniere: corps.meta?.last_page ?? page,
          total: corps.meta?.total ?? donnees.length,
        });
        setAbonnementActif(corps.abonnement_actif !== false);
        setNonLues(corps.non_lues ?? 0);
        setErreur(null);
      } else {
        setErreur(decrireErreur({ response: res }, tr('Chargement impossible', 'Unable to load')).message);
        setListe((p) => p ?? []);
      }
    } catch (e) {
      if (numero !== requete.current) return;
      setErreur(decrireErreur(e, tr('Chargement impossible', 'Unable to load')).message);
      setListe((p) => p ?? []);
    }
  }, [tr]);

  // Rechargé au retour du détail (statut « vue », acceptée, refusée…).
  useFocusEffect(
    useCallback(() => {
      if (autorise) charger(1, filtreRef.current);
    }, [autorise, charger])
  );

  const choisirFiltre = (valeur: StatutDemande | null) => {
    if (valeur === filtre) return;
    filtreRef.current = valeur;
    setFiltre(valeur);
    setListe(null);
    charger(1, valeur);
  };

  const rafraichir = async () => {
    setRafraichissement(true);
    await charger(1, filtreRef.current);
    setRafraichissement(false);
  };

  const plus = async () => {
    if (chargementPlus || !liste || pagination.page >= pagination.derniere) return;
    setChargementPlus(true);
    await charger(pagination.page + 1, filtreRef.current);
    setChargementPlus(false);
  };

  const ouvrir = (d: DemandeRecue) => {
    // Ouverture = passage de « nouvelle » à « vue » côté serveur : le compteur suit tout de suite.
    if (d.statut === 'nouvelle') {
      setNonLues((n) => Math.max(0, n - 1));
      setListe((l) => (l ?? []).map((x) => (x.id_demande === d.id_demande && filtreRef.current !== 'nouvelle' ? { ...x, statut: 'vue' } : x)));
    }
    router.push(route(`/artisan-espace/demande/${d.id_demande}`));
  };

  const filtres = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filtres}>
      {FILTRES_DEMANDES.map((f) => {
        const actif = f.valeur === filtre;
        const badge = f.valeur === 'nouvelle' && nonLues > 0 ? nonLues : 0;
        return (
          <Pressable
            key={f.valeur ?? 'toutes'}
            onPress={() => choisirFiltre(f.valeur)}
            style={[s.filtre, actif && s.filtreActif]}
            accessibilityRole="button"
            accessibilityState={{ selected: actif }}
            testID={`filtre-demandes-${f.valeur ?? 'toutes'}`}
          >
            <Text style={[s.filtreTexte, actif && s.filtreTexteActif]}>{f.libelle}</Text>
            {badge ? (
              <View style={s.filtreBadge}>
                <Text style={s.filtreBadgeTexte}>{badge > 99 ? '99+' : badge}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const entete = (
    <View>
      {!abonnementActif && (
        <AbonnementRequis
          cible="artisan"
          message={tr(
            'Sans abonnement, les coordonnées de vos clients sont masquées et vous ne pouvez ni accepter ni répondre à leurs demandes.',
            "Without a subscription, your clients' contact details are hidden and you can neither accept nor reply to their requests."
          )}
          onPaye={() => charger(1, filtreRef.current)}
        />
      )}
      {!!erreur && (
        <FormAlert
          type="danger"
          title={tr('Chargement impossible', 'Unable to load')}
          message={erreur}
          action={<FormButton title={tr('Réessayer', 'Retry')} icon="refresh" size="small" variant="secondary" onPress={rafraichir} />}
        />
      )}
    </View>
  );

  const vide = (
    <View style={s.vide}>
      <View style={s.videIcone}>
        <Ionicons name="mail-open-outline" size={34} color={FORM_COLORS.muted} />
      </View>
      <Text style={s.videTitre}>
        {filtre ? tr('Aucune demande avec ce statut', 'No requests with this status') : tr('Aucune demande pour le moment', 'No requests yet')}
      </Text>
      <Text style={s.videTexte}>
        {tr(
          'Les clients peuvent vous envoyer une demande de devis depuis votre profil public. Un profil complet avec des photos de vos réalisations en attire davantage.',
          'Clients can send you a quote request from your public profile. A complete profile with photos of your projects attracts more of them.'
        )}
      </Text>
    </View>
  );

  const total = pagination.total;
  const sousTitre = liste
    ? nonLues > 0
      ? tr(`${nonLues} nouvelle${nonLues > 1 ? 's' : ''} · ${total} au total`, `${nonLues} new · ${total} in total`)
      : tr(`${total} demande${total > 1 ? 's' : ''}`, `${total} request${total === 1 ? '' : 's'}`)
    : undefined;

  return (
    <FormScreen
      title={tr('Demandes de devis', 'Quote requests')}
      subtitle={sousTitre}
      leftIcon="back"
      fallbackHref="/artisan-espace/dashboard"
      rightIcon="card-outline"
      onRightPress={() => router.push(route('/artisan-espace/abonnement'))}
      rightAccessibilityLabel={tr('Mon abonnement', 'My subscription')}
      headerExtra={filtres}
      variant="espace"
      scroll={false}
    >
      {!autorise || liste === null ? (
        <View style={s.chargement}>
          <ActivityIndicator size="large" color={FORM_COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={liste}
          keyExtractor={(d) => String(d.id_demande)}
          contentContainerStyle={s.contenu}
          ListHeaderComponent={entete}
          ListEmptyComponent={erreur ? null : vide}
          onEndReached={plus}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={rafraichissement} onRefresh={rafraichir} colors={[FORM_COLORS.primary]} tintColor={FORM_COLORS.primary} />}
          ListFooterComponent={chargementPlus ? <ActivityIndicator color={FORM_COLORS.primary} style={{ marginVertical: 16 }} /> : null}
          renderItem={({ item: d }) => {
            const lieu = lieuDemande(d);
            return (
              <Pressable
                onPress={() => ouvrir(d)}
                style={({ pressed }) => [s.carte, d.statut === 'nouvelle' && s.carteNouvelle, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={tr(`Demande : ${d.titre}`, `Request: ${d.titre}`)}
                testID={`demande-${d.id_demande}`}
              >
                <View style={s.carteHaut}>
                  <BadgeStatutDemande statut={d.statut} />
                  <Text style={s.date}>{ilYA(d.created_at, langue)}</Text>
                </View>
                <Text style={[s.titre, d.statut === 'nouvelle' && { fontWeight: '800' }]} numberOfLines={2}>
                  {d.titre}
                </Text>
                <Text style={s.description} numberOfLines={2}>
                  {d.description}
                </Text>
                <View style={s.infos}>
                  {!!d.metier && (
                    <View style={s.info}>
                      <Ionicons name={iconeMetier(d.metier)} size={13} color={FORM_COLORS.muted} />
                      <Text style={s.infoTexte}>{champ(d.metier, 'nom')}</Text>
                    </View>
                  )}
                  {!!lieu && (
                    <View style={s.info}>
                      <Ionicons name="location-outline" size={13} color={FORM_COLORS.muted} />
                      <Text style={s.infoTexte} numberOfLines={1}>
                        {lieu}
                      </Text>
                    </View>
                  )}
                  {!!d.date_souhaitee && (
                    <View style={s.info}>
                      <Ionicons name="calendar-outline" size={13} color={FORM_COLORS.muted} />
                      <Text style={s.infoTexte}>{formaterDate(d.date_souhaitee, langue)}</Text>
                    </View>
                  )}
                  {!!d.budget && (
                    <View style={s.info}>
                      <Ionicons name="cash-outline" size={13} color={FORM_COLORS.muted} />
                      <Text style={s.infoTexte}>{d.budget}</Text>
                    </View>
                  )}
                </View>
                <View style={s.client}>
                  <View style={s.avatar}>
                    <Text style={s.avatarTexte}>{(d.client?.prenom || '?').charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text style={s.clientNom} numberOfLines={1}>
                    {nomClient(d, langue)}
                  </Text>
                  {!d.contact_visible && (
                    <View style={s.masque}>
                      <Ionicons name="lock-closed" size={11} color={FORM_COLORS.warning} />
                      <Text style={s.masqueTexte}>{tr('Coordonnées masquées', 'Contact details hidden')}</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.muted} />
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  filtres: { gap: 8, paddingRight: 8 },
  filtre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: FORM_RADIUS.pill,
    borderWidth: 1,
    borderColor: FORM_COLORS.headerBorder,
  },
  filtreActif: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  filtreTexte: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  filtreTexteActif: { color: FORM_COLORS.primary },
  filtreBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: FORM_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtreBadgeTexte: { color: '#fff', fontSize: 10.5, fontWeight: '700' },
  chargement: { paddingVertical: 80, alignItems: 'center' },
  contenu: { padding: 16, paddingBottom: 40 },
  carte: {
    backgroundColor: '#FFFFFF',
    borderRadius: FORM_RADIUS.card,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  carteNouvelle: { borderColor: FORM_COLORS.accent, borderLeftWidth: 4 },
  carteHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { color: FORM_COLORS.muted, fontSize: 12 },
  titre: { color: FORM_COLORS.text, fontSize: 15.5, fontWeight: '700', marginTop: 10 },
  description: { color: FORM_COLORS.muted, fontSize: 13.5, lineHeight: 19, marginTop: 4 },
  infos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  infoTexte: { color: FORM_COLORS.label, fontSize: 12.5 },
  client: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: FORM_COLORS.divider,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: FORM_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexte: { color: FORM_COLORS.text, fontWeight: '700', fontSize: 12.5 },
  clientNom: { flex: 1, color: FORM_COLORS.text, fontWeight: '600', fontSize: 13.5 },
  masque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: FORM_COLORS.warningBg,
    borderRadius: FORM_RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  masqueTexte: { color: FORM_COLORS.warning, fontSize: 10.5, fontWeight: '700' },
  vide: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  videIcone: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  videTitre: { color: FORM_COLORS.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  videTexte: { color: FORM_COLORS.muted, fontSize: 13.5, lineHeight: 19, textAlign: 'center', marginTop: 6 },
});
