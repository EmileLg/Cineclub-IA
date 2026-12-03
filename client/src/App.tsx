// Plan du site : associe chaque adresse à une page (React Router).
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Gabarit } from "./composants/Gabarit";
import { RouteProtegee } from "./composants/RouteProtegee";
import { FournisseurAuth } from "./contexte/FournisseurAuth";
import { PageConnexion } from "./pages/PageConnexion";
import { PageChat } from "./pages/PageChat";
import { PageProfil } from "./pages/PageProfil";
import { PageSeances } from "./pages/PageSeances";

export default function App() {
  return (
    <FournisseurAuth>
      <BrowserRouter>
        <Routes>
          <Route path="/connexion" element={<PageConnexion />} />

          {/* Pages réservées aux membres connectés, avec la barre de navigation */}
          <Route element={<RouteProtegee />}>
            <Route element={<Gabarit />}>
              <Route path="/" element={<PageChat />} />
              <Route path="/seances" element={<PageSeances />} />
              <Route path="/profil" element={<PageProfil />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FournisseurAuth>
  );
}
