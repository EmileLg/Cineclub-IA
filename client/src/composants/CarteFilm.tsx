// Carte d'un film : affiche, titre, année, genres, synopsis.
// Réutilisée dans le chat, le profil et les séances ; `children` reçoit les boutons.
import type { ReactNode } from "react";
import type { Film } from "../types";

interface Props {
  film: Film;
  justification?: string; // raison donnée par l'agent
  compacte?: boolean; // sans synopsis (listes)
  children?: ReactNode;
}

export function CarteFilm({ film, justification, compacte = false, children }: Props) {
  return (
    <article className={compacte ? "carte-film compacte" : "carte-film"}>
      {film.urlAffiche ? (
        <img className="affiche" src={film.urlAffiche} alt={`Affiche de ${film.titre}`} loading="lazy" />
      ) : (
        <div className="affiche vide" aria-hidden>🎬</div>
      )}
      <div className="infos">
        <h3>
          {film.titre} {film.annee && <span className="annee">({film.annee})</span>}
        </h3>
        {film.genres.length > 0 && <p className="genres">{film.genres.join(" · ")}</p>}
        {justification && <p className="justification">{justification}</p>}
        {!compacte && !justification && film.synopsis && <p className="synopsis">{film.synopsis}</p>}
        {children && <div className="actions">{children}</div>}
      </div>
    </article>
  );
}
