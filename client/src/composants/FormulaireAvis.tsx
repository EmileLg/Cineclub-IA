// Formulaire d'avis : note de 1 à 5 étoiles et critique facultative.
import { useState, type FormEvent } from "react";

interface Props {
  noteInitiale?: number;
  commentaireInitial?: string;
  onValider: (note: number, commentaire: string) => Promise<void>;
  onAnnuler: () => void;
}

export function FormulaireAvis({ noteInitiale = 0, commentaireInitial = "", onValider, onAnnuler }: Props) {
  const [note, setNote] = useState(noteInitiale);
  const [commentaire, setCommentaire] = useState(commentaireInitial);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (note < 1) return setErreur("Choisissez une note");
    try {
      await onValider(note, commentaire.trim());
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Erreur");
    }
  }

  return (
    <form className="formulaire-avis" onSubmit={soumettre}>
      <div className="etoiles" role="radiogroup" aria-label="Note">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={note === n}
            aria-label={`${n} sur 5`}
            className={n <= note ? "etoile pleine" : "etoile"}
            onClick={() => setNote(n)}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        value={commentaire}
        onChange={(e) => setCommentaire(e.target.value)}
        placeholder="Votre critique (facultatif)"
        rows={2}
      />
      {erreur && <p className="erreur">{erreur}</p>}
      <div className="ligne">
        <button type="submit">Enregistrer</button>
        <button type="button" className="secondaire" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

// Affichage en lecture seule : ★★★★☆
export function Etoiles({ note }: { note: number }) {
  return (
    <span className="etoiles-lecture" aria-label={`${note} sur 5`}>
      {"★".repeat(note)}
      <span className="eteintes">{"★".repeat(5 - note)}</span>
    </span>
  );
}
