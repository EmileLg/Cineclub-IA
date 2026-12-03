// Client HTTP de l'API TMDB (The Movie Database), couche d'accès du backend.
// Il ne fait que des appels HTTP et renvoie les données brutes de TMDB.
import { config } from "../config.js";
import { ErreurHttp } from "../erreurs.js";

const BASE = "https://api.themoviedb.org/3";

// Forme (partielle) d'un film tel que TMDB le renvoie.
export interface FilmTmdb {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string; // "1995-09-22"
  overview?: string;
  poster_path?: string | null;
  genre_ids?: number[]; // dans les listes
  genres?: { id: number; name: string }[]; // dans le détail d'un film
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
}

interface PageTmdb<T> {
  results: T[];
}

type Parametres = Record<string, string | number | undefined>;

async function appeler<T>(chemin: string, parametres: Parametres = {}): Promise<T> {
  const url = new URL(BASE + chemin);
  url.searchParams.set("api_key", config.TMDB_API_KEY);
  url.searchParams.set("language", "fr-FR");
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur !== undefined && valeur !== "") url.searchParams.set(cle, String(valeur));
  }

  const reponse = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (reponse.status === 404) throw new ErreurHttp(404, "Film introuvable sur TMDB");
  if (!reponse.ok) throw new ErreurHttp(502, `TMDB a répondu ${reponse.status}`);
  return (await reponse.json()) as T;
}

export const tmdb = {
  // Recherche par titre.
  rechercher: (titre: string) =>
    appeler<PageTmdb<FilmTmdb>>("/search/movie", { query: titre, include_adult: "false" }).then((p) => p.results),

  // Découverte par critères (genres, années, mots-clés), triée par note.
  decouvrir: (criteres: { genres?: string; motsCles?: string; dateMin?: string; dateMax?: string }) =>
    appeler<PageTmdb<FilmTmdb>>("/discover/movie", {
      with_genres: criteres.genres,
      with_keywords: criteres.motsCles,
      "primary_release_date.gte": criteres.dateMin,
      "primary_release_date.lte": criteres.dateMax,
      sort_by: "vote_average.desc",
      "vote_count.gte": 300, // écarte les films trop confidentiels à la note peu fiable
      include_adult: "false",
    }).then((p) => p.results),

  // Films recommandés par TMDB à partir d'un film donné.
  similaires: (tmdbId: number) =>
    appeler<PageTmdb<FilmTmdb>>(`/movie/${tmdbId}/recommendations`).then((p) => p.results),

  detail: (tmdbId: number) => appeler<FilmTmdb>(`/movie/${tmdbId}`),

  // Liste des genres : [{ id: 53, name: "Thriller" }, …]
  genres: () => appeler<{ genres: { id: number; name: string }[] }>("/genre/movie/list").then((r) => r.genres),

  // Identifiant TMDB d'un mot-clé (« tueur en série » → 10714).
  motCle: (texte: string) =>
    appeler<PageTmdb<{ id: number; name: string }>>("/search/keyword", { query: texte }).then((p) => p.results[0]),
};
