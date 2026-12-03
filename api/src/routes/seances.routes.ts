// Routes /api/seances/* (UC2). Création et clôture réservées à l'animateur.
import { Router } from "express";
import * as controleur from "../controleurs/seances.controleur.js";
import { exigerConnexion, exigerRole } from "../middlewares/authentification.js";

export const routesSeances = Router();
routesSeances.use(exigerConnexion);

routesSeances.get("/", controleur.lister);
routesSeances.post("/", exigerRole("ANIMATEUR"), controleur.creer);
routesSeances.post("/:id/propositions", controleur.proposer);
routesSeances.post("/:id/votes", controleur.voter);
routesSeances.post("/:id/cloture", exigerRole("ANIMATEUR"), controleur.cloturer);
