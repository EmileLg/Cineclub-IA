// ProfilCinephile : watchlist, films vus et avis d'un membre (UC3),
// et résumé de ses goûts pour l'agent conversationnel.
import { ErreurHttp } from "../erreurs.js";
import { estDoublon, prisma } from "../lib/prisma.js";
import { obtenirFilm } from "./catalogue.service.js";

// ---------- Watchlist ----------

export async function lireWatchlist(membreId: number) {
  const elements = await prisma.elementWatchlist.findMany({
    where: { membreId },
    include: { film: true },
    orderBy: { dateAjout: "desc" },
  });
  return elements.map((e) => ({ ...e.film, dateAjout: e.dateAjout }));
}

export async function ajouterWatchlist(membreId: number, tmdbId: number) {
  await obtenirFilm(tmdbId); // le film doit exister dans la table Film
  try {
    await prisma.elementWatchlist.create({ data: { membreId, filmId: tmdbId } });
  } catch (e) {
    if (estDoublon(e)) throw new ErreurHttp(409, "Ce film est déjà dans votre watchlist");
    throw e;
  }
}

export async function retirerWatchlist(membreId: number, tmdbId: number) {
  await prisma.elementWatchlist.deleteMany({ where: { membreId, filmId: tmdbId } });
}

// ---------- Avis (un avis = un film vu) ----------

export async function lireAvis(membreId: number) {
  return prisma.avis.findMany({ where: { membreId }, include: { film: true }, orderBy: { date: "desc" } });
}

interface DonneesAvis {
  note: number;
  commentaire?: string | null | undefined;
}

export async function creerAvis(membreId: number, tmdbId: number, donnees: DonneesAvis) {
  await obtenirFilm(tmdbId);
  try {
    const [avis] = await prisma.$transaction([
      prisma.avis.create({
        data: { membreId, filmId: tmdbId, note: donnees.note, commentaire: donnees.commentaire ?? null },
        include: { film: true },
      }),
      // Un film vu n'a plus rien à faire dans la watchlist.
      prisma.elementWatchlist.deleteMany({ where: { membreId, filmId: tmdbId } }),
    ]);
    return avis;
  } catch (e) {
    if (estDoublon(e)) throw new ErreurHttp(409, "Vous avez déjà donné votre avis sur ce film");
    throw e;
  }
}

export async function modifierAvis(membreId: number, tmdbId: number, donnees: DonneesAvis) {
  const { count } = await prisma.avis.updateMany({
    where: { membreId, filmId: tmdbId },
    data: { note: donnees.note, commentaire: donnees.commentaire ?? null, date: new Date() },
  });
  if (count === 0) throw new ErreurHttp(404, "Avis introuvable");
  return prisma.avis.findFirst({ where: { membreId, filmId: tmdbId }, include: { film: true } });
}

export async function supprimerAvis(membreId: number, tmdbId: number) {
  await prisma.avis.deleteMany({ where: { membreId, filmId: tmdbId } });
}

// ---------- Pour l'agent ----------

export async function idsFilmsVus(membreId: number): Promise<Set<number>> {
  const avis = await prisma.avis.findMany({ where: { membreId }, select: { filmId: true } });
  return new Set(avis.map((a) => a.filmId));
}

export async function idsWatchlist(membreId: number): Promise<Set<number>> {
  const elements = await prisma.elementWatchlist.findMany({ where: { membreId }, select: { filmId: true } });
  return new Set(elements.map((e) => e.filmId));
}

// Texte décrivant les goûts du membre, ajouté aux consignes de l'agent.
export async function resumeGouts(membreId: number): Promise<string> {
  const [avis, watchlist] = await Promise.all([
    prisma.avis.findMany({ where: { membreId }, include: { film: true }, orderBy: { date: "desc" }, take: 30 }),
    prisma.elementWatchlist.findMany({ where: { membreId }, include: { film: true }, take: 20 }),
  ]);
  const lignes: string[] = [];
  if (avis.length > 0) {
    lignes.push("Films vus et notés par le membre (note sur 5) :");
    for (const a of avis) {
      const commentaire = a.commentaire ? ` — « ${a.commentaire.slice(0, 120)} »` : "";
      lignes.push(`- ${a.film.titre} (${a.film.annee ?? "?"}) : ${a.note}/5${commentaire}`);
    }
  }
  if (watchlist.length > 0) {
    lignes.push("Films dans sa watchlist (envies) :");
    for (const e of watchlist) lignes.push(`- ${e.film.titre} (${e.film.annee ?? "?"})`);
  }
  return lignes.length > 0 ? lignes.join("\n") : "Le membre n'a encore noté aucun film.";
}
