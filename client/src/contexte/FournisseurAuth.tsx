// Composant qui détient l'état de connexion et le fournit à toute l'application.
import { useEffect, useState, type ReactNode } from "react";
import { apiAuth, jeton } from "../services/api";
import type { Membre } from "../types";
import { AuthContexte } from "./AuthContexte";

export function FournisseurAuth({ children }: { children: ReactNode }) {
  const [membre, setMembre] = useState<Membre | null>(null);
  // S'il y a un jeton enregistré, il faut d'abord le vérifier auprès de l'API.
  const [chargement, setChargement] = useState(() => jeton.lire() !== null);

  // Au démarrage : le jeton enregistré est-il encore valide ?
  useEffect(() => {
    if (!jeton.lire()) return;
    apiAuth
      .moi()
      .then(({ membre }) => setMembre(membre))
      .catch(() => jeton.effacer()) // expiré ou invalide : on l'oublie
      .finally(() => setChargement(false));
  }, []);

  async function connexion(email: string, motDePasse: string) {
    const reponse = await apiAuth.connexion(email, motDePasse);
    jeton.enregistrer(reponse.jeton);
    setMembre(reponse.membre);
  }

  function deconnexion() {
    jeton.effacer();
    setMembre(null);
  }

  return (
    <AuthContexte value={{ membre, chargement, connexion, deconnexion }}>
      {children}
    </AuthContexte>
  );
}
