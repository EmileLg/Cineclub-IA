// Pages provisoires : elles seront remplacées aux étapes suivantes
// (UC1 chat, UC2 séances, UC3 profil).
import { useAuth } from "../contexte/AuthContexte";

export function PageChat() {
  const { membre } = useAuth();
  return (
    <section>
      <h1>Bonjour {membre?.pseudo} 👋</h1>
      <p>Le chat avec l'agent arrive à l'étape suivante.</p>
    </section>
  );
}

export function PageSeances() {
  return (
    <section>
      <h1>Séances</h1>
      <p>Bientôt : propositions et votes.</p>
    </section>
  );
}

export function PageProfil() {
  return (
    <section>
      <h1>Profil</h1>
      <p>Bientôt : watchlist, films vus et avis.</p>
    </section>
  );
}
