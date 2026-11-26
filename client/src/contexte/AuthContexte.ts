// Contexte d'authentification : rend le membre connecté accessible
// à n'importe quel composant via le hook useAuth().
import { createContext, useContext } from "react";
import type { Membre } from "../types";

export interface ValeurAuth {
  membre: Membre | null; // null = personne n'est connecté
  chargement: boolean; // true pendant la vérification du jeton au démarrage
  connexion: (email: string, motDePasse: string) => Promise<void>;
  deconnexion: () => void;
}

export const AuthContexte = createContext<ValeurAuth | null>(null);

export function useAuth(): ValeurAuth {
  const valeur = useContext(AuthContexte);
  if (!valeur) throw new Error("useAuth doit être utilisé dans <FournisseurAuth>");
  return valeur;
}
