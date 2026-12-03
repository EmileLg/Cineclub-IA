// CatalogueFilms : recherche de films sur TMDB et mise en cache dans la table Film.
// Les autres services (agent, profil, séances) ne parlent jamais à TMDB directement.
import type { Film } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { tmdb, type FilmTmdb } from "../lib/tmdb.js";

const URL_AFFICHE = "https://image.tmdb.org/t/p/w342";

// ---------- Genres (chargés une fois, gardés en mémoire) ----------

let genresEnMemoire: Map<number, string> | null = null;

async function tableGenres(): Promise<Map<number, string>> {
  if (!genresEnMemoire) {
    const liste = await tmdb.genres();
    genresEnMemoire = new Map(liste.map((g) => [g.id, g.name]));
  }
  return genresEnMemoire;
}

// « thriller » → 53 (comparaison sans accents ni majuscules)
async function idGenre(nom: string): Promise<number | undefined> {
  const normaliser = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  for (const [id, libelle] of await tableGenres()) {
    if (normaliser(libelle) === normaliser(nom)) return id;
  }
  return undefined;
}

// ---------- Conversion TMDB → table Film ----------

async function versFilm(f: FilmTmdb) {
  const genres = await tableGenres();
  const annee = f.release_date ? Number(f.release_date.slice(0, 4)) : null;
  return {
    tmdbId: f.id,
    titre: f.title,
    annee: Number.isFinite(annee) ? annee : null,
    genres: f.genres?.map((g) => g.name) ?? (f.genre_ids ?? []).flatMap((id) => genres.get(id) ?? []),
    synopsis: f.overview || null,
    urlAffiche: f.poster_path ? URL_AFFICHE + f.poster_path : null,
  };
}

// Enregistre (ou met à jour) les films dans la base et les renvoie.
async function mettreEnCache(films: FilmTmdb[]): Promise<Film[]> {
  const donnees = await Promise.all(films.map(versFilm));
  return prisma.$transaction(
    donnees.map((d) => prisma.film.upsert({ where: { tmdbId: d.tmdbId }, update: d, create: d })),
  );
}

// ---------- Fonctions publiques ----------

export async function rechercherParTitre(titre: string, limite = 10): Promise<Film[]> {
  const resultats = await tmdb.rechercher(titre);
  return mettreEnCache(resultats.slice(0, limite));
}

export interface CriteresRecherche {
  titre?: string | undefined;
  similaireA?: string | undefined;
  genres?: string[] | undefined;
  motsCles?: string[] | undefined;
  anneeMin?: number | undefined;
  anneeMax?: number | undefined;
}

// Recherche « intelligente » utilisée par l'agent conversationnel.
export async function rechercher(criteres: CriteresRecherche, limite = 12): Promise<Film[]> {
  let resultats: FilmTmdb[];

  if (criteres.similaireA) {
    // « dans le style de Se7en » : on trouve le film, puis ses recommandations TMDB
    const [reference] = await tmdb.rechercher(criteres.similaireA);
    resultats = reference ? await tmdb.similaires(reference.id) : [];
  } else if (criteres.titre) {
    resultats = await tmdb.rechercher(criteres.titre);
  } else {
    const genres = (await Promise.all((criteres.genres ?? []).map(idGenre))).filter((id) => id !== undefined);
    const motsCles = (await Promise.all((criteres.motsCles ?? []).map((m) => tmdb.motCle(m))))
      .filter((m) => m !== undefined)
      .map((m) => m.id);
    resultats = await tmdb.decouvrir({
      genres: genres.join(","), // virgule = ET
      motsCles: motsCles.join("|"), // barre = OU
      dateMin: criteres.anneeMin ? `${criteres.anneeMin}-01-01` : undefined,
      dateMax: criteres.anneeMax ? `${criteres.anneeMax}-12-31` : undefined,
    });
  }

  // Filtre les années aussi pour les recherches par titre ou par similarité.
  const dansLesAnnees = resultats.filter((f) => {
    const annee = Number(f.release_date?.slice(0, 4));
    if (!annee) return true;
    return (!criteres.anneeMin || annee >= criteres.anneeMin) && (!criteres.anneeMax || annee <= criteres.anneeMax);
  });

  return mettreEnCache(dansLesAnnees.slice(0, limite));
}

// Renvoie le film depuis la base, ou le récupère sur TMDB s'il n'y est pas encore.
export async function obtenirFilm(tmdbId: number): Promise<Film> {
  const enBase = await prisma.film.findUnique({ where: { tmdbId } });
  if (enBase) return enBase;
  const [film] = await mettreEnCache([await tmdb.detail(tmdbId)]);
  return film!;
}
