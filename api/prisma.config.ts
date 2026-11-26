// Configuration de la ligne de commande Prisma (migrate, studio, generate).
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --env-file=.env prisma/seed.ts",
  },
  // Les migrations passent par la connexion DIRECTE à Neon :
  // le pooler (PgBouncer) ne supporte pas toutes les opérations de migration.
  // (Valeur vide tolérée pour que `prisma generate` marche aussi sur Vercel.)
  datasource: { url: process.env.DIRECT_URL ?? "" },
});
