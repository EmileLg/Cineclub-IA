// Ajoute la propriété `req.membre` au type Request d'Express.
// Elle est remplie par le middleware d'authentification.
import type { Role } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      membre?: { id: number; role: Role };
    }
  }
}

export {};
