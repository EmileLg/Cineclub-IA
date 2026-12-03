// Boutons d'une carte de film recommandée :
// « Ajouter à ma watchlist » et « Proposer pour une séance ».
import { useState } from "react";
import { ErreurApi, apiProfil, apiSeances } from "../services/api";
import type { Film, Seance } from "../types";

interface Props {
  film: Film;
  argumentaire?: string; // pré-remplit l'argumentaire de la proposition
}

export function ActionsFilm({ film, argumentaire = "" }: Props) {
  const [dansWatchlist, setDansWatchlist] = useState(false);
  const [seances, setSeances] = useState<Seance[] | null>(null); // séances ouvertes, chargées à la demande
  const [seanceChoisie, setSeanceChoisie] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function ajouterWatchlist() {
    try {
      await apiProfil.ajouterWatchlist(film.tmdbId);
      setDansWatchlist(true);
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 409) setDansWatchlist(true); // déjà dedans
      else setMessage(e instanceof Error ? e.message : "Erreur");
    }
  }

  async function ouvrirChoixSeance() {
    setMessage(null);
    try {
      const ouvertes = (await apiSeances.lister()).filter((s) => s.ouverte);
      setSeances(ouvertes);
      setSeanceChoisie(ouvertes[0]?.id ?? null);
      if (ouvertes.length === 0) setMessage("Aucune séance ouverte pour le moment.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    }
  }

  async function proposer() {
    if (seanceChoisie === null) return;
    try {
      await apiSeances.proposer(seanceChoisie, film.tmdbId, argumentaire);
      setSeances(null);
      setMessage("Film proposé pour la séance ✓");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    }
  }

  return (
    <>
      <button className="secondaire" onClick={ajouterWatchlist} disabled={dansWatchlist}>
        {dansWatchlist ? "Dans ma watchlist ✓" : "+ Watchlist"}
      </button>
      {seances && seances.length > 0 ? (
        <span className="choix-seance">
          <select value={seanceChoisie ?? ""} onChange={(e) => setSeanceChoisie(Number(e.target.value))}>
            {seances.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.date).toLocaleDateString("fr-FR")} {s.theme ? `– ${s.theme}` : ""}
              </option>
            ))}
          </select>
          <button onClick={proposer}>Proposer</button>
        </span>
      ) : (
        <button className="secondaire" onClick={ouvrirChoixSeance}>Proposer pour une séance</button>
      )}
      {message && <span className="info">{message}</span>}
    </>
  );
}
