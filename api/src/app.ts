// Définition de l'application Express (sans la démarrer).
// Séparée de index.ts pour pouvoir la réutiliser telle quelle sur Vercel.
import express from "express";
import "./config.js"; // valide les variables d'environnement dès le chargement
import { prisma } from "./lib/prisma.js";
import { gererErreurs } from "./middlewares/erreurs.js";
import { routesAuth } from "./routes/auth.routes.js";
import { routesChat } from "./routes/chat.routes.js";
import { routesFilms } from "./routes/films.routes.js";
import { routesProfil } from "./routes/profil.routes.js";
import { routesSeances } from "./routes/seances.routes.js";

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

// Routes de l'application, regroupées par domaine.
app.use("/api/auth", routesAuth);
app.use("/api/chat", routesChat);
app.use("/api/films", routesFilms);
app.use("/api/profil", routesProfil);
app.use("/api/seances", routesSeances);

// Adresse /api/... inconnue → 404 en JSON (plutôt que la page HTML d'Express).
app.use("/api", (_req, res) => {
  res.status(404).json({ erreur: "Route inconnue" });
});

// Toujours en dernier : transforme les erreurs en réponses JSON.
app.use(gererErreurs);

// Export par défaut : Vercel cherche son point d'entrée dans un ordre fixe
// (src/app.ts passe avant src/index.ts) et utilise l'export par défaut.
export default app;
