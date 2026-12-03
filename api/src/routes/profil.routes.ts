// Routes /api/profil/* (UC3). Toutes réservées aux membres connectés.
import { Router } from "express";
import * as controleur from "../controleurs/profil.controleur.js";
import { exigerConnexion } from "../middlewares/authentification.js";

export const routesProfil = Router();
routesProfil.use(exigerConnexion);

routesProfil.get("/watchlist", controleur.lireWatchlist);
routesProfil.post("/watchlist", controleur.ajouterWatchlist);
routesProfil.delete("/watchlist/:tmdbId", controleur.retirerWatchlist);

routesProfil.get("/avis", controleur.lireAvis);
routesProfil.post("/avis", controleur.creerAvis);
routesProfil.put("/avis/:tmdbId", controleur.modifierAvis);
routesProfil.delete("/avis/:tmdbId", controleur.supprimerAvis);
