// Mise en page commune aux pages connectées : barre de navigation en haut,
// contenu de la page courante en dessous (<Outlet />).
import { NavLink, Outlet } from "react-router";
import { useAuth } from "../contexte/AuthContexte";

export function Gabarit() {
  const { membre, deconnexion } = useAuth();

  return (
    <>
      <header className="barre">
        <strong className="logo">🎬 CinéClub IA</strong>
        <nav>
          <NavLink to="/" end>Chat</NavLink>
          <NavLink to="/seances">Séances</NavLink>
          <NavLink to="/profil">Profil</NavLink>
        </nav>
        <span className="utilisateur">
          {membre?.pseudo}
          {membre?.role === "ANIMATEUR" && <span className="badge">animateur</span>}
          <button onClick={deconnexion}>Déconnexion</button>
        </span>
      </header>
      <main className="contenu">
        <Outlet />
      </main>
    </>
  );
}
