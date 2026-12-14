import {
  FormAlert,
  FormButton,
  FormChips,
  FormField,
  FormFooter,
  FormInput,
  FormScreen,
  FormSection,
} from '@/components/form';
import useDjamabizzGuard, { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { getResource, postResource } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Tr = (fr: string, en: string) => string;

const formatMontant = (m: number, locale = 'fr-FR') => new Intl.NumberFormat(locale).format(Math.round(m || 0));

// Les valeurs sont envoyées telles quelles à l'API : seuls les libellés sont traduits.
const operateurs = (tr: Tr) => [
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'mtn_momo', label: 'MTN MoMo' },
  { value: 'moov_money', label: 'Moov Money' },
  { value: 'autre', label: tr('Autre', 'Other') },
];

export default function Wallet() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const router = useRouter();
  const { tr, locale } = useLangue();
  const onglets = useEspaceOngletsDjamabizz();
  const [idAgent, setIdAgent] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [wallet, setWallet] = useState<any>(null);
  const [gains, setGains] = useState<any[]>([]);
  const [retraits, setRetraits] = useState<any[]>([]);

  // Formulaire de demande de retrait, affiché en plein écran par-dessus le portefeuille.
  const [showModal, setShowModal] = useState(false);
  const [montant, setMontant] = useState('');
  const [operateur, setOperateur] = useState('orange_money');
  const [numero, setNumero] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Le champ actif du formulaire de retrait remonte au-dessus du clavier.
  const clavier = useFormulaireClavier(['montant', 'numero']);

  // Montants au format de la langue choisie (1 500 000 / 1,500,000).
  const fmt = (m: number) => formatMontant(m, locale);
  const listeOperateurs = operateurs(tr);
  const libelleOperateur = (valeur: string) => listeOperateurs.find((o) => o.value === valeur)?.label ?? valeur;

  // Bouton « retour » d'Android : referme le formulaire de retrait.
  useFocusEffect(
    useCallback(() => {
      if (!showModal) return undefined;
      const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
        setShowModal(false);
        return true;
      });
      return () => abonnement.remove();
    }, [showModal])
  );

  const init = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/djamabizz?view=login');
        return;
      }
      const decoded: any = jwtDecode(token);
      const agentRes = await getResource(`/agents-utilisateur/${decoded.id_utilisateur}`);
      const agentId = agentRes.data.id_agent;
      setIdAgent(agentId);
      await fetchAll(agentId);
    } catch (error) {
      console.error('Erreur init wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAll = async (agentId: number) => {
    try {
      const [walletRes, gainsRes, retraitsRes] = await Promise.all([
        getResource(`/djamabizz/portefeuille/${agentId}`),
        getResource(`/djamabizz/gains/${agentId}`),
        getResource(`/djamabizz/retraits/${agentId}`),
      ]);
      if (walletRes?.data?.data) setWallet(walletRes.data.data);
      if (gainsRes?.data?.data) setGains(gainsRes.data.data);
      if (retraitsRes?.data?.data) setRetraits(retraitsRes.data.data);

      if (numero === '' && wallet?.numero_mobile_money) {
        setNumero(wallet.numero_mobile_money);
      }
    } catch (error) {
      console.error('Erreur chargement portefeuille:', error);
    }
  };

  useEffect(() => { init(); }, []);

  const onRefresh = async () => {
    if (!idAgent) return;
    setRefreshing(true);
    await fetchAll(idAgent);
    setRefreshing(false);
  };

  const ouvrirDemande = () => {
    if (!wallet?.peut_retirer) {
      showAlert(
        tr('Solde insuffisant', 'Insufficient balance'),
        tr(
          `Vous devez avoir au moins ${fmt(wallet?.montant_min_retrait)} ${wallet?.devise} pour demander un retrait.`,
          `You need at least ${fmt(wallet?.montant_min_retrait)} ${wallet?.devise} to request a withdrawal.`
        )
      );
      return;
    }
    setMontant(String(wallet?.solde || ''));
    setShowModal(true);
  };

  const soumettreDemande = async () => {
    const montantNum = parseFloat(montant);
    if (!montantNum || montantNum <= 0) {
      showAlert(tr('Montant invalide', 'Invalid amount'), tr('Merci de saisir un montant valide.', 'Please enter a valid amount.'));
      return;
    }
    if (!numero) {
      showAlert(
        tr('Numéro requis', 'Number required'),
        tr('Merci de renseigner votre numéro mobile money.', 'Please enter your mobile money number.')
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await postResource('/djamabizz/retraits', {
        id_agent: idAgent,
        montant: montantNum,
        operateur_mobile_money: operateur,
        numero_mobile_money: numero,
      });
      if (res?.data?.error === 0) {
        showAlert(
          tr('Demande envoyée', 'Request sent'),
          tr('Votre demande de retrait est en attente de validation.', 'Your withdrawal request is awaiting approval.')
        );
        setShowModal(false);
        if (idAgent) fetchAll(idAgent);
      } else {
        showAlert(tr('Erreur', 'Error'), res?.data?.message || tr("Impossible d'envoyer la demande.", 'Unable to send the request.'));
      }
    } catch (error: any) {
      showAlert(
        tr('Erreur', 'Error'),
        error?.response?.data?.message || tr("Impossible d'envoyer la demande.", 'Unable to send the request.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ── Formulaire de demande de retrait ─────────────────────────────────────
  if (showModal) {
    return (
      <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
        <FormScreen
          title={tr('Demande de retrait', 'Withdrawal request')}
          subtitle={wallet ? tr(`Solde disponible : ${fmt(wallet.solde)} ${wallet.devise}`, `Available balance: ${fmt(wallet.solde)} ${wallet.devise}`) : undefined}
          leftIcon="close"
          onLeftPress={() => setShowModal(false)}
          variant="espace"
          scrollViewProps={clavier.propsScrollView}
          footer={
            <>
              <FormFooter>
                <FormButton
                  title={tr('Annuler', 'Cancel')}
                  variant="secondary"
                  onPress={() => setShowModal(false)}
                  disabled={submitting}
                  style={{ flex: 1 }}
                />
                <FormButton
                  title={tr('Envoyer la demande', 'Send request')}
                  icon="cash-outline"
                  onPress={soumettreDemande}
                  loading={submitting}
                  style={{ flex: 1.6 }}
                />
              </FormFooter>
              <View style={{ height: onglets.espaceBas }} />
            </>
          }
        >
          <FormSection title={tr('Montant', 'Amount')}>
            <FormField label={tr(`Montant (${wallet?.devise})`, `Amount (${wallet?.devise})`)}>
              <FormInput
                {...clavier.champ('montant')}
                keyboardType="numeric"
                value={montant}
                onChangeText={setMontant}
                placeholder={tr('Montant à retirer', 'Amount to withdraw')}
                suffix={wallet?.devise}
              />
            </FormField>
          </FormSection>

          <FormSection title="Mobile money" divider={false}>
            <FormField label={tr('Opérateur mobile money', 'Mobile money operator')}>
              <FormChips options={listeOperateurs} values={[operateur]} onToggle={setOperateur} />
            </FormField>

            <FormField label={tr('Numéro mobile money', 'Mobile money number')}>
              <FormInput
                {...clavier.champ('numero')}
                keyboardType="phone-pad"
                value={numero}
                onChangeText={setNumero}
                placeholder={tr('ex : 620 00 00 00', 'e.g. 620 00 00 00')}
                leftIcon="call-outline"
              />
            </FormField>
          </FormSection>

          {wallet && (
            <FormAlert
              type="info"
              message={tr(
                `Retrait possible à partir de ${fmt(wallet.montant_min_retrait)} ${wallet.devise} (frais : ${fmt(wallet.frais_retrait)} ${wallet.devise}).`,
                `Withdrawals available from ${fmt(wallet.montant_min_retrait)} ${wallet.devise} (fee: ${fmt(wallet.frais_retrait)} ${wallet.devise}).`
              )}
            />
          )}

          {clavier.espaceClavier}
        </FormScreen>
      </View>
    );
  }

  // En-tête bleu de FormScreen (comme le reste de l'app), contenu sur le fond bleu clair de l'espace.
  return (
    <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
      <FormScreen
        title={tr('Mon portefeuille', 'My wallet')}
        leftIcon="back"
        fallbackHref="/djamabizz/dashboard"
        variant="espace"
        refreshControl={loading ? undefined : <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentStyle={s.contenu}
      >
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#065483" />
            <Text style={{ marginTop: 12, color: '#64748b' }}>{tr('Chargement du portefeuille...', 'Loading wallet...')}</Text>
          </View>
        ) : (
          <>
            <View style={s.balanceCard}>
              <Text style={s.balanceLabel}>{tr('Solde disponible', 'Available balance')}</Text>
              <Text style={s.balanceAmount}>
                {wallet ? `${fmt(wallet.solde)} ${wallet.devise}` : '-'}
              </Text>
              <View style={s.balanceRow}>
                <View style={s.balanceCol}>
                  <Text style={s.balanceColLabel}>{tr('Total gagné', 'Total earned')}</Text>
                  <Text style={s.balanceColValue}>{wallet ? fmt(wallet.total_gagne) : '-'}</Text>
                </View>
                <View style={s.balanceCol}>
                  <Text style={s.balanceColLabel}>{tr('Déjà retiré', 'Already withdrawn')}</Text>
                  <Text style={s.balanceColValue}>{wallet ? fmt(wallet.total_retire) : '-'}</Text>
                </View>
              </View>

              <TouchableOpacity style={s.withdrawBtn} onPress={ouvrirDemande}>
                <Ionicons name="cash-outline" size={18} color="#065483" />
                <Text style={s.withdrawBtnText}>{tr('Demander un retrait', 'Request a withdrawal')}</Text>
              </TouchableOpacity>

              {wallet && (
                <Text style={s.helperText}>
                  {tr(
                    `Retrait possible à partir de ${fmt(wallet.montant_min_retrait)} ${wallet.devise} (frais : ${fmt(wallet.frais_retrait)} ${wallet.devise}). Les récompenses sont attribuées par l'administration selon vos notes, les avis de vos clients et vos publications.`,
                    `Withdrawals available from ${fmt(wallet.montant_min_retrait)} ${wallet.devise} (fee: ${fmt(wallet.frais_retrait)} ${wallet.devise}). Rewards are granted by the administration based on your ratings, your clients' reviews and your listings.`
                  )}
                </Text>
              )}
            </View>

            <Text style={s.sectionTitle}>{tr('Mes demandes de retrait', 'My withdrawal requests')}</Text>
            {retraits.length === 0 ? (
              <Text style={s.emptyText}>{tr("Aucune demande de retrait pour l'instant.", 'No withdrawal requests yet.')}</Text>
            ) : (
              <FlatList
                data={retraits}
                keyExtractor={(item) => String(item.id)}
                scrollEnabled={false}
                renderItem={({ item }) => (
                  <View style={s.rowCard}>
                    <View>
                      <Text style={s.rowTitle}>{fmt(item.montant_net)} {wallet?.devise}</Text>
                      <Text style={s.rowSub}>{libelleOperateur(item.operateur_mobile_money)} · {item.numero_mobile_money}</Text>
                    </View>
                    <View style={[s.badge, badgeStyle(item.statut)]}>
                      <Text style={s.badgeText}>{statutLabel(item.statut, tr)}</Text>
                    </View>
                  </View>
                )}
              />
            )}

            <Text style={s.sectionTitle}>{tr('Mes récompenses', 'My rewards')}</Text>
            {gains.length === 0 ? (
              <Text style={s.emptyText}>
                {tr(
                  "Aucune récompense pour l'instant. Publiez des biens de qualité et soignez vos clients pour être récompensé !",
                  'No rewards yet. Publish quality properties and take good care of your clients to be rewarded!'
                )}
              </Text>
            ) : (
              <FlatList
                data={gains}
                keyExtractor={(item) => String(item.id)}
                scrollEnabled={false}
                renderItem={({ item }) => (
                  <View style={s.rowCard}>
                    <View style={{ flexShrink: 1 }}>
                      {item.type === 'recompense' ? (
                        <>
                          <Text style={s.rowTitle}>{tr('Récompense', 'Reward')}</Text>
                          <Text style={s.rowSub}>{item.motif}</Text>
                        </>
                      ) : (
                        <>
                          <Text style={s.rowTitle} numberOfLines={1}>{item.propriete?.titre || tr('Bien publié', 'Published property')}</Text>
                          <Text style={s.rowSub}>{item.propriete?.reference}</Text>
                        </>
                      )}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.rowTitle}>+{fmt(item.montant)}</Text>
                      <View style={[s.badge, item.statut === 'credite' ? badgeStyle('paye') : badgeStyle('en_attente')]}>
                        <Text style={s.badgeText}>{item.statut === 'credite' ? tr('Crédité', 'Credited') : tr('En attente', 'Pending')}</Text>
                      </View>
                    </View>
                  </View>
                )}
              />
            )}
          </>
        )}

        {/* Le contenu reste au-dessus de la barre d'onglets flottante. */}
        <View style={{ height: onglets.espaceContenu }} />
      </FormScreen>
    </View>
  );
}

function statutLabel(statut: string, tr: Tr) {
  switch (statut) {
    case 'en_attente': return tr('En attente', 'Pending');
    case 'approuve': return tr('Approuvé', 'Approved');
    case 'paye': return tr('Payé', 'Paid');
    case 'rejete': return tr('Rejeté', 'Rejected');
    default: return statut;
  }
}

function badgeStyle(statut: string) {
  switch (statut) {
    case 'paye': return { backgroundColor: '#dcfce7' };
    case 'approuve': return { backgroundColor: '#dbeafe' };
    case 'rejete': return { backgroundColor: '#fee2e2' };
    default: return { backgroundColor: '#fef9c3' };
  }
}

const s = StyleSheet.create({
  // Les cartes gèrent leurs propres marges (16) : pas de marge intérieure supplémentaire.
  contenu: { paddingHorizontal: 0, paddingTop: 0 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
  balanceCard: {
    backgroundColor: '#065483', margin: 16, borderRadius: 20, padding: 20,
  },
  balanceLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  balanceAmount: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 4 },
  balanceRow: { flexDirection: 'row', gap: 24, marginTop: 16 },
  balanceCol: {},
  balanceColLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12 },
  balanceColValue: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 2 },
  withdrawBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, marginTop: 18,
  },
  withdrawBtnText: { color: '#065483', fontWeight: '800', fontSize: 15 },
  helperText: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, marginTop: 12, lineHeight: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginHorizontal: 16, marginTop: 8, marginBottom: 10 },
  emptyText: { color: '#94a3b8', marginHorizontal: 16, marginBottom: 16, fontSize: 13 },
  rowCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  rowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginTop: 4 },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#0f172a' },
});
