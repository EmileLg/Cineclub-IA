// ProfilController (UC3 – Gérer son historique) : watchlist et avis.
import type { Request, Response } from "express";
import { z } from "zod";
import * as profil from "../services/profil.service.js";

const schemaTmdbId = z.object({ tmdbId: z.coerce.number().int().positive() });

const schemaAvis = z.object({
  note: z.number().int().min(1, "La note va de 1 à 5").max(5, "La note va de 1 à 5"),
  commentaire: z.string().trim().max(2000).nullish(),
});

// ---------- Watchlist ----------

// GET /api/profil/watchlist
export async function lireWatchlist(req: Request, res: Response) {
  res.json({ films: await profil.lireWatchlist(req.membre!.id) });
}

// POST /api/profil/watchlist  { tmdbId }
export async function ajouterWatchlist(req: Request, res: Response) {
  const { tmdbId } = schemaTmdbId.parse(req.body);
  await profil.ajouterWatchlist(req.membre!.id, tmdbId);
  res.status(201).json({ ok: true });
}

// DELETE /api/profil/watchlist/:tmdbId
export async function retirerWatchlist(req: Request, res: Response) {
  const { tmdbId } = schemaTmdbId.parse(req.params);
  await profil.retirerWatchlist(req.membre!.id, tmdbId);
  res.status(204).end();
}

// ---------- Avis ----------

// GET /api/profil/avis
export async function lireAvis(req: Request, res: Response) {
  res.json({ avis: await profil.lireAvis(req.membre!.id) });
}

// POST /api/profil/avis  { tmdbId, note, commentaire? }
export async function creerAvis(req: Request, res: Response) {
  const { tmdbId, ...donnees } = schemaTmdbId.extend(schemaAvis.shape).parse(req.body);
  res.status(201).json({ avis: await profil.creerAvis(req.membre!.id, tmdbId, donnees) });
}

// PUT /api/profil/avis/:tmdbId  { note, commentaire? }
export async function modifierAvis(req: Request, res: Response) {
  const { tmdbId } = schemaTmdbId.parse(req.params);
  const donnees = schemaAvis.parse(req.body);
  res.json({ avis: await profil.modifierAvis(req.membre!.id, tmdbId, donnees) });
}

// DELETE /api/profil/avis/:tmdbId
export async function supprimerAvis(req: Request, res: Response) {
  const { tmdbId } = schemaTmdbId.parse(req.params);
  await profil.supprimerAvis(req.membre!.id, tmdbId);
  res.status(204).end();
}
