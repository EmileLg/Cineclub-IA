// Client Prisma unique, partagé par toute l'API.
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";

// À l'exécution on passe par le pooler Neon (DATABASE_URL).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });

// Vrai si l'erreur vient d'une contrainte d'unicité (@@unique, @@id) :
// c'est ainsi que la base signale « déjà voté », « déjà proposé »…
export function estDoublon(erreur: unknown): boolean {
  return erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002";
}
