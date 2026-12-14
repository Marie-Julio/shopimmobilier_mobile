/**
 * Cartes des formules d'abonnement d'une cible (artisan / client / agent).
 *
 *   <PlanCards cible="client" onChoisir={(plan) => ...} />
 *   <PlanCards cible="artisan" plans={plans} planActifId={4} compact onChoisir={...} />
 *
 * Sans `plans`, les formules actives sont chargées (GET /plans-abonnement).
 * Affiche prix, prix barré + badge −X %, économie, avantages, « Populaire »
 * et période ; `compact` = lignes courtes sans la liste des avantages.
 */
import { COULEURS_COMPTE } from '@/components/compte/outils';
import { FORM_COLORS, FORM_RADIUS, FormButton } from '@/components/form';
import { useLangue } from '@/i18n';
import {
  avantagesPlan,
  dureeAbonnement,
  estOk,
  formatPrix,
  getPlans,
  libellePeriode,
  suffixePeriode,
} from '@/services/abonnements';
import type { CibleAbonnement, PlanAbonnement } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export interface PlanCardsProps {
  cible: CibleAbonnement;
  plans?: PlanAbonnement[];
  planActifId?: number | null;
  onChoisir: (plan: PlanAbonnement) => void;
  compact?: boolean;
}

const trier = (a: PlanAbonnement, b: PlanAbonnement) =>
  (a.ordre ?? 0) - (b.ordre ?? 0) || (a.duree_jours ?? 0) - (b.duree_jours ?? 0);

function Prix({ plan, grand }: { plan: PlanAbonnement; grand?: boolean }) {
  const { langue, locale } = useLangue();
  const reduction = Number(plan.taux_reduction) > 0 && Number(plan.prix_base) > Number(plan.prix);
  return (
    <View style={grand ? undefined : { alignItems: 'flex-end' }}>
      {reduction ? (
        <View style={s.barreLigne}>
          <Text style={s.prixBarre}>{formatPrix(plan.prix_base, plan.devise, locale)}</Text>
          <View style={s.reduction}>
            <Text style={s.reductionTexte}>−{Math.round(Number(plan.taux_reduction))} %</Text>
          </View>
        </View>
      ) : null}
      <View style={s.prixLigne}>
        <Text style={[s.prix, grand && s.prixGrand]}>{formatPrix(plan.prix, plan.devise, locale)}</Text>
        <Text style={s.suffixe}> {suffixePeriode(plan.periode, langue)}</Text>
      </View>
    </View>
  );
}

/** Erreur de chargement : message du serveur, sinon message local traduit à l'affichage. */
type ErreurChargement = { message?: string; reseau?: boolean };

