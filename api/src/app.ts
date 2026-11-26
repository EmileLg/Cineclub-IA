// Définition de l'application Express (sans la démarrer).
// Séparée de index.ts pour pouvoir la réutiliser telle quelle sur Vercel.
import express from "express";
import { prisma } from "./lib/prisma.js";

export const app = express();

// Middleware : transforme le corps JSON des requêtes en objet (req.body).
app.use(express.json());

// Route de santé : vérifie que l'API répond et que la base est joignable.
app.get("/api/sante", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, base: "connectée" });
  } catch (erreur) {
    console.error(erreur);
    res.status(503).json({ ok: false, base: "injoignable" });
  }
});
