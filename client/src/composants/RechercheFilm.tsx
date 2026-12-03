// Recherche d'un film par son titre (via TMDB). Chaque résultat reçoit
// les boutons fournis par le parent grâce à la fonction `actions`.
import { useState, type FormEvent, type ReactNode } from "react";
import { apiFilms } from "../services/api";
import type { Film } from "../types";
import { CarteFilm } from "./CarteFilm";

interface Props {
  actions: (film: Film) => ReactNode;
  placeholder?: string;
}

export function RechercheFilm({ actions, placeholder = "Titre d'un film…" }: Props) {
  const [texte, setTexte] = useState("");
  const [resultats, setResultats] = useState<Film[] | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function chercher(e: FormEvent) {
    e.preventDefault();
    if (!texte.trim()) return;
    setChargement(true);
    setErreur(null);
    try {
      setResultats(await apiFilms.rechercher(texte));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Erreur");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="recherche-film">
      <form className="ligne" onSubmit={chercher}>
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={placeholder} />
        <button type="submit" disabled={chargement}>{chargement ? "…" : "Chercher"}</button>
      </form>
      {erreur && <p className="erreur">{erreur}</p>}
      {resultats && resultats.length === 0 && <p className="vide">Aucun film trouvé.</p>}
      {resultats && resultats.length > 0 && (
        <div className="resultats">
          {resultats.slice(0, 6).map((film) => (
            <CarteFilm key={film.tmdbId} film={film} compacte>
              {actions(film)}
            </CarteFilm>
          ))}
        </div>
      )}
    </div>
  );
}
