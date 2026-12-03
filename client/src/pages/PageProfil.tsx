// Page /profil (UC3 – Gérer son historique) : watchlist et avis.
import { useCallback, useEffect, useState } from "react";
import { CarteFilm } from "../composants/CarteFilm";
import { Etoiles, FormulaireAvis } from "../composants/FormulaireAvis";
import { RechercheFilm } from "../composants/RechercheFilm";
import { ErreurApi, apiProfil } from "../services/api";
import type { Avis, Film } from "../types";

type Onglet = "watchlist" | "avis";

export function PageProfil() {
  const [onglet, setOnglet] = useState<Onglet>("watchlist");
  const [watchlist, setWatchlist] = useState<Film[]>([]);
  const [avis, setAvis] = useState<Avis[]>([]);
  // Film dont le formulaire d'avis est ouvert (création ou modification)
  const [enEdition, setEnEdition] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const recharger = useCallback(
    () =>
      Promise.all([apiProfil.watchlist(), apiProfil.avis()]).then(([w, a]) => {
        setWatchlist(w);
        setAvis(a);
      }),
    [],
  );

  // Chargement initial
  useEffect(() => {
    Promise.all([apiProfil.watchlist(), apiProfil.avis()])
      .then(([w, a]) => {
        setWatchlist(w);
        setAvis(a);
      })
      .catch((e) => setMessage(e.message));
  }, []);

  async function action(fn: () => Promise<unknown>, succes?: string) {
    setMessage(null);
    try {
      await fn();
      await recharger();
      setEnEdition(null);
      if (succes) setMessage(succes);
    } catch (e) {
      setMessage(e instanceof ErreurApi ? e.message : "Erreur inattendue");
    }
  }

  const dejaNote = (tmdbId: number) => avis.some((a) => a.film.tmdbId === tmdbId);

  return (
    <div className="page-profil">
      <h1>Mon profil cinéphile</h1>

      <section className="panneau">
        <h2>Ajouter un film</h2>
        <RechercheFilm
          actions={(film) =>
            enEdition === film.tmdbId ? (
              <FormulaireAvis
                onValider={(note, commentaire) =>
                  action(() => apiProfil.creerAvis(film.tmdbId, note, commentaire), "Avis enregistré ✓")
                }
                onAnnuler={() => setEnEdition(null)}
              />
            ) : (
              <>
                <button
                  className="secondaire"
                  onClick={() => action(() => apiProfil.ajouterWatchlist(film.tmdbId), "Ajouté à la watchlist ✓")}
                >
                  + Watchlist
                </button>
                {!dejaNote(film.tmdbId) && (
                  <button className="secondaire" onClick={() => setEnEdition(film.tmdbId)}>Je l'ai vu</button>
                )}
              </>
            )
          }
        />
        {message && <p className="info">{message}</p>}
      </section>

      <div className="onglets" role="tablist">
        <button role="tab" aria-selected={onglet === "watchlist"} onClick={() => setOnglet("watchlist")}>
          Watchlist ({watchlist.length})
        </button>
        <button role="tab" aria-selected={onglet === "avis"} onClick={() => setOnglet("avis")}>
          Films vus ({avis.length})
        </button>
      </div>

      {onglet === "watchlist" && (
        <div className="grille">
          {watchlist.length === 0 && <p className="vide">Votre watchlist est vide. Demandez des idées à l'agent !</p>}
          {watchlist.map((film) => (
            <CarteFilm key={film.tmdbId} film={film} compacte>
              {enEdition === film.tmdbId ? (
                <FormulaireAvis
                  onValider={(note, commentaire) => action(() => apiProfil.creerAvis(film.tmdbId, note, commentaire))}
                  onAnnuler={() => setEnEdition(null)}
                />
              ) : (
                <>
                  <button className="secondaire" onClick={() => setEnEdition(film.tmdbId)}>Je l'ai vu</button>
                  <button className="secondaire" onClick={() => action(() => apiProfil.retirerWatchlist(film.tmdbId))}>
                    Retirer
                  </button>
                </>
              )}
            </CarteFilm>
          ))}
        </div>
      )}

      {onglet === "avis" && (
        <div className="grille">
          {avis.length === 0 && <p className="vide">Vous n'avez encore noté aucun film.</p>}
          {avis.map((a) => (
            <CarteFilm key={a.id} film={a.film} compacte>
              {enEdition === a.film.tmdbId ? (
                <FormulaireAvis
                  noteInitiale={a.note}
                  commentaireInitial={a.commentaire ?? ""}
                  onValider={(note, commentaire) =>
                    action(() => apiProfil.modifierAvis(a.film.tmdbId, note, commentaire))
                  }
                  onAnnuler={() => setEnEdition(null)}
                />
              ) : (
                <div className="avis">
                  <Etoiles note={a.note} />
                  {a.commentaire && <p className="commentaire">« {a.commentaire} »</p>}
                  <div className="ligne">
                    <button className="secondaire" onClick={() => setEnEdition(a.film.tmdbId)}>Modifier</button>
                    <button
                      className="secondaire"
                      onClick={() => confirm("Supprimer cet avis ?") && action(() => apiProfil.supprimerAvis(a.film.tmdbId))}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              )}
            </CarteFilm>
          ))}
        </div>
      )}
    </div>
  );
}
