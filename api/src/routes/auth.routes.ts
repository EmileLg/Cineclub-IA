// Routes /api/auth/* : associe chaque adresse à son contrôleur.
import { Router } from "express";
import * as controleur from "../controleurs/auth.controleur.js";
import { exigerConnexion } from "../middlewares/authentification.js";

export const routesAuth = Router();

routesAuth.post("/connexion", controleur.connexion); // public
routesAuth.get("/moi", exigerConnexion, controleur.moi); // membre connecté
