// Routes /api/chat/* (UC1 – Obtenir une recommandation). Toutes réservées aux membres connectés.
import { Router } from "express";
import * as controleur from "../controleurs/chat.controleur.js";
import { exigerConnexion } from "../middlewares/authentification.js";

export const routesChat = Router();
routesChat.use(exigerConnexion);

routesChat.post("/messages", controleur.envoyerMessage);
routesChat.get("/conversations", controleur.listerConversations);
routesChat.get("/conversations/:id", controleur.lireConversation);
routesChat.delete("/conversations/:id", controleur.supprimerConversation);
