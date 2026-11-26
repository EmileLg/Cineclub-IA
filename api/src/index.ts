// Point d'entrée en développement : démarre le serveur HTTP.
import { app } from "./app.js";

const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  console.log(`API CinéClub IA : http://localhost:${port}/api/sante`);
});
