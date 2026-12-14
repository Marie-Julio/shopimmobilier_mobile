import BandeauQuota from '@/components/compte/BandeauQuota';
import GardeConnexion from '@/components/compte/GardeConnexion';
import { COULEURS_COMPTE, depuis, messageErreur, STATUTS_DEMANDE } from '@/components/compte/outils';
import { AvatarCompte, Carte, EtatVide, Pastille, PucesFiltre } from '@/components/compte/ui';
import { FORM_COLORS, FormButton, FormScreen } from '@/components/form';
import { rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, getMesDemandes } from '@/services/abonnements';
import type { DemandeClient, QuotaDemandes, StatutDemande } from '@/types/abonnement';
import type { PaginationMeta } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

type Filtre = 'toutes' | StatutDemande;

const FILTRES: { valeur: Filtre; fr: string; en: string }[] = [
  { valeur: 'toutes', fr: 'Toutes', en: 'All' },
  { valeur: 'nouvelle', fr: 'Envoyées', en: 'Sent' },
  { valeur: 'vue', fr: 'Vues', en: 'Seen' },
  { valeur: 'en_cours', fr: 'Acceptées', en: 'Accepted' },
  { valeur: 'terminee', fr: 'Terminées', en: 'Completed' },
  { valeur: 'refusee', fr: 'Refusées', en: 'Declined' },
  { valeur: 'annulee', fr: 'Annulées', en: 'Cancelled' },
];

function CarteDemande({ d }: { d: DemandeClient }) {
  const { tr, champ, locale } = useLangue();
  const statut = STATUTS_DEMANDE[d.statut] ?? STATUTS_DEMANDE.nouvelle;
  return (
    <Carte onPress={() => router.push(`/compte/demande/${d.id_demande}` as Href)} testID={`demande-${d.id_demande}`}>
      <View style={s.ligne}>
        <AvatarCompte nom={d.artisan?.nom_affiche || tr('Artisan', 'Tradesperson')} photo={d.artisan?.photo_profil} taille={40} />
        <View style={{ flex: 1 }}>
          <Text style={s.artisan} numberOfLines={1}>{d.artisan?.nom_affiche ?? tr('Artisan', 'Tradesperson')}</Text>
          <Text style={s.meta} numberOfLines={1}>
            {[champ(d.metier, 'nom'), depuis(d.created_at, locale)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Pastille libelle={statut.libelle} couleur={statut.couleur} fond={statut.fond} />
      </View>
      <Text style={s.titre} numberOfLines={2}>{d.titre}</Text>
      <Text style={s.description} numberOfLines={2}>{d.description}</Text>
      {d.reponse ? (
        <View style={s.reponse}>
          <Ionicons name="chatbubble-ellipses" size={14} color={COULEURS_COMPTE.succes} />
          <Text style={s.reponseTexte}>{tr('Réponse de l’artisan reçue', 'Reply received from the tradesperson')}</Text>
        </View>
      ) : null}
    </Carte>
  );
}

function ListeDemandes() {
  const { tr } = useLangue();
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [demandes, setDemandes] = useState<DemandeClient[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [quota, setQuota] = useState<QuotaDemandes | null>(null);
  const [chargement, setChargement] = useState(true);
  const [actualisation, setActualisation] = useState(false);
  const [plus, setPlus] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const requete = useRef(0);

  const charger = useCallback(async (page: number, f: Filtre) => {
    const id = ++requete.current;
    if (page > 1) setPlus(true);
    try {
      const res = await getMesDemandes({ page, statut: f === 'toutes' ? undefined : f });
      if (id !== requete.current) return;
      if (estOk(res)) {
        setErreur(null);
        setDemandes((prec) => (page === 1 ? res.data.data : [...prec, ...res.data.data.filter((d) => !prec.some((p) => p.id_demande === d.id_demande))]));
        setMeta(res.data.meta);
        setQuota(res.data.quota ?? null);
      } else {
        if (res.status === 401) rafraichirSession();
        setErreur(messageErreur(res, tr('Impossible de charger vos demandes.', 'Unable to load your requests.')));
      }
    } catch (e) {
      if (id === requete.current) {
        setErreur(messageErreur(e, tr('Impossible de charger vos demandes.', 'Unable to load your requests.')));
      }
    } finally {
      if (id === requete.current) {
        setChargement(false);
        setPlus(false);
      }
    }
  }, [tr]);

  useFocusEffect(
    useCallback(() => {
      charger(1, filtre);
    }, [charger, filtre])
  );

  const changerFiltre = (f: Filtre) => {
    setFiltre(f);
    setChargement(true);
    setDemandes([]);
  };

  const actualiser = async () => {
    setActualisation(true);
    await charger(1, filtre);
    setActualisation(false);
  };

  return (
    <FormScreen
      title={tr('Mes demandes de devis', 'My quote requests')}
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      variant="list"
      scroll={false}
      headerExtra={
        <PucesFiltre
          options={FILTRES.map((f) => ({ valeur: f.valeur, libelle: tr(f.fr, f.en) }))}
          valeur={filtre}
          onChange={changerFiltre}
        />
      }
    >
      {chargement ? (
        <ActivityIndicator size="large" color={COULEURS_COMPTE.primaire} style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={demandes}
          keyExtractor={(d) => String(d.id_demande)}
          renderItem={({ item }) => <CarteDemande d={item} />}
          contentContainerStyle={s.liste}
          ListHeaderComponent={<BandeauQuota quota={quota} />}
          ListEmptyComponent={
            erreur ? (
              <EtatVide
                icone="cloud-offline-outline"
                titre={tr('Chargement impossible', 'Unable to load')}
                texte={erreur}
                action={<FormButton title={tr('Réessayer', 'Try again')} onPress={() => charger(1, filtre)} />}
              />
            ) : (
              <EtatVide
                icone="document-text-outline"
                titre={
                  filtre === 'toutes'
                    ? tr('Aucune demande pour le moment', 'No requests yet')
                    : tr('Aucune demande dans cette catégorie', 'No requests in this category')
                }
                texte={tr(
                  'Trouvez un artisan et envoyez-lui une demande de devis en quelques secondes.',
                  'Find a tradesperson and send them a quote request in a few seconds.'
                )}
                action={
                  <FormButton
                    title={tr('Trouver un artisan', 'Find a tradesperson')}
                    icon="search"
                    onPress={() => router.push('/artisans' as Href)}
                  />
                }
              />
            )
          }
          ListFooterComponent={plus ? <ActivityIndicator color={COULEURS_COMPTE.primaire} style={{ marginVertical: 16 }} /> : null}
          onEndReached={() => {
            if (!plus && meta && meta.current_page < meta.last_page) charger(meta.current_page + 1, filtre);
          }}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} colors={[COULEURS_COMPTE.primaire]} tintColor={COULEURS_COMPTE.primaire} />}
          testID="liste-demandes"
        />
      )}
    </FormScreen>
  );
}

export default function MesDemandes() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Mes demandes de devis', 'My quote requests')}
      message={tr('Connectez-vous pour suivre vos demandes de devis.', 'Sign in to follow your quote requests.')}
    >
      <ListeDemandes />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  liste: { padding: 16, paddingBottom: 40 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  artisan: { fontSize: 14.5, fontWeight: '700', color: FORM_COLORS.text },
  meta: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 1 },
  titre: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text, marginTop: 12 },
  description: { fontSize: 13, color: FORM_COLORS.label, marginTop: 4, lineHeight: 18 },
  reponse: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  reponseTexte: { fontSize: 12.5, fontWeight: '700', color: COULEURS_COMPTE.succes },
});
