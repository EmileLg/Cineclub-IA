// Client API : le SEUL endroit du frontend qui appelle le serveur.
// Il ajoute le jeton JWT, envoie/reçoit du JSON et transforme les erreurs.
import type { Membre } from "../types";

const CLE_JETON = "cineclub.jeton";

export const jeton = {
  lire: () => localStorage.getItem(CLE_JETON),
  enregistrer: (valeur: string) => localStorage.setItem(CLE_JETON, valeur),
  effacer: () => localStorage.removeItem(CLE_JETON),
};

// Erreur renvoyée par l'API, avec son code HTTP (401, 403, 400…).
export class ErreurApi extends Error {
  readonly statut: number;

  constructor(statut: number, message: string) {
    super(message);
    this.statut = statut;
  }
}

async function requete<T>(chemin: string, methode = "GET", corps?: unknown): Promise<T> {
  const entetes: Record<string, string> = {};
  if (corps !== undefined) entetes["Content-Type"] = "application/json";
  const j = jeton.lire();
  if (j) entetes.Authorization = `Bearer ${j}`;

  let reponse: Response;
  try {
    // Adresse relative : en local, le proxy de Vite la transmet à l'API ;
    // en production, Vercel la redirige vers l'API.
    reponse = await fetch(`/api${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    throw new ErreurApi(0, "Serveur injoignable, vérifiez votre connexion");
  }

  const donnees = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    throw new ErreurApi(reponse.status, donnees?.erreur ?? "Erreur inattendue");
  }
  return donnees as T;
}

// ---------- Authentification ----------

export const apiAuth = {
  connexion: (email: string, motDePasse: string) =>
    requete<{ jeton: string; membre: Membre }>("/auth/connexion", "POST", { email, motDePasse }),
  moi: () => requete<{ membre: Membre }>("/auth/moi"),
};
