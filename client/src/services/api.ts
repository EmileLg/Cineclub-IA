// Client API : le SEUL endroit du frontend qui appelle le serveur.
// Il ajoute le jeton JWT, envoie/reçoit du JSON et transforme les erreurs.
import type { Avis, Film, FilmRecommande, Membre, MessageChat, ResumeConversation, Seance } from "../types";

const CLE_JETON = "cineclub.jeton";

export const jeton = {
  lire: () => localStorage.getItem(CLE_JETON),
  enregistrer: (valeur: string) => localStorage.setItem(CLE_JETON, valeur),
  effacer: () => localStorage.removeItem(CLE_JETON),
};

// Erreur renvoyée par l'API, avec son code HTTP (401, 403, 409…).
export class ErreurApi extends Error {
  readonly statut: number;

  constructor(statut: number, message: string) {
    super(message);
    this.statut = statut;
  }
}

function entetes(avecCorps: boolean): Record<string, string> {
  const resultat: Record<string, string> = {};
  if (avecCorps) resultat["Content-Type"] = "application/json";
  const j = jeton.lire();
  if (j) resultat.Authorization = `Bearer ${j}`;
  return resultat;
}

async function envoyer(chemin: string, methode: string, corps?: unknown): Promise<Response> {
  try {
    // Adresse relative : en local, le proxy de Vite la transmet à l'API ;
    // en production, Vercel la redirige vers le projet de l'API.
    return await fetch(`/api${chemin}`, {
      method: methode,
      headers: entetes(corps !== undefined),
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    throw new ErreurApi(0, "Serveur injoignable, vérifiez votre connexion");
  }
}

async function erreurDepuis(reponse: Response): Promise<ErreurApi> {
  const donnees = await reponse.json().catch(() => null);
  return new ErreurApi(reponse.status, donnees?.erreur ?? "Erreur inattendue");
}

async function requete<T>(chemin: string, methode = "GET", corps?: unknown): Promise<T> {
  const reponse = await envoyer(chemin, methode, corps);
  if (!reponse.ok) throw await erreurDepuis(reponse);
  if (reponse.status === 204) return undefined as T; // pas de contenu (suppression)
  return (await reponse.json()) as T;
}

// ---------- Authentification ----------

export const apiAuth = {
  connexion: (email: string, motDePasse: string) =>
    requete<{ jeton: string; membre: Membre }>("/auth/connexion", "POST", { email, motDePasse }),
  moi: () => requete<{ membre: Membre }>("/auth/moi"),
};

// ---------- Films ----------

export const apiFilms = {
  rechercher: (q: string) =>
    requete<{ films: Film[] }>(`/films/recherche?q=${encodeURIComponent(q)}`).then((r) => r.films),
};

// ---------- Profil (watchlist et avis) ----------

export const apiProfil = {
  watchlist: () => requete<{ films: Film[] }>("/profil/watchlist").then((r) => r.films),
  ajouterWatchlist: (tmdbId: number) => requete("/profil/watchlist", "POST", { tmdbId }),
  retirerWatchlist: (tmdbId: number) => requete(`/profil/watchlist/${tmdbId}`, "DELETE"),
  avis: () => requete<{ avis: Avis[] }>("/profil/avis").then((r) => r.avis),
  creerAvis: (tmdbId: number, note: number, commentaire: string) =>
    requete("/profil/avis", "POST", { tmdbId, note, commentaire }),
  modifierAvis: (tmdbId: number, note: number, commentaire: string) =>
    requete(`/profil/avis/${tmdbId}`, "PUT", { note, commentaire }),
  supprimerAvis: (tmdbId: number) => requete(`/profil/avis/${tmdbId}`, "DELETE"),
};

// ---------- Séances ----------

export const apiSeances = {
  lister: () => requete<{ seances: Seance[] }>("/seances").then((r) => r.seances),
  creer: (donnees: { date: string; dateLimiteVote: string; theme: string }) =>
    requete("/seances", "POST", donnees),
  proposer: (seanceId: number, tmdbId: number, argumentaire: string) =>
    requete(`/seances/${seanceId}/propositions`, "POST", { tmdbId, argumentaire }),
  voter: (seanceId: number, propositionId: number) =>
    requete(`/seances/${seanceId}/votes`, "POST", { propositionId }),
  cloturer: (seanceId: number) => requete(`/seances/${seanceId}/cloture`, "POST"),
};

// ---------- Chat ----------

export interface GestionnairesChat {
  surConversation: (conversationId: number) => void;
  surTexte: (morceau: string) => void;
  surFilms: (films: FilmRecommande[]) => void;
}

export const apiChat = {
  conversations: () =>
    requete<{ conversations: ResumeConversation[] }>("/chat/conversations").then((r) => r.conversations),
  conversation: (id: number) => requete<{ messages: MessageChat[] }>(`/chat/conversations/${id}`).then((r) => r.messages),
  supprimer: (id: number) => requete(`/chat/conversations/${id}`, "DELETE"),

  // Envoie un message et lit la réponse de l'agent au fur et à mesure (flux SSE).
  // Un événement SSE ressemble à :  event: texte\ndata: {"morceau":"Bon"}\n\n
  async envoyer(contenu: string, conversationId: number | null, g: GestionnairesChat): Promise<void> {
    const reponse = await envoyer("/chat/messages", "POST", { contenu, conversationId: conversationId ?? undefined });
    if (!reponse.ok || !reponse.body) throw await erreurDepuis(reponse);

    const lecteur = reponse.body.pipeThrough(new TextDecoderStream()).getReader();
    let tampon = "";
    for (;;) {
      const { value, done } = await lecteur.read();
      if (done) break;
      tampon += value;
      // Un événement complet se termine par une ligne vide.
      let fin: number;
      while ((fin = tampon.indexOf("\n\n")) !== -1) {
        const bloc = tampon.slice(0, fin);
        tampon = tampon.slice(fin + 2);
        const evenement = /^event: (.*)$/m.exec(bloc)?.[1];
        const donnees = JSON.parse(/^data: (.*)$/m.exec(bloc)?.[1] ?? "null");
        if (evenement === "conversation") g.surConversation(donnees.conversationId);
        if (evenement === "texte") g.surTexte(donnees.morceau);
        if (evenement === "films") g.surFilms(donnees.films);
        if (evenement === "erreur") throw new ErreurApi(503, donnees.message);
      }
    }
  },
};
