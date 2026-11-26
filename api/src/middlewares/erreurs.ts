// Gestionnaire d'erreurs, déclaré en DERNIER dans app.ts.
// Express 5 lui transmet automatiquement toute erreur levée dans une route,
// même dans une fonction async.
import type { NextFunction, Request, Response } from "express";
import { ZodError, z } from "zod";
import { ErreurHttp } from "../erreurs.js";

export function gererErreurs(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // Données reçues invalides (validation Zod) → 400
  if (err instanceof ZodError) {
    res.status(400).json({ erreur: "Données invalides", details: z.flattenError(err).fieldErrors });
    return;
  }
  // Erreur prévue par le code (mauvais mot de passe, droits…) → son code
  if (err instanceof ErreurHttp) {
    res.status(err.statut).json({ erreur: err.message });
    return;
  }
  // Tout le reste est un bug : on le journalise sans rien révéler au client.
  console.error(err);
  res.status(500).json({ erreur: "Erreur interne du serveur" });
}
