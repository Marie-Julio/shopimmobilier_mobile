import GardeConnexion from '@/components/compte/GardeConnexion';
import { COULEURS_COMPTE, depuis, messageErreur, routeNotification } from '@/components/compte/outils';
import { EtatVide } from '@/components/compte/ui';
import { FORM_COLORS, FORM_RADIUS, FormButton, FormScreen } from '@/components/form';
import { rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, getNotifications, marquerNotificationLue, marquerToutLu } from '@/services/abonnements';
import type { NotificationApp } from '@/types/abonnement';
import type { PaginationMeta } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

type NomIcone = keyof typeof Ionicons.glyphMap;

const ICONES: Record<string, { icone: NomIcone; couleur: string }> = {
  abonnement_active: { icone: 'diamond', couleur: COULEURS_COMPTE.succes },
  abonnement_expire_bientot: { icone: 'time', couleur: COULEURS_COMPTE.attente },
  abonnement_expire: { icone: 'time', couleur: COULEURS_COMPTE.gris },
  paiement_echoue: { icone: 'card', couleur: COULEURS_COMPTE.danger },
  demande_nouvelle: { icone: 'document-text', couleur: COULEURS_COMPTE.primaire },
  demande_statut: { icone: 'chatbubble-ellipses', couleur: COULEURS_COMPTE.primaire },
  avis_nouveau: { icone: 'star', couleur: COULEURS_COMPTE.accent },
  propriete_nouvelle: { icone: 'home', couleur: COULEURS_COMPTE.primaire },
  favori_prix: { icone: 'heart', couleur: COULEURS_COMPTE.favori },
};

function iconeNotification(type: string): { icone: NomIcone; couleur: string } {
  if (ICONES[type]) return ICONES[type];
  if (type.startsWith('demande')) return ICONES.demande_statut;
  if (type.startsWith('abonnement')) return ICONES.abonnement_active;
  return { icone: 'notifications', couleur: COULEURS_COMPTE.primaire };
}

