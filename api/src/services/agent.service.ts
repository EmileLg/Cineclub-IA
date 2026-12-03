// AgentConversationnel (UC1) : pilote la boucle de dialogue avec Gemini.
//
//  1. enregistre le message du membre ;
//  2. envoie la conversation à Gemini avec deux « outils » qu'il peut appeler :
//     - rechercher_films   : interroge TMDB (les films déjà vus sont écartés) ;
//     - recommander_films  : affiche des films choisis, avec une justification ;
//  3. exécute les outils demandés et renvoie leurs résultats à Gemini,
//     jusqu'à ce qu'il rédige sa réponse finale ;
//  4. enregistre la réponse et les recommandations dans la base.
//
// Le texte est transmis au fur et à mesure grâce au callback `emettre`
// (le contrôleur le transforme en flux SSE).
import { ErreurHttp } from "../erreurs.js";
import type { Film } from "../generated/prisma/client.js";
import { genererEnFlux, type Content, type FunctionDeclaration, type Part } from "../lib/gemini.js";
import { prisma } from "../lib/prisma.js";
import * as catalogue from "./catalogue.service.js";
import * as profil from "./profil.service.js";

export type FilmRecommande = Film & { justification: string };

export type Evenement =
  | { type: "conversation"; conversationId: number }
  | { type: "texte"; morceau: string }
  | { type: "films"; films: FilmRecommande[] };

const TOURS_MAX = 5; // nombre maximal d'allers-retours avec les outils
const MESSAGES_HISTORIQUE = 20; // messages passés renvoyés à Gemini

// ---------- Outils proposés à Gemini ----------

const outils: FunctionDeclaration[] = [
  {
    name: "rechercher_films",
    description:
      "Recherche de vrais films dans la base TMDB. Combine les critères utiles. " +
      "Les films déjà vus par le membre sont automatiquement retirés des résultats.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        titre: { type: "string", description: "Titre (ou partie du titre) d'un film précis." },
        similaireA: { type: "string", description: "Titre d'un film de référence : renvoie des films proches." },
        genres: {
          type: "array",
          items: { type: "string" },
          description: "Genres TMDB en français, ex. Thriller, Comédie, Science-Fiction, Drame, Animation.",
        },
        motsCles: {
          type: "array",
          items: { type: "string" },
          description: "Mots-clés TMDB en anglais, ex. serial killer, heist, time travel.",
        },
        anneeMin: { type: "integer", description: "Année de sortie minimale." },
        anneeMax: { type: "integer", description: "Année de sortie maximale." },
      },
    },
  },
  {
    name: "recommander_films",
    description:
      "Affiche au membre les films que tu lui recommandes, sous forme de cartes. " +
      "N'utilise que des tmdbId obtenus avec rechercher_films.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        films: {
          type: "array",
          minItems: 1,
          maxItems: 5,
          items: {
            type: "object",
            properties: {
              tmdbId: { type: "integer" },
              justification: {
                type: "string",
                description: "Une ou deux phrases expliquant pourquoi ce film correspond à la demande.",
              },
            },
            required: ["tmdbId", "justification"],
          },
        },
      },
      required: ["films"],
    },
  },
];

function consignes(gouts: string): string {
  return `Tu es l'assistant de CinéClub IA, un club de cinéphiles. Tu aides les membres à découvrir des films à regarder ou à proposer pour les séances du club.

Règles :
- Pour toute recommandation, appelle d'abord rechercher_films, puis recommander_films avec 3 à 5 films choisis parmi les résultats. Ne recommande jamais un film absent des résultats et n'invente jamais de film.
- Si une recherche ne donne rien d'intéressant, relance-la avec d'autres critères (au plus deux fois).
- Tiens compte des goûts du membre ci-dessous ; ne lui propose pas un film qu'il a déjà vu.
- Écris ta réponse dans le même message que l'appel à recommander_films : une ou deux phrases d'introduction, sans répéter la liste des films (les cartes l'affichent déjà), éventuellement une question pour affiner.
- Écris en français, en texte simple, sans Markdown (pas d'astérisques ni de titres).
- Si la demande n'a rien à voir avec le cinéma, ramène poliment la conversation vers les films.

Date du jour : ${new Date().toLocaleDateString("fr-FR")}.

Goûts du membre :
${gouts}`;
}

// ---------- Exécution des outils ----------

interface Contexte {
  membreId: number;
  vus: Set<number>;
  watchlist: Set<number>;
  recommandations: FilmRecommande[];
  emettre: (e: Evenement) => void;
}

async function executerOutil(
  nom: string,
  args: Record<string, unknown>,
  ctx: Contexte,
): Promise<Record<string, unknown>> {
  if (nom === "rechercher_films") {
    const films = await catalogue.rechercher({
      titre: args.titre as string | undefined,
      similaireA: args.similaireA as string | undefined,
      genres: args.genres as string[] | undefined,
      motsCles: args.motsCles as string[] | undefined,
      anneeMin: args.anneeMin as number | undefined,
      anneeMax: args.anneeMax as number | undefined,
    });
    const nonVus = films.filter((f) => !ctx.vus.has(f.tmdbId));
    return {
      films: nonVus.map((f) => ({
        tmdbId: f.tmdbId,
        titre: f.titre,
        annee: f.annee,
        genres: f.genres,
        synopsis: f.synopsis?.slice(0, 300),
        dansWatchlist: ctx.watchlist.has(f.tmdbId),
      })),
    };
  }

  if (nom === "recommander_films") {
    const demandes = (args.films ?? []) as { tmdbId: number; justification: string }[];
    const nouveaux: FilmRecommande[] = [];
    for (const { tmdbId, justification } of demandes.slice(0, 5)) {
      if (ctx.vus.has(tmdbId) || ctx.recommandations.some((r) => r.tmdbId === tmdbId)) continue;
      try {
        nouveaux.push({ ...(await catalogue.obtenirFilm(Number(tmdbId))), justification: String(justification) });
      } catch {
        // tmdbId inventé par le modèle : on l'ignore
      }
    }
    ctx.recommandations.push(...nouveaux);
    if (nouveaux.length > 0) ctx.emettre({ type: "films", films: nouveaux });
    return { affiches: nouveaux.map((f) => f.titre) };
  }

  return { erreur: `Outil inconnu : ${nom}` };
}

