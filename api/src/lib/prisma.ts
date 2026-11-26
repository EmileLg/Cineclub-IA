// Client Prisma unique, partagé par toute l'API.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

// À l'exécution on passe par le pooler Neon (DATABASE_URL).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
