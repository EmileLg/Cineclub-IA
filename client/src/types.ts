// Types partagés par le frontend (mêmes formes que les réponses de l'API).

export type Role = "MEMBRE" | "ANIMATEUR";

export interface Membre {
  id: number;
  pseudo: string;
  email: string;
  role: Role;
}
