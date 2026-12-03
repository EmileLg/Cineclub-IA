// Lecture et validation des variables d'environnement au démarrage.
// Si une variable manque, l'API s'arrête tout de suite avec un message clair,
// au lieu de planter plus tard au milieu d'une requête.
import { z } from "zod";

const schemaEnv = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit faire au moins 32 caractères"),
  JWT_DUREE: z.string().default("7d"),
  GEMINI_API_KEY: z.string().min(1),
  // Modèle principal, et modèle de secours utilisé quand le principal est saturé.
  GEMINI_MODEL: z.string().default("gemini-3.8-flash"),
  GEMINI_MODEL_SECOURS: z.string().default("gemini-3.5-flash-lite"),
  TMDB_API_KEY: z.string().min(1),
});

const resultat = schemaEnv.safeParse(process.env);

if (!resultat.success) {
  console.error("Variables d'environnement invalides :", z.prettifyError(resultat.error));
  throw new Error("Configuration invalide");
}

export const config = resultat.data;
