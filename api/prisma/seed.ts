// Remplit la base avec des comptes de test (commande : npm run db:seed).
// Le mot de passe est lu dans .env (SEED_MOT_DE_PASSE) : il n'apparaît
// jamais dans le code ni sur GitHub.
import { hacherMotDePasse } from "../src/services/auth.service.js";
import { prisma } from "../src/lib/prisma.js";

const motDePasse = process.env.SEED_MOT_DE_PASSE;
if (!motDePasse) throw new Error("Ajoutez SEED_MOT_DE_PASSE dans api/.env");

const comptes = [
  { pseudo: "animateur", email: "animateur@cineclub.test", role: "ANIMATEUR" },
  { pseudo: "membre", email: "membre@cineclub.test", role: "MEMBRE" },
] as const;

const hache = await hacherMotDePasse(motDePasse);

for (const compte of comptes) {
  // upsert : crée le compte s'il n'existe pas, sinon remet son mot de passe.
  await prisma.membre.upsert({
    where: { email: compte.email },
    update: { motDePasseHache: hache, role: compte.role },
    create: { ...compte, motDePasseHache: hache },
  });
  console.log(`✔ ${compte.email} (${compte.role})`);
}

await prisma.$disconnect();
