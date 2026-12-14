import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { FormScreen } from '@/components/form';
import { useSession } from '@/hooks/useSession';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';

/**
 * Affiche `children` seulement si un utilisateur est connecté ; sinon un
 * écran « Connexion requise » (même en-tête que l'écran protégé).
 */
export default function GardeConnexion({ titre, message, children }: { titre: string; message?: string; children: ReactNode }) {
  const { chargement, estConnecte } = useSession();
  if (chargement) {
    return (
      <FormScreen title={titre} leftIcon="back" fallbackHref={'/compte' as Href} variant="list" loading>
        {null}
      </FormScreen>
    );
  }
  if (!estConnecte) {
    return (
      <FormScreen title={titre} leftIcon="back" fallbackHref={'/compte' as Href} variant="list">
        <ConnexionRequise message={message} />
      </FormScreen>
    );
  }
  return <>{children}</>;
}
