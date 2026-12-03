// ClientLLM : accès à l'API Gemini (Google), couche d'accès du backend.
//
// Gemini est souvent saturé (erreur 503). Pour que le chat reste rapide :
//  - si le modèle principal est saturé, on passe au modèle de secours, plus léger ;
//  - un modèle saturé est mis de côté pendant 5 minutes, pour ne pas perdre
//    du temps à le réessayer à chaque tour de la boucle de l'agent.
import {
  ApiError,
  GoogleGenAI,
  ThinkingLevel,
  type Content,
  type FunctionDeclaration,
  type Part,
} from "@google/genai";
import { config } from "../config.js";
import { ErreurHttp } from "../erreurs.js";

const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });

export type { Content, FunctionDeclaration, Part };

interface Demande {
  instructions: string; // consigne système (rôle de l'agent)
  historique: Content[]; // conversation, du plus ancien au plus récent
  outils: FunctionDeclaration[];
}

const MISE_DE_COTE_MS = 5 * 60_000;
const misDeCoteJusqua = new Map<string, number>(); // modèle → date de fin de mise de côté

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const estSature = (e: unknown) => e instanceof ApiError && [429, 500, 503].includes(e.status);

// Ordre d'essai : le principal (s'il n'est pas mis de côté), puis le secours deux fois.
function modelesAEssayer(): string[] {
  const principalDispo = (misDeCoteJusqua.get(config.GEMINI_MODEL) ?? 0) < Date.now();
  return principalDispo
    ? [config.GEMINI_MODEL, config.GEMINI_MODEL_SECOURS, config.GEMINI_MODEL_SECOURS]
    : [config.GEMINI_MODEL_SECOURS, config.GEMINI_MODEL_SECOURS];
}

async function ouvrirFlux(demande: Demande) {
  let derniereErreur: unknown;

  for (const modele of modelesAEssayer()) {
    try {
      return await ai.models.generateContentStream({
        model: modele,
        contents: demande.historique,
        config: {
          systemInstruction: demande.instructions,
          tools: [{ functionDeclarations: demande.outils }],
          temperature: 0.7,
          // Peu de « réflexion » interne : des réponses bien plus rapides,
          // largement suffisantes pour choisir des films.
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (e) {
      derniereErreur = e;
      if (!estSature(e)) break; // clé invalide, requête mal formée… : inutile d'insister
      console.warn(`Gemini saturé (${modele}), passage au modèle suivant`);
      misDeCoteJusqua.set(modele, Date.now() + MISE_DE_COTE_MS);
      await pause(500);
    }
  }
  console.error(derniereErreur);
  throw new ErreurHttp(503, "L'assistant est momentanément indisponible, réessayez dans un instant");
}

// Génère une réponse en flux. Appelle `surTexte` à chaque morceau de texte reçu,
// puis renvoie toutes les « parts » de la réponse (texte et appels d'outils).
export async function genererEnFlux(demande: Demande, surTexte: (morceau: string) => void): Promise<Part[]> {
  const flux = await ouvrirFlux(demande);
  const parts: Part[] = [];

  for await (const morceau of flux) {
    for (const part of morceau.candidates?.[0]?.content?.parts ?? []) {
      parts.push(part); // conservées telles quelles (avec leur « thoughtSignature »)
      if (part.text && !part.thought) surTexte(part.text);
    }
  }
  return parts;
}