export default function PlanCards({ cible, plans, planActifId, onChoisir, compact }: PlanCardsProps) {
  const { tr, langue, locale, champ } = useLangue();
  const [charges, setCharges] = useState<PlanAbonnement[] | null>(null);
  const [erreur, setErreur] = useState<ErreurChargement | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const res = await getPlans(cible);
      if (estOk(res) && Array.isArray(res.data.data)) setCharges(res.data.data);
      else setErreur({ message: (res.data as { message?: string } | undefined)?.message || undefined });
    } catch {
      setErreur({ reseau: true });
    }
  }, [cible]);

  const texteErreur = erreur
    ? erreur.message ||
      (erreur.reseau
        ? tr(
            'Connexion au serveur impossible. Vérifiez votre connexion internet.',
            'Unable to reach the server. Please check your internet connection.'
          )
        : tr('Impossible de charger les formules.', 'Unable to load the plans.'))
    : null;

  useEffect(() => {
    if (!plans) charger();
  }, [plans, charger]);

  const liste = useMemo(
    () => [...(plans ?? charges ?? [])].filter((p) => p.cible === cible && p.actif !== false).sort(trier),
    [plans, charges, cible]
  );

  if (!plans && charges === null) {
    return texteErreur ? (
      <View style={s.etat}>
        <Ionicons name="cloud-offline-outline" size={26} color={FORM_COLORS.muted} />
        <Text style={s.etatTexte}>{texteErreur}</Text>
        <FormButton title={tr('Réessayer', 'Try again')} size="small" variant="secondary" icon="refresh" onPress={charger} />
      </View>
    ) : (
      <View style={s.etat}>
        <ActivityIndicator color={COULEURS_COMPTE.primaire} />
      </View>
    );
  }

  if (liste.length === 0) {
    return (
      <View style={s.etat}>
        <Ionicons name="pricetags-outline" size={26} color={FORM_COLORS.muted} />
        <Text style={s.etatTexte}>{tr('Aucune formule n’est disponible pour le moment.', 'No plans are available at the moment.')}</Text>
      </View>
    );
  }

  if (compact) {
    return (
      <View style={{ gap: 10 }} testID={`plans-${cible}`}>
        {liste.map((plan) => {
          const actif = planActifId === plan.id_plan;
          const nom = champ(plan, 'nom');
          const economie = formatPrix(plan.economie, plan.devise, locale);
          return (
            <Pressable
              key={plan.id_plan}
              onPress={() => onChoisir(plan)}
              accessibilityRole="button"
              accessibilityLabel={`${nom}, ${formatPrix(plan.prix, plan.devise, locale)}`}
              style={({ pressed }) => [s.ligne, plan.populaire && s.lignePopulaire, actif && s.ligneActive, pressed && { opacity: 0.85 }]}
              testID={`plan-${plan.id_plan}`}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={s.nomLigne}>
                  <Text style={s.ligneNom} numberOfLines={1}>
                    {libellePeriode(plan.periode, langue) || nom}
                  </Text>
                  {plan.populaire ? (
                    <View style={s.populaireMini}>
                      <Text style={s.populaireMiniTexte}>{tr('Populaire', 'Popular')}</Text>
                    </View>
                  ) : null}
                  {actif ? <Ionicons name="checkmark-circle" size={16} color={COULEURS_COMPTE.succes} /> : null}
                </View>
                <Text style={s.ligneDetail}>
                  {dureeAbonnement(plan.duree_jours, langue)}
                  {Number(plan.economie) > 0 ? tr(` · économisez ${economie}`, ` · save ${economie}`) : ''}
                </Text>
              </View>
              <Prix plan={plan} />
              <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.muted} style={{ marginLeft: 6 }} />
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }} testID={`plans-${cible}`}>
      {liste.map((plan) => {
        const actif = planActifId === plan.id_plan;
        const description = champ(plan, 'description');
        const avantages = avantagesPlan(plan, langue);
        const economie = formatPrix(plan.economie, plan.devise, locale);
        return (
          <View key={plan.id_plan} style={[s.carte, plan.populaire && s.cartePopulaire, actif && s.carteActive]} testID={`plan-${plan.id_plan}`}>
            {plan.populaire ? (
              <View style={s.ruban}>
                <Ionicons name="flame" size={12} color="#fff" />
                <Text style={s.rubanTexte}>{tr('Populaire', 'Popular')}</Text>
              </View>
            ) : null}
            <View style={s.entete}>
              <View style={{ flex: 1 }}>
                <Text style={s.periode}>{(libellePeriode(plan.periode, langue) || plan.periode).toUpperCase()}</Text>
                <Text style={s.nom}>{champ(plan, 'nom')}</Text>
                <Text style={s.duree}>
                  <Ionicons name="time-outline" size={12} color={FORM_COLORS.muted} /> {dureeAbonnement(plan.duree_jours, langue)}
                </Text>
              </View>
              {actif ? (
                <View style={s.actif}>
                  <Ionicons name="checkmark-circle" size={13} color={COULEURS_COMPTE.succes} />
                  <Text style={s.actifTexte}>{tr('Votre formule', 'Your plan')}</Text>
                </View>
              ) : null}
            </View>

            <Prix plan={plan} grand />
            {Number(plan.economie) > 0 ? (
              <View style={s.economie}>
                <Ionicons name="pricetag" size={13} color={COULEURS_COMPTE.succes} />
                <Text style={s.economieTexte}>{tr(`Vous économisez ${economie}`, `You save ${economie}`)}</Text>
              </View>
            ) : null}

            {description ? <Text style={s.description}>{description}</Text> : null}

            {avantages.length ? (
              <View style={s.avantages}>
                {avantages.map((a, i) => (
                  <View key={`${plan.id_plan}-${i}`} style={s.avantage}>
                    <Ionicons name="checkmark-circle" size={16} color={COULEURS_COMPTE.succes} style={{ marginTop: 1 }} />
                    <Text style={s.avantageTexte}>{a}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <FormButton
              title={actif ? tr('Prolonger cette formule', 'Extend this plan') : tr('Choisir cette formule', 'Choose this plan')}
              variant={plan.populaire ? 'accent' : 'primary'}
              size="small"
              iconRight="arrow-forward"
              onPress={() => onChoisir(plan)}
              style={{ marginTop: 14 }}
              testID={`choisir-plan-${plan.id_plan}`}
            />
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  etat: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  etatTexte: { fontSize: 13.5, color: FORM_COLORS.muted, textAlign: 'center' },
  carte: {
    backgroundColor: '#fff',
    borderRadius: FORM_RADIUS.card,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    padding: 16,
    overflow: 'hidden',
  },
  cartePopulaire: { borderColor: COULEURS_COMPTE.accent, borderWidth: 1.5 },
  carteActive: { borderColor: COULEURS_COMPTE.succes, borderWidth: 1.5 },
  ruban: {
    position: 'absolute',
    top: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COULEURS_COMPTE.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomLeftRadius: 12,
  },
  rubanTexte: { color: '#fff', fontSize: 11, fontWeight: '800' },
  entete: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  periode: { fontSize: 11, fontWeight: '800', color: COULEURS_COMPTE.primaire, letterSpacing: 0.8 },
  nom: { fontSize: 17, fontWeight: '700', color: FORM_COLORS.text, marginTop: 2, paddingRight: 70 },
  duree: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 3 },
  actif: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COULEURS_COMPTE.succesPale,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: FORM_RADIUS.pill,
    marginTop: 18,
  },
  actifTexte: { fontSize: 11, fontWeight: '700', color: COULEURS_COMPTE.succes },
  barreLigne: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  prixBarre: { fontSize: 13, color: FORM_COLORS.muted, textDecorationLine: 'line-through' },
  reduction: { backgroundColor: COULEURS_COMPTE.dangerPale, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  reductionTexte: { fontSize: 11, fontWeight: '800', color: COULEURS_COMPTE.danger },
  prixLigne: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  prix: { fontSize: 16, fontWeight: '800', color: FORM_COLORS.text },
  prixGrand: { fontSize: 24, letterSpacing: -0.3 },
  suffixe: { fontSize: 12.5, color: FORM_COLORS.muted, fontWeight: '500' },
  economie: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  economieTexte: { fontSize: 12.5, fontWeight: '700', color: COULEURS_COMPTE.succes },
  description: { fontSize: 13, color: FORM_COLORS.label, marginTop: 10, lineHeight: 18 },
  avantages: { marginTop: 12, gap: 7 },
  avantage: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  avantageTexte: { flex: 1, fontSize: 13.5, color: FORM_COLORS.text, lineHeight: 19 },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.input,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  lignePopulaire: { borderColor: COULEURS_COMPTE.accent },
  ligneActive: { borderColor: COULEURS_COMPTE.succes, backgroundColor: COULEURS_COMPTE.succesPale },
  nomLigne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ligneNom: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text, flexShrink: 1 },
  ligneDetail: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 3 },
  populaireMini: { backgroundColor: COULEURS_COMPTE.accent, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  populaireMiniTexte: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