function ListeNotifications() {
  const { tr, locale } = useLangue();
  const [notifications, setNotifications] = useState<NotificationApp[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [nonLues, setNonLues] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [plus, setPlus] = useState(false);
  const [actualisation, setActualisation] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [toutLire, setToutLire] = useState(false);
  const requete = useRef(0);

  const charger = useCallback(async (page: number) => {
    const id = ++requete.current;
    if (page > 1) setPlus(true);
    try {
      const res = await getNotifications(page);
      if (id !== requete.current) return;
      if (estOk(res)) {
        setErreur(null);
        setNotifications((prec) => (page === 1 ? res.data.data : [...prec, ...res.data.data.filter((n) => !prec.some((p) => p.id === n.id))]));
        setMeta(res.data.meta);
        setNonLues(Number(res.data.non_lues) || 0);
      } else {
        if (res.status === 401) rafraichirSession();
        setErreur(messageErreur(res, tr('Impossible de charger vos notifications.', 'Unable to load your notifications.')));
      }
    } catch (e) {
      if (id === requete.current) {
        setErreur(messageErreur(e, tr('Impossible de charger vos notifications.', 'Unable to load your notifications.')));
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

  const marquerLue = (n: NotificationApp) => {
    if (n.lu) return;
    setNotifications((prec) => prec.map((x) => (x.id === n.id ? { ...x, lu: true, lu_at: new Date().toISOString() } : x)));
    setNonLues((v) => Math.max(0, v - 1));
    marquerNotificationLue(n.id).catch(() => {});
  };

  const ouvrir = (n: NotificationApp) => {
    marquerLue(n);
    const route = routeNotification(n.lien, n.donnees);
    if (route) router.push(route);
  };

  const toutMarquerLu = async () => {
    if (!nonLues || toutLire) return;
    setToutLire(true);
    try {
      const res = await marquerToutLu();
      if (estOk(res)) {
        setNotifications((prec) => prec.map((x) => (x.lu ? x : { ...x, lu: true, lu_at: new Date().toISOString() })));
        setNonLues(0);
      } else {
        showAlert(
          tr('Notifications', 'Notifications'),
          messageErreur(
            res,
            tr('Impossible de marquer les notifications comme lues.', 'Unable to mark the notifications as read.')
          )
        );
      }
    } catch (e) {
      showAlert(tr('Notifications', 'Notifications'), messageErreur(e));
    } finally {
      setToutLire(false);
    }
  };

  const rendu = ({ item: n }: { item: NotificationApp }) => {
    const { icone, couleur } = iconeNotification(n.type);
    const route = routeNotification(n.lien, n.donnees);
    return (
      <Pressable
        onPress={() => ouvrir(n)}
        style={({ pressed }) => [s.notif, !n.lu && s.notifNonLue, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel={`${n.lu ? '' : tr('Non lue. ', 'Unread. ')}${n.titre}. ${n.message}`}
        testID={`notification-${n.id}`}
      >
        <View style={[s.icone, { backgroundColor: `${couleur}1A` }]}>
          <Ionicons name={icone} size={18} color={couleur} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={s.enteteNotif}>
            <Text style={[s.titre, !n.lu && { fontWeight: '800' }]} numberOfLines={2}>
              {n.titre}
            </Text>
            {!n.lu ? <View style={s.point} /> : null}
          </View>
          <Text style={s.message}>{n.message}</Text>
          <View style={s.pied}>
            <Text style={s.date}>{depuis(n.created_at, locale)}</Text>
            {route ? (
              <View style={s.voir}>
                <Text style={s.voirTexte}>{tr('Voir', 'View')}</Text>
                <Ionicons name="chevron-forward" size={13} color={COULEURS_COMPTE.primaire} />
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <FormScreen
      title={tr('Notifications', 'Notifications')}
      subtitle={
        nonLues
          ? tr(`${nonLues} non lue${nonLues > 1 ? 's' : ''}`, `${nonLues} unread`)
          : tr('Tout est lu', 'All caught up')
      }
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      variant="list"
      scroll={false}
      rightIcon={nonLues ? 'checkmark-done-outline' : undefined}
      rightAccessibilityLabel={tr('Tout marquer comme lu', 'Mark all as read')}
      onRightPress={toutMarquerLu}
    >
      {chargement ? (
        <ActivityIndicator size="large" color={COULEURS_COMPTE.primaire} style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(n) => String(n.id)}
          renderItem={rendu}
          contentContainerStyle={s.liste}
          ListHeaderComponent={
            nonLues > 0 ? (
              <FormButton
                title={tr('Tout marquer comme lu', 'Mark all as read')}
                size="small"
                variant="secondary"
                icon="checkmark-done-outline"
                onPress={toutMarquerLu}
                loading={toutLire}
                style={{ alignSelf: 'flex-end', marginBottom: 12 }}
                testID="bouton-tout-lu"
              />
            ) : null
          }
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
                icone="notifications-off-outline"
                titre={tr('Aucune notification', 'No notifications')}
                texte={tr(
                  'Les réponses des artisans, vos paiements et les nouveautés apparaîtront ici.',
                  'Replies from tradespeople, your payments and news will appear here.'
                )}
              />
            )
          }
          ListFooterComponent={plus ? <ActivityIndicator color={COULEURS_COMPTE.primaire} style={{ marginVertical: 16 }} /> : null}
          onEndReached={() => {
            if (!plus && meta && meta.current_page < meta.last_page) charger(meta.current_page + 1);
          }}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} colors={[COULEURS_COMPTE.primaire]} tintColor={COULEURS_COMPTE.primaire} />}
          testID="liste-notifications"
        />
      )}
    </FormScreen>
  );
}

export default function Notifications() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Notifications', 'Notifications')}
      message={tr('Connectez-vous pour consulter vos notifications.', 'Sign in to view your notifications.')}
    >
      <ListeNotifications />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  liste: { padding: 16, paddingBottom: 40 },
  notif: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: FORM_RADIUS.card,
    padding: 14,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: FORM_COLORS.divider,
  },
  notifNonLue: { backgroundColor: '#F5FAFE', borderColor: '#B9D9EE' },
  icone: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  enteteNotif: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  titre: { flex: 1, fontSize: 14.5, fontWeight: '600', color: FORM_COLORS.text },
  point: { width: 9, height: 9, borderRadius: 5, backgroundColor: COULEURS_COMPTE.accent, marginTop: 5 },
  message: { fontSize: 13, color: FORM_COLORS.label, marginTop: 3, lineHeight: 18 },
  pied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  date: { fontSize: 11.5, color: FORM_COLORS.muted },
  voir: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  voirTexte: { fontSize: 12.5, fontWeight: '700', color: COULEURS_COMPTE.primaire },
});
