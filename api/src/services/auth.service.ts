// Logique métier de l'authentification : vérifier un mot de passe,
// fabriquer et lire les jetons JWT. Ne connaît rien à HTTP.
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { ErreurHttp } from "../erreurs.js";
import type { Membre, Role } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

// Contenu du jeton : l'identifiant du membre (sub) et son rôle.
interface ContenuJeton {
  sub: string;
  role: Role;
}

// Ce que l'API renvoie d'un membre : jamais le mot de passe haché.
export type MembrePublic = Pick<Membre, "id" | "pseudo" | "email" | "role">;

function versPublic(m: Membre): MembrePublic {
  return { id: m.id, pseudo: m.pseudo, email: m.email, role: m.role };
}

export async function connecter(email: string, motDePasse: string) {
  const membre = await prisma.membre.findUnique({ where: { email: email.toLowerCase() } });

  // Même message que l'email soit inconnu ou le mot de passe faux :
  // on ne révèle pas quels emails sont inscrits.
  const valide = membre !== null && (await bcrypt.compare(motDePasse, membre.motDePasseHache));
  if (!valide) throw new ErreurHttp(401, "Email ou mot de passe incorrect");

  const contenu: ContenuJeton = { sub: String(membre.id), role: membre.role };
  const jeton = jwt.sign(contenu, config.JWT_SECRET, {
    expiresIn: config.JWT_DUREE as jwt.SignOptions["expiresIn"],
  });

  return { jeton, membre: versPublic(membre) };
}

// Vérifie la signature et la date d'expiration du jeton.
export function lireJeton(jeton: string): { id: number; role: Role } {
  try {
    const contenu = jwt.verify(jeton, config.JWT_SECRET) as unknown as ContenuJeton;
    return { id: Number(contenu.sub), role: contenu.role };
  } catch {
    throw new ErreurHttp(401, "Session expirée ou invalide, reconnectez-vous");
  }
}

export async function trouverMembre(id: number): Promise<MembrePublic> {
  const membre = await prisma.membre.findUnique({ where: { id } });
  if (!membre) throw new ErreurHttp(401, "Compte introuvable");
  return versPublic(membre);
}

// Utilisée par le script de seed (et plus tard par la création de comptes).
export function hacherMotDePasse(motDePasse: string) {
  return bcrypt.hash(motDePasse, 12);
}
