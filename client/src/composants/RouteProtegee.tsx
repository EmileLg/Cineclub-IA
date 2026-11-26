// Garde des pages privées : sans membre connecté, redirige vers /connexion
// en retenant la page demandée pour y revenir après la connexion.
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../contexte/AuthContexte";

export function RouteProtegee() {
  const { membre, chargement } = useAuth();
  const location = useLocation();

  if (chargement) return <p className="centre">Chargement…</p>;
  if (!membre) return <Navigate to="/connexion" replace state={{ depuis: location.pathname }} />;
  return <Outlet />;
}
