// Page /connexion (UC0 – S'authentifier).
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../contexte/AuthContexte";

export function PageConnexion() {
  const { membre, connexion } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  // Page d'où l'on vient (mémorisée par RouteProtegee), sinon le chat.
  const destination = (location.state as { depuis?: string } | null)?.depuis ?? "/";

  if (membre) return <Navigate to={destination} replace />;

  async function soumettre(e: FormEvent) {
    e.preventDefault(); // empêche le rechargement de la page
    setErreur(null);
    setEnvoi(true);
    try {
      await connexion(email, motDePasse);
      navigate(destination, { replace: true });
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Erreur inattendue");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <main className="page-connexion">
      <form className="carte" onSubmit={soumettre}>
        <h1>🎬 CinéClub IA</h1>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button type="submit" disabled={envoi}>
          {envoi ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}
