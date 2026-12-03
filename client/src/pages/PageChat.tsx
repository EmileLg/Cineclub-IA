// Page / (UC1 – Obtenir une recommandation) : conversation avec l'agent.
// À gauche la liste des conversations, à droite les messages et la zone de saisie.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ActionsFilm } from "../composants/ActionsFilm";
import { CarteFilm } from "../composants/CarteFilm";
import { useAuth } from "../contexte/AuthContexte";
import { apiChat } from "../services/api";
import type { FilmRecommande, ResumeConversation } from "../types";

// Message affiché (la réponse de l'agent se remplit au fur et à mesure).
interface MessageAffiche {
  cle: string;
  role: "UTILISATEUR" | "AGENT";
  contenu: string;
  films: FilmRecommande[];
  enCours?: boolean;
  erreur?: string;
}

const SUGGESTIONS = [
  "Un thriller des années 90 dans le style de Se7en",
  "Une comédie feel-good pour ce soir",
  "Un film d'animation japonais poétique",
  "Un classique de science-fiction à faire découvrir au club",
];

export function PageChat() {
  const { membre } = useAuth();
  const [conversations, setConversations] = useState<ResumeConversation[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageAffiche[]>([]);
  const [saisie, setSaisie] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const finDesMessages = useRef<HTMLDivElement>(null);
  const compteur = useRef(0);

  // Liste des conversations au chargement de la page
  useEffect(() => {
    apiChat.conversations().then(setConversations).catch(() => {});
  }, []);

  // Défilement automatique vers le dernier message
  useEffect(() => {
    finDesMessages.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function ouvrirConversation(id: number) {
    if (envoi) return;
    setConversationId(id);
    const historique = await apiChat.conversation(id);
    setMessages(historique.map((m) => ({ cle: String(m.id), role: m.role, contenu: m.contenu, films: m.films })));
  }

  function nouvelleConversation() {
    if (envoi) return;
    setConversationId(null);
    setMessages([]);
  }

  async function supprimerConversation(id: number) {
    if (!confirm("Supprimer cette conversation ?")) return;
    await apiChat.supprimer(id);
    setConversations((c) => c.filter((x) => x.id !== id));
    if (id === conversationId) nouvelleConversation();
  }

  // Modifie le dernier message (la réponse de l'agent en cours d'écriture).
  function modifierDernier(modif: (m: MessageAffiche) => MessageAffiche) {
    setMessages((liste) => [...liste.slice(0, -1), modif(liste[liste.length - 1]!)]);
  }

  async function envoyer(texte: string) {
    const contenu = texte.trim();
    if (!contenu || envoi) return;
    setSaisie("");
    setEnvoi(true);
    const cle = `local-${++compteur.current}`; // clé unique pour React
    setMessages((liste) => [
      ...liste,
      { cle: cle + "u", role: "UTILISATEUR", contenu, films: [] },
      { cle: cle + "a", role: "AGENT", contenu: "", films: [], enCours: true },
    ]);

    try {
      await apiChat.envoyer(contenu, conversationId, {
        surConversation: (id) => {
          if (id !== conversationId) {
            setConversationId(id);
            apiChat.conversations().then(setConversations).catch(() => {});
          }
        },
        surTexte: (morceau) => modifierDernier((m) => ({ ...m, contenu: m.contenu + morceau })),
        surFilms: (films) => modifierDernier((m) => ({ ...m, films: [...m.films, ...films] })),
      });
      modifierDernier((m) => ({ ...m, enCours: false }));
    } catch (e) {
      const erreur = e instanceof Error ? e.message : "Erreur inattendue";
      modifierDernier((m) => ({ ...m, enCours: false, erreur }));
    } finally {
      setEnvoi(false);
    }
  }

  function soumettre(e: FormEvent) {
    e.preventDefault();
    envoyer(saisie);
  }

  // Entrée envoie, Maj+Entrée va à la ligne
  function touche(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      envoyer(saisie);
    }
  }

  return (
    <div className="page-chat">
      <aside className="liste-conversations">
        <button onClick={nouvelleConversation} disabled={envoi}>+ Nouvelle conversation</button>
        <ul>
          {conversations.map((c) => (
            <li key={c.id} className={c.id === conversationId ? "active" : ""}>
              <button className="lien" onClick={() => ouvrirConversation(c.id)} title={c.titre}>
                {c.titre}
              </button>
              <button className="supprimer" onClick={() => supprimerConversation(c.id)} aria-label="Supprimer">
                ×
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="zone-chat">
        <div className="messages">
          {messages.length === 0 && (
            <div className="accueil-chat">
              <h1>Bonjour {membre?.pseudo} 👋</h1>
              <p>Décrivez l'envie du moment, je vous propose de vrais films à voir ou à proposer au club.</p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="secondaire" onClick={() => envoyer(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.cle} className={`message ${m.role === "UTILISATEUR" ? "utilisateur" : "agent"}`}>
              {(m.contenu || m.enCours) && (
                <div className="bulle">
                  {m.contenu}
                  {m.enCours && !m.contenu && <span className="points">L'agent cherche des films</span>}
                </div>
              )}
              {m.films.length > 0 && (
                <div className="films-recommandes">
                  {m.films.map((f) => (
                    <CarteFilm key={f.tmdbId} film={f} justification={f.justification}>
                      <ActionsFilm film={f} argumentaire={f.justification} />
                    </CarteFilm>
                  ))}
                </div>
              )}
              {m.erreur && <p className="erreur">{m.erreur}</p>}
            </div>
          ))}
          <div ref={finDesMessages} />
        </div>

        <form className="zone-saisie" onSubmit={soumettre}>
          <textarea
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={touche}
            placeholder="Ex. : un film de casse avec beaucoup de suspense…"
            rows={2}
            maxLength={2000}
          />
          <button type="submit" disabled={envoi || !saisie.trim()}>{envoi ? "…" : "Envoyer"}</button>
        </form>
      </section>
    </div>
  );
}
