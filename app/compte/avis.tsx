import GardeConnexion from '@/components/compte/GardeConnexion';
import { COULEURS_COMPTE, depuis, messageErreur } from '@/components/compte/outils';
import { AvatarCompte, Carte, EtatVide, Pastille } from '@/components/compte/ui';
import { FORM_COLORS, FormButton, FormScreen } from '@/components/form';
import { rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, getMesAvis } from '@/services/abonnements';
import type { MonAvis } from '@/types/abonnement';
import type { PaginationMeta } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

const STATUTS_AVIS: Record<string, { fr: string; en: string; couleur: string; fond: string }> = {
  signale: { fr: 'Signalé', en: 'Reported', couleur: COULEURS_COMPTE.attente, fond: COULEURS_COMPTE.attentePale },
  masque: { fr: 'Masqué', en: 'Hidden', couleur: COULEURS_COMPTE.gris, fond: COULEURS_COMPTE.grisPale },
  en_attente: { fr: 'En attente', en: 'Pending', couleur: COULEURS_COMPTE.attente, fond: COULEURS_COMPTE.attentePale },
};

function Etoiles({ note }: { note: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={i <= Math.round(note) ? 'star' : 'star-outline'} size={14} color={COULEURS_COMPTE.accent} />
      ))}
    </View>
  );
}

function CarteAvis({ a }: { a: MonAvis }) {
  const { tr, locale } = useLangue();
  const statut = a.statut ? STATUTS_AVIS[a.statut] : undefined;
  const ouvrir = () => {
    if (a.type === 'artisan') router.push(`/artisans/${a.cible?.slug || a.cible?.id}` as Href);
    else if (a.cible?.id) router.push(`/agent/${a.cible.id}` as Href);
  };
  return (
    <Carte onPress={ouvrir} testID={`mon-avis-${a.type}-${a.id}`}>
      <View style={s.ligne}>
        <AvatarCompte nom={a.cible?.nom || '?'} photo={a.cible?.photo} taille={42} />
        <View style={{ flex: 1 }}>
          <Text style={s.cible} numberOfLines={1}>{a.cible?.nom}</Text>
          <Text style={s.meta}>
            {a.type === 'artisan' ? tr('Artisan', 'Tradesperson') : tr('Agent immobilier', 'Real estate agent')} ·{' '}
            {depuis(a.created_at, locale)}
          </Text>
        </View>
        <Etoiles note={a.note} />
      </View>
      <Text style={s.commentaire}>{a.commentaire}</Text>
      {statut ? (
        <View style={{ marginTop: 8 }}>
          <Pastille libelle={tr(statut.fr, statut.en)} couleur={statut.couleur} fond={statut.fond} />
        </View>
      ) : null}
      {a.reponse ? (
        <View style={s.reponse}>
          <View style={s.reponseEntete}>
            <Ionicons name="return-down-forward" size={14} color={COULEURS_COMPTE.primaire} />
            <Text style={s.reponseTitre}>
              {a.type === 'artisan'
                ? tr('Réponse de l’artisan', 'Reply from the tradesperson')
                : tr('Réponse de l’agent', 'Reply from the agent')}
            </Text>
          </View>
          <Text style={s.reponseTexte}>{a.reponse}</Text>
        </View>
      ) : null}
    </Carte>
  );
}

function ListeAvis() {
  const { tr } = useLangue();
  const [avis, setAvis] = useState<MonAvis[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [chargement, setChargement] = useState(true);
  const [plus, setPlus] = useState(false);
  const [actualisation, setActualisation] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const requete = useRef(0);

  const charger = useCallback(async (page: number) => {
    const id = ++requete.current;
    if (page > 1) setPlus(true);
    try {
      const res = await getMesAvis(page);
      if (id !== requete.current) return;
      if (estOk(res)) {
        setErreur(null);
        setAvis((prec) => (page === 1 ? res.data.data : [...prec, ...res.data.data]));
        setMeta(res.data.meta);
      } else {
        if (res.status === 401) rafraichirSession();
        setErreur(messageErreur(res, tr('Impossible de charger vos avis.', 'Unable to load your reviews.')));
      }
    } catch (e) {
      if (id === requete.current) {
        setErreur(messageErreur(e, tr('Impossible de charger vos avis.', 'Unable to load your reviews.')));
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
      charger(1);
    }, [charger])
  );

  const actualiser = async () => {
    setActualisation(true);
    await charger(1);
    setActualisation(false);
  };

  return (
    <FormScreen
      title={tr('Mes avis', 'My reviews')}
      subtitle={
        meta
          ? tr(`${meta.total} avis publiés`, `${meta.total} review${meta.total > 1 ? 's' : ''} published`)
          : undefined
      }
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      variant="list"
      scroll={false}
    >
      {chargement ? (
        <ActivityIndicator size="large" color={COULEURS_COMPTE.primaire} style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={avis}
          keyExtractor={(a) => `${a.type}-${a.id}`}
          renderItem={({ item }) => <CarteAvis a={item} />}
          contentContainerStyle={s.liste}
          ListEmptyComponent={
            erreur ? (
              <EtatVide
                icone="cloud-offline-outline"
                titre={tr('Chargement impossible', 'Unable to load')}
                texte={erreur}
                action={<FormButton title={tr('Réessayer', 'Try again')} onPress={() => charger(1)} />}
              />
            ) : (
              <EtatVide
                icone="star-outline"
                titre={tr('Aucun avis pour le moment', 'No reviews yet')}
                texte={tr(
                  'Après une prestation, notez l’artisan ou l’agent depuis sa fiche : votre avis aide toute la communauté.',
                  'After a job, rate the tradesperson or agent from their profile: your review helps the whole community.'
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
            if (!plus && meta && meta.current_page < meta.last_page) charger(meta.current_page + 1);
          }}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} colors={[COULEURS_COMPTE.primaire]} tintColor={COULEURS_COMPTE.primaire} />}
          testID="liste-avis"
        />
      )}
    </FormScreen>
  );
}

export default function MesAvis() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Mes avis', 'My reviews')}
      message={tr('Connectez-vous pour retrouver les avis que vous avez publiés.', 'Sign in to find the reviews you have published.')}
    >
      <ListeAvis />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  liste: { padding: 16, paddingBottom: 40 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cible: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
  meta: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 1 },
  commentaire: { fontSize: 13.5, color: FORM_COLORS.label, marginTop: 10, lineHeight: 19 },
  reponse: { marginTop: 10, backgroundColor: COULEURS_COMPTE.primairePale, borderRadius: 10, padding: 10 },
  reponseEntete: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  reponseTitre: { fontSize: 12.5, fontWeight: '700', color: COULEURS_COMPTE.primaire },
  reponseTexte: { fontSize: 13, color: FORM_COLORS.text, lineHeight: 18 },
});
