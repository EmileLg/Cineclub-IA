// Point d'entrée de l'API.
// - En local : démarre un serveur HTTP sur le port 3000.
// - Sur Vercel : la plateforme importe ce fichier et utilise l'application
//   exportée par défaut comme fonction serverless (pas de app.listen).
import { app } from "./app.js";

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(`API CinéClub IA : http://localhost:${port}/api/sante`);
  });
}

export default app;
