// Routes /api/films/* : recherche d'un film par son titre (via TMDB).
import { Router } from "express";
import * as controleur from "../controleurs/films.controleur.js";
import { exigerConnexion } from "../middlewares/authentification.js";

export const routesFilms = Router();
routesFilms.use(exigerConnexion);

routesFilms.get("/recherche", controleur.rechercher);
