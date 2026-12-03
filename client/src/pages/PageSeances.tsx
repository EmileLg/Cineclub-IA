// Page /seances (UC2 – Préparer une séance) : séances, propositions, votes.
// L'animateur peut en plus créer une séance et clôturer le vote.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CarteFilm } from "../composants/CarteFilm";
import { RechercheFilm } from "../composants/RechercheFilm";
import { useAuth } from "../contexte/AuthContexte";
import { apiSeances } from "../services/api";
import type { Film, Seance } from "../types";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function PageSeances() {
  const { membre } = useAuth();
  const estAnimateur = membre?.role === "ANIMATEUR";
  const [seances, setSeances] = useState<Seance[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  const recharger = useCallback(() => {
    apiSeances.lister().then(setSeances).catch((e) => setErreur(e.message));
  }, []);

  useEffect(recharger, [recharger]);

  // Exécute une action puis recharge la liste ; affiche l'erreur éventuelle.
  async function action(fn: () => Promise<unknown>) {
    setErreur(null);
    try {
      await fn();
      recharger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur inattendue");
    }
  }

  return (
    <div className="page-seances">
      <h1>Séances du club</h1>
      {estAnimateur && <FormulaireSeance onCreer={(d) => action(() => apiSeances.creer(d))} />}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {seances.length === 0 && <p className="vide">Aucune séance pour le moment.</p>}
      {seances.map((s) => (
        <CarteSeance key={s.id} seance={s} estAnimateur={estAnimateur} action={action} />
      ))}
    </div>
  );
}

// ---------- Une séance ----------

interface PropsCarte {
  seance: Seance;
  estAnimateur: boolean;
  action: (fn: () => Promise<unknown>) => Promise<void>;
}

function CarteSeance({ seance: s, estAnimateur, action }: PropsCarte) {
  const [proposition, setProposition] = useState<{ film: Film; argumentaire: string } | null>(null);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const totalVotes = s.propositions.reduce((t, p) => t + p.nbVotes, 0);

  async function envoyerProposition(e: FormEvent) {
    e.preventDefault();
    if (!proposition) return;
    await action(() => apiSeances.proposer(s.id, proposition.film.tmdbId, proposition.argumentaire));
    setProposition(null);
    setRechercheOuverte(false);
  }

  return (
    <section className="panneau seance">
      <header className="entete-seance">
        <div>
          <h2>{formatDate(s.date)}</h2>
          {s.theme && <p className="theme">{s.theme}</p>}
          <p className="meta">
            Animée par {s.animateur} ·{" "}
            {s.ouverte ? `vote jusqu'au ${formatDate(s.dateLimiteVote)}` : s.statut === "CLOTUREE" ? "vote clôturé" : "date limite dépassée"}
          </p>
        </div>
        <span className={s.ouverte ? "badge ouvert" : "badge"}>{s.ouverte ? "ouverte" : s.statut === "CLOTUREE" ? "clôturée" : "en attente de clôture"}</span>
      </header>

      {s.filmRetenu && (
        <div className="film-retenu">
          <h3>🏆 Film retenu</h3>
          <CarteFilm film={s.filmRetenu} compacte />
        </div>
      )}

      <h3>Propositions ({s.propositions.length})</h3>
      {s.propositions.length === 0 && <p className="vide">Aucun film proposé pour l'instant.</p>}
      <ul className="propositions">
        {s.propositions.map((p) => {
          const part = totalVotes ? Math.round((p.nbVotes / totalVotes) * 100) : 0;
          return (
            <li key={p.id}>
              <CarteFilm film={p.film} compacte>
                <div className="detail-proposition">
                  <p className="meta">Proposé par {p.proposeePar}</p>
                  {p.argumentaire && <p className="commentaire">« {p.argumentaire} »</p>}
                  <div className="votes">
                    <div className="jauge"><span style={{ width: `${part}%` }} /></div>
                    <span>{p.nbVotes} vote{p.nbVotes > 1 ? "s" : ""}</span>
                    {s.monVote === p.id && <span className="badge ouvert">mon vote</span>}
                    {s.ouverte && s.monVote === null && (
                      <button onClick={() => action(() => apiSeances.voter(s.id, p.id))}>Voter</button>
                    )}
                  </div>
                </div>
              </CarteFilm>
            </li>
          );
        })}
      </ul>

      {s.ouverte && (
        <div className="proposer">
          {proposition ? (
            <form onSubmit={envoyerProposition}>
              <CarteFilm film={proposition.film} compacte />
              <textarea
                value={proposition.argumentaire}
                onChange={(e) => setProposition({ ...proposition, argumentaire: e.target.value })}
                placeholder="Pourquoi ce film pour cette séance ? (facultatif)"
                rows={2}
              />
              <div className="ligne">
                <button type="submit">Proposer ce film</button>
                <button type="button" className="secondaire" onClick={() => setProposition(null)}>Annuler</button>
              </div>
            </form>
          ) : rechercheOuverte ? (
            <RechercheFilm
              actions={(film) => (
                <button onClick={() => setProposition({ film, argumentaire: "" })}>Choisir</button>
              )}
            />
          ) : (
            <button className="secondaire" onClick={() => setRechercheOuverte(true)}>+ Proposer un film</button>
          )}
        </div>
      )}

      {estAnimateur && s.statut === "OUVERTE" && (
        <div className="cloture">
          <button
            onClick={() =>
              confirm("Clôturer le vote ? Le film le plus voté sera retenu.") && action(() => apiSeances.cloturer(s.id))
            }
          >
            Clôturer le vote
          </button>
        </div>
      )}
    </section>
  );
}

// ---------- Création (animateur) ----------

function FormulaireSeance({ onCreer }: { onCreer: (d: { date: string; dateLimiteVote: string; theme: string }) => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false);
  const [date, setDate] = useState("");
  const [dateLimiteVote, setDateLimiteVote] = useState("");
  const [theme, setTheme] = useState("");

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    // Les champs datetime-local donnent une heure locale : on la convertit en date ISO.
    await onCreer({ date: new Date(date).toISOString(), dateLimiteVote: new Date(dateLimiteVote).toISOString(), theme });
    setOuvert(false);
    setDate("");
    setDateLimiteVote("");
    setTheme("");
  }

  if (!ouvert) {
    return <button onClick={() => setOuvert(true)}>+ Nouvelle séance</button>;
  }
  return (
    <form className="panneau formulaire-seance" onSubmit={soumettre}>
      <h2>Nouvelle séance</h2>
      <label>
        Date de la séance
        <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label>
        Fin des votes
        <input type="datetime-local" value={dateLimiteVote} onChange={(e) => setDateLimiteVote(e.target.value)} required />
      </label>
      <label>
        Thème (facultatif)
        <input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Ex. : Thrillers des années 90" />
      </label>
      <div className="ligne">
        <button type="submit">Créer</button>
        <button type="button" className="secondaire" onClick={() => setOuvert(false)}>Annuler</button>
      </div>
    </form>
  );
}
