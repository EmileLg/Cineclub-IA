// Middlewares de contrôle d'accès, placés devant les routes protégées.
import type { NextFunction, Request, Response } from "express";
import { ErreurHttp } from "../erreurs.js";
import type { Role } from "../generated/prisma/client.js";
import { lireJeton } from "../services/auth.service.js";

// Exige un jeton valide dans l'en-tête « Authorization: Bearer <jeton> ».
// Si c'est le cas, l'identité du membre est rangée dans req.membre.
export function exigerConnexion(req: Request, _res: Response, next: NextFunction) {
  const entete = req.headers.authorization;
  if (!entete?.startsWith("Bearer ")) {
    throw new ErreurHttp(401, "Connexion requise");
  }
  req.membre = lireJeton(entete.slice("Bearer ".length));
  next();
}

// Exige un rôle précis (à placer après exigerConnexion).
// Exemple : router.post("/seances", exigerConnexion, exigerRole("ANIMATEUR"), ...)
export function exigerRole(role: Role) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.membre?.role !== role) {
      throw new ErreurHttp(403, "Action réservée à l'animateur");
    }
    next();
  };
}
