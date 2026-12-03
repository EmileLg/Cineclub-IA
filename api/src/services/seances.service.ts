// ServiceSeances (UC2 – Préparer une séance) : séances, propositions, votes, clôture.
//
// Règles du club :
//  - seul l'animateur crée et clôture une séance (vérifié par le middleware exigerRole) ;
//  - on ne peut proposer ou voter que si la séance est ouverte et avant la date limite ;
//  - un film n'est proposé qu'une fois par séance (contrainte @@unique de la base) ;
//  - un membre ne vote qu'une fois par séance (contrainte @@unique de la base) ;
//  - à la clôture, le film le plus voté est retenu (égalité : la proposition la plus ancienne).
import { ErreurHttp } from "../erreurs.js";
import type { Seance } from "../generated/prisma/client.js";
import { estDoublon, prisma } from "../lib/prisma.js";
import { obtenirFilm } from "./catalogue.service.js";

export function estOuverte(seance: Pick<Seance, "statut" | "dateLimiteVote">): boolean {
  return seance.statut === "OUVERTE" && new Date() <= seance.dateLimiteVote;
}

async function trouverSeance(seanceId: number) {
  const seance = await prisma.seance.findUnique({ where: { id: seanceId } });
  if (!seance) throw new ErreurHttp(404, "Séance introuvable");
  return seance;
}

async function exigerOuverte(seanceId: number) {
  const seance = await trouverSeance(seanceId);
  if (seance.statut === "CLOTUREE") throw new ErreurHttp(409, "Cette séance est clôturée");
  if (!estOuverte(seance)) throw new ErreurHttp(409, "La date limite de vote est dépassée");
  return seance;
}

// ---------- Consultation ----------

export async function lister(membreId: number) {
  const seances = await prisma.seance.findMany({
    orderBy: { date: "desc" },
    include: {
      animateur: { select: { pseudo: true } },
      filmRetenu: true,
      propositions: {
        orderBy: { date: "asc" },
        include: { film: true, membre: { select: { pseudo: true } }, _count: { select: { votes: true } } },
      },
      votes: { where: { membreId }, select: { propositionId: true } },
    },
  });

  return seances.map((s) => ({
    id: s.id,
    date: s.date,
    theme: s.theme,
    dateLimiteVote: s.dateLimiteVote,
    statut: s.statut,
    ouverte: estOuverte(s),
    animateur: s.animateur.pseudo,
    filmRetenu: s.filmRetenu,
    monVote: s.votes[0]?.propositionId ?? null, // proposition pour laquelle j'ai voté
    propositions: s.propositions.map((p) => ({
      id: p.id,
      argumentaire: p.argumentaire,
      date: p.date,
      film: p.film,
      proposeePar: p.membre.pseudo,
      nbVotes: p._count.votes,
    })),
  }));
}

// ---------- Actions ----------

interface DonneesSeance {
  date: Date;
  theme?: string | null | undefined;
  dateLimiteVote: Date;
}

export async function creer(animateurId: number, donnees: DonneesSeance) {
  if (donnees.dateLimiteVote <= new Date()) {
    throw new ErreurHttp(400, "La date limite de vote doit être dans le futur");
  }
  if (donnees.dateLimiteVote > donnees.date) {
    throw new ErreurHttp(400, "La date limite de vote doit précéder la séance");
  }
  return prisma.seance.create({
    data: { animateurId, date: donnees.date, theme: donnees.theme ?? null, dateLimiteVote: donnees.dateLimiteVote },
  });
}

export async function proposer(membreId: number, seanceId: number, tmdbId: number, argumentaire?: string | null) {
  await exigerOuverte(seanceId);
  await obtenirFilm(tmdbId);
  try {
    return await prisma.proposition.create({
      data: { seanceId, membreId, filmId: tmdbId, argumentaire: argumentaire ?? null },
    });
  } catch (e) {
    if (estDoublon(e)) throw new ErreurHttp(409, "Ce film est déjà proposé pour cette séance");
    throw e;
  }
}

export async function voter(membreId: number, seanceId: number, propositionId: number) {
  await exigerOuverte(seanceId);
  const proposition = await prisma.proposition.findFirst({ where: { id: propositionId, seanceId } });
  if (!proposition) throw new ErreurHttp(404, "Proposition introuvable pour cette séance");
  try {
    return await prisma.vote.create({ data: { membreId, seanceId, propositionId } });
  } catch (e) {
    if (estDoublon(e)) throw new ErreurHttp(409, "Vous avez déjà voté pour cette séance");
    throw e;
  }
}

export async function cloturer(seanceId: number) {
  const seance = await trouverSeance(seanceId);
  if (seance.statut === "CLOTUREE") throw new ErreurHttp(409, "Cette séance est déjà clôturée");

  // Compte des votes : propositions triées par date, la plus ancienne gagne en cas d'égalité.
  const propositions = await prisma.proposition.findMany({
    where: { seanceId },
    orderBy: { date: "asc" },
    include: { _count: { select: { votes: true } } },
  });
  let gagnante: (typeof propositions)[number] | undefined;
  for (const p of propositions) {
    if (!gagnante || p._count.votes > gagnante._count.votes) gagnante = p;
  }

  return prisma.seance.update({
    where: { id: seanceId },
    data: { statut: "CLOTUREE", filmRetenuId: gagnante?.filmId ?? null },
    include: { filmRetenu: true },
  });
}
