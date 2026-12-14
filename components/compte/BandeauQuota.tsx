import { pluriel } from '@/components/compte/outils';
import { FormAlert, FormButton } from '@/components/form';
import { useLangue } from '@/i18n';
import type { QuotaDemandes } from '@/types/abonnement';
import { router, type Href } from 'expo-router';

/** Situation du quota de demandes de devis du client (gratuites restantes / abonnement). */
export default function BandeauQuota({ quota, masquerAction }: { quota: QuotaDemandes | null; masquerAction?: boolean }) {
  const { tr } = useLangue();
  if (!quota) return null;
  if (quota.abonnement_actif) {
    return (
      <FormAlert
        type="success"
        title={tr('Abonnement client actif', 'Client subscription active')}
        message={tr('Vos demandes de devis sont illimitées.', 'Your quote requests are unlimited.')}
      />
    );
  }
  if (quota.restantes > 0) {
    const restantes = tr(
      `${pluriel(quota.restantes, 'demande gratuite', 'demandes gratuites')} restante${quota.restantes > 1 ? 's' : ''}`,
      `${pluriel(quota.restantes, 'free request')} left`
    );
    const utilisees = tr(
      `Vous avez utilisé ${quota.utilisees} demande${quota.utilisees > 1 ? 's' : ''} sur ${quota.gratuites} offerte${quota.gratuites > 1 ? 's' : ''}${quota.periode === 'mensuel' ? ' ce mois-ci' : ''}.`,
      `You have used ${quota.utilisees} of your ${pluriel(quota.gratuites, 'free request')}${quota.periode === 'mensuel' ? ' this month' : ''}.`
    );
    return <FormAlert type="info" title={restantes} message={utilisees} />;
  }
  return (
    <FormAlert
      type="warning"
      title={tr('Demandes gratuites épuisées', 'No free requests left')}
      message={tr(
        'Abonnez-vous pour continuer à envoyer des demandes de devis aux artisans.',
        'Subscribe to keep sending quote requests to tradespeople.'
      )}
      action={
        masquerAction ? undefined : (
          <FormButton
            title={tr('Voir les abonnements', 'View subscriptions')}
            size="small"
            variant="accent"
            onPress={() => router.push('/compte/abonnement' as Href)}
          />
        )
      }
    />
  );
}
