// ChatController : reçoit les messages du membre et renvoie la réponse
// de l'agent en flux SSE (Server-Sent Events).
//
// Format d'un événement SSE :   event: texte\ndata: {"morceau":"Bonjour"}\n\n
// Événements envoyés : conversation, texte, films, fin, erreur.
import type { Request, Response } from "express";
import { z } from "zod";
import { ErreurHttp } from "../erreurs.js";
import * as agent from "../services/agent.service.js";

const schemaMessage = z.object({
  contenu: z.string().trim().min(1, "Message vide").max(2000, "Message trop long (2000 caractères maximum)"),
  conversationId: z.number().int().positive().optional(),
});

const schemaId = z.object({ id: z.coerce.number().int().positive() });

// POST /api/chat/messages  { contenu, conversationId? } → flux SSE
export async function envoyerMessage(req: Request, res: Response) {
  // Validation AVANT d'ouvrir le flux : une erreur ici donne une réponse JSON 400 normale.
  const { contenu, conversationId } = schemaMessage.parse(req.body);

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // demande aux proxys de ne pas mettre le flux en mémoire tampon
  });

  const envoyer = (evenement: string, donnees: unknown) => {
    res.write(`event: ${evenement}\ndata: ${JSON.stringify(donnees)}\n\n`);
  };

  try {
    const resultat = await agent.repondre(req.membre!.id, conversationId, contenu, (e) => {
      if (e.type === "conversation") envoyer("conversation", { conversationId: e.conversationId });
      if (e.type === "texte") envoyer("texte", { morceau: e.morceau });
      if (e.type === "films") envoyer("films", { films: e.films });
    });
    envoyer("fin", resultat);
  } catch (e) {
    // Le flux est déjà ouvert : impossible de changer le code HTTP, on envoie un événement d'erreur.
    if (!(e instanceof ErreurHttp)) console.error(e);
    envoyer("erreur", { message: e instanceof ErreurHttp ? e.message : "Erreur interne du serveur" });
  } finally {
    res.end();
  }
}

// GET /api/chat/conversations
export async function listerConversations(req: Request, res: Response) {
  res.json({ conversations: await agent.listerConversations(req.membre!.id) });
}

// GET /api/chat/conversations/:id
export async function lireConversation(req: Request, res: Response) {
  const { id } = schemaId.parse(req.params);
  res.json(await agent.lireConversation(req.membre!.id, id));
}

// DELETE /api/chat/conversations/:id
export async function supprimerConversation(req: Request, res: Response) {
  const { id } = schemaId.parse(req.params);
  await agent.supprimerConversation(req.membre!.id, id);
  res.status(204).end();
}
