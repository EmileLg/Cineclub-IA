// Types partagés par le frontend (mêmes formes que les réponses de l'API).

export type Role = "MEMBRE" | "ANIMATEUR";

export interface Membre {
  id: number;
  pseudo: string;
  email: string;
  role: Role;
}

export interface Film {
  tmdbId: number;
  titre: string;
  annee: number | null;
  genres: string[];
  synopsis: string | null;
  urlAffiche: string | null;
}

// Film proposé par l'agent, avec la raison de son choix.
export interface FilmRecommande extends Film {
  justification: string;
}

// ---------- Chat ----------

export interface ResumeConversation {
  id: number;
  titre: string;
  dateCreation: string;
}

export interface MessageChat {
  id: number;
  role: "UTILISATEUR" | "AGENT";
  contenu: string;
  films: FilmRecommande[];
}

// ---------- Profil ----------

export interface Avis {
  id: number;
  note: number;
  commentaire: string | null;
  date: string;
  film: Film;
}

// ---------- Séances ----------

export interface Proposition {
  id: number;
  argumentaire: string | null;
  film: Film;
  proposeePar: string;
  nbVotes: number;
}

export interface Seance {
  id: number;
  date: string;
  theme: string | null;
  dateLimiteVote: string;
  statut: "OUVERTE" | "CLOTUREE";
  ouverte: boolean; // statut OUVERTE et date limite non dépassée
  animateur: string;
  filmRetenu: Film | null;
  monVote: number | null; // id de la proposition pour laquelle j'ai voté
  propositions: Proposition[];
}
