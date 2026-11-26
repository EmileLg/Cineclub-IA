// Configuration de la ligne de commande Prisma (migrate, studio, generate).
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Les migrations passent par la connexion DIRECTE à Neon :
  // le pooler (PgBouncer) ne supporte pas toutes les opérations de migration.
  datasource: { url: env("DIRECT_URL") },
});
