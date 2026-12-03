// Contrôleur de recherche manuelle de films (formulaires du profil et des séances).
import type { Request, Response } from "express";
import { z } from "zod";
import * as catalogue from "../services/catalogue.service.js";

// GET /api/films/recherche?q=se7en → { films }
export async function rechercher(req: Request, res: Response) {
  const { q } = z.object({ q: z.string().trim().min(1, "Saisissez un titre") }).parse(req.query);
  res.json({ films: await catalogue.rechercherParTitre(q) });
}
