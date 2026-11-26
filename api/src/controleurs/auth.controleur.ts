// Contrôleur d'authentification : valide la requête, appelle le service,
// renvoie la réponse. Aucune logique métier ici.
import type { Request, Response } from "express";
import { z } from "zod";
import * as serviceAuth from "../services/auth.service.js";

const schemaConnexion = z.object({
  email: z.email("Email invalide"),
  motDePasse: z.string().min(1, "Mot de passe requis"),
});

// POST /api/auth/connexion  { email, motDePasse } → { jeton, membre }
export async function connexion(req: Request, res: Response) {
  const { email, motDePasse } = schemaConnexion.parse(req.body);
  res.json(await serviceAuth.connecter(email, motDePasse));
}

// GET /api/auth/moi → le membre correspondant au jeton envoyé
export async function moi(req: Request, res: Response) {
  res.json({ membre: await serviceAuth.trouverMembre(req.membre!.id) });
}
