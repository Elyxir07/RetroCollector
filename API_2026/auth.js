/* eslint @typescript-eslint/no-require-imports: "off" */

const jwt = require("jsonwebtoken");

// Vérifie le jeton envoyé dans l'en-tête Authorization.
function verifierConnexion(req, res, next) {
  const authorization = req.headers.authorization;
  const secret = process.env.JWT_SECRET_KEY;

  if (!authorization || !authorization.startsWith("Bearer ") || !secret) {
    return res.json({ error: "Connexion requise" });
  }

  try {
    req.utilisateur = jwt.verify(authorization.slice(7), secret);
    return next();
  } catch {
    return res.json({ error: "Session invalide, reconnecte-toi" });
  }
}

// Seuls les comptes dont le rôle vaut 1 peuvent utiliser les routes admin.
function verifierAdmin(req, res, next) {
  return verifierConnexion(req, res, () => {
    if (Number(req.utilisateur.role) !== 1) {
      return res.json({ error: "Cette action est réservée à l'administrateur" });
    }

    return next();
  });
}

module.exports = { verifierAdmin, verifierConnexion };
