// Erreur « métier » portant un code HTTP. Un service peut faire
// `throw new ErreurHttp(403, "...")` : le gestionnaire d'erreurs
// la transformera en réponse JSON avec le bon code.
export class ErreurHttp extends Error {
  readonly statut: number;

  constructor(statut: number, message: string) {
    super(message);
    this.statut = statut;
  }
}
