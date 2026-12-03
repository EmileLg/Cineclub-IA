// SeanceController (UC2 – Préparer une séance).
import type { Request, Response } from "express";
import { z } from "zod";
import * as seances from "../services/seances.service.js";

const schemaId = z.object({ id: z.coerce.number().int().positive() });

const schemaSeance = z.object({
  date: z.coerce.date({ error: "Date de séance invalide" }),
  dateLimiteVote: z.coerce.date({ error: "Date limite invalide" }),
  theme: z.string().trim().max(200).nullish(),
});

const schemaProposition = z.object({
  tmdbId: z.number().int().positive(),
  argumentaire: z.string().trim().max(1000).nullish(),
});

const schemaVote = z.object({ propositionId: z.number().int().positive() });

// GET /api/seances
export async function lister(req: Request, res: Response) {
  res.json({ seances: await seances.lister(req.membre!.id) });
}

// POST /api/seances  { date, dateLimiteVote, theme? }  (animateur)
export async function creer(req: Request, res: Response) {
  const donnees = schemaSeance.parse(req.body);
  res.status(201).json({ seance: await seances.creer(req.membre!.id, donnees) });
}

// POST /api/seances/:id/propositions  { tmdbId, argumentaire? }
export async function proposer(req: Request, res: Response) {
  const { id } = schemaId.parse(req.params);
  const { tmdbId, argumentaire } = schemaProposition.parse(req.body);
  res.status(201).json({ proposition: await seances.proposer(req.membre!.id, id, tmdbId, argumentaire) });
}

// POST /api/seances/:id/votes  { propositionId }
export async function voter(req: Request, res: Response) {
  const { id } = schemaId.parse(req.params);
  const { propositionId } = schemaVote.parse(req.body);
  res.status(201).json({ vote: await seances.voter(req.membre!.id, id, propositionId) });
}

// POST /api/seances/:id/cloture  (animateur)
export async function cloturer(req: Request, res: Response) {
  const { id } = schemaId.parse(req.params);
  res.json({ seance: await seances.cloturer(id) });
}