// ---------- Historique ----------

// Messages enregistrés → format attendu par Gemini (user / model).
async function chargerHistorique(conversationId: number): Promise<Content[]> {
  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { horodatage: "desc" },
    take: MESSAGES_HISTORIQUE,
    include: { recommandations: { include: { film: true } } },
  });
  return messages.reverse().map((m) => {
    let texte = m.contenu;
    // L'agent doit se souvenir des films qu'il a déjà affichés.
    if (m.recommandations.length > 0) {
      const titres = m.recommandations.map((r) => `${r.film.titre} (tmdbId ${r.film.tmdbId})`).join(", ");
      texte += `\n[Films recommandés : ${titres}]`;
    }
    return { role: m.role === "UTILISATEUR" ? "user" : "model", parts: [{ text: texte || "…" }] };
  });
}

// ---------- Point d'entrée ----------

export async function repondre(
  membreId: number,
  conversationIdDemande: number | undefined,
  contenu: string,
  emettre: (e: Evenement) => void,
): Promise<{ conversationId: number; messageId: number }> {
  // 1. Conversation existante (du membre !) ou nouvelle conversation
  let conversationId: number;
  if (conversationIdDemande !== undefined) {
    const conversation = await prisma.conversation.findFirst({ where: { id: conversationIdDemande, membreId } });
    if (!conversation) throw new ErreurHttp(404, "Conversation introuvable");
    conversationId = conversation.id;
  } else {
    conversationId = (await prisma.conversation.create({ data: { membreId } })).id;
  }
  emettre({ type: "conversation", conversationId });

  await prisma.message.create({ data: { conversationId, role: "UTILISATEUR", contenu } });

  // 2. Préparation : historique, goûts, films vus
  const [historique, gouts, vus, watchlist] = await Promise.all([
    chargerHistorique(conversationId),
    profil.resumeGouts(membreId),
    profil.idsFilmsVus(membreId),
    profil.idsWatchlist(membreId),
  ]);
  const ctx: Contexte = { membreId, vus, watchlist, recommandations: [], emettre };
  let texteComplet = "";

  // 3. Boucle : Gemini répond ou demande un outil ; on exécute et on recommence
  for (let tour = 0; tour < TOURS_MAX; tour++) {
    const parts = await genererEnFlux({ instructions: consignes(gouts), historique, outils }, (morceau) => {
      texteComplet += morceau;
      emettre({ type: "texte", morceau });
    });

    const appels = parts.filter((p) => p.functionCall);
    if (appels.length === 0) break; // réponse finale

    historique.push({ role: "model", parts });
    const reponses: Part[] = [];
    for (const { functionCall } of appels) {
      const nom = functionCall!.name ?? "";
      let resultat: Record<string, unknown>;
      try {
        resultat = await executerOutil(nom, functionCall!.args ?? {}, ctx);
      } catch (e) {
        console.error(e);
        resultat = { erreur: "La recherche a échoué, réessaie avec d'autres critères." };
      }
      reponses.push({ functionResponse: { id: functionCall!.id, name: nom, response: resultat } });
    }
    historique.push({ role: "user", parts: reponses });

    // Films affichés et texte déjà écrit : la réponse est complète, inutile
    // de refaire un aller-retour avec Gemini (gain de plusieurs secondes).
    const aRecommande = appels.some((p) => p.functionCall!.name === "recommander_films");
    if (aRecommande && ctx.recommandations.length > 0 && texteComplet.trim()) break;
  }

  // 4. Enregistrement de la réponse et des recommandations
  const message = await prisma.message.create({
    data: {
      conversationId,
      role: "AGENT",
      contenu: texteComplet.trim(),
      recommandations: {
        create: ctx.recommandations.map((r) => ({ filmId: r.tmdbId, justification: r.justification })),
      },
    },
  });
  return { conversationId, messageId: message.id };
}

// ---------- Consultation des conversations ----------

export async function listerConversations(membreId: number) {
  const conversations = await prisma.conversation.findMany({
    where: { membreId },
    orderBy: { dateCreation: "desc" },
    include: { messages: { where: { role: "UTILISATEUR" }, orderBy: { horodatage: "asc" }, take: 1 } },
  });
  // Titre = début du premier message du membre
  return conversations.map((c) => ({
    id: c.id,
    dateCreation: c.dateCreation,
    titre: c.messages[0]?.contenu.slice(0, 60) ?? "Nouvelle conversation",
  }));
}

export async function lireConversation(membreId: number, conversationId: number) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, membreId },
    include: {
      messages: {
        orderBy: { horodatage: "asc" },
        include: { recommandations: { include: { film: true } } },
      },
    },
  });
  if (!conversation) throw new ErreurHttp(404, "Conversation introuvable");
  return {
    id: conversation.id,
    messages: conversation.messages.map((m) => ({
      id: m.id,
      role: m.role,
      contenu: m.contenu,
      horodatage: m.horodatage,
      films: m.recommandations.map((r) => ({ ...r.film, justification: r.justification })),
    })),
  };
}

export async function supprimerConversation(membreId: number, conversationId: number) {
  await prisma.conversation.deleteMany({ where: { id: conversationId, membreId } });
}
