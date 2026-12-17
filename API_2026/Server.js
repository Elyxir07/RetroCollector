/* eslint @typescript-eslint/no-require-imports: "off" */

// Charge les variables avant d'importer la connexion à la base de données.
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const config = require("./bdd.js");
const { verifierAdmin } = require("./auth.js");

const app = express();
const port = 8000;

// Autorise le site Next.js local à appeler cette API.
app.use(cors({ origin: "http://localhost:3000" }));

// Permet à Express de lire les données JSON envoyées par le formulaire.
app.use(express.json());

// Vérifie l'adresse e-mail et le mot de passe dans la table utilisateurs.
app.post("/login", (req, res) => {
  const { email, mot_de_passe } = req.body || {};

  if (
    typeof email !== "string" ||
    typeof mot_de_passe !== "string" ||
    !email.trim() ||
    !mot_de_passe
  ) {
    return res.json({ error: "Email et mot de passe requis" });
  }

  // Les noms ci-dessous correspondent au dump SQL RetroCollector.
  const sql =
    "SELECT id_utilisateur, email, mdp, id_roles, valide FROM utilisateurs WHERE email = ?";

  config.query(sql, [email.trim().toLowerCase()], async (err, resultat) => {
    if (err) {
      console.error("Erreur lors de la recherche de l'utilisateur.");
      return res.json({ error: "Erreur lors de la connexion" });
    }

    if (resultat.length === 0) {
      return res.json({ error: "Email ou mot de passe incorrect" });
    }

    const utilisateur = resultat[0];

    try {
      // Le dump PHP utilise $2y$ ; bcrypt pour Node attend le préfixe équivalent $2b$.
      const hashCompatible = utilisateur.mdp.startsWith("$2y$")
        ? `$2b$${utilisateur.mdp.slice(4)}`
        : utilisateur.mdp;

      // mdp contient un hash : on compare le mot de passe saisi au hash.
      const motDePasseValide = await bcrypt.compare(
        mot_de_passe,
        hashCompatible,
      );

      if (!motDePasseValide) {
        return res.json({ error: "Email ou mot de passe incorrect" });
      }

      if (Number(utilisateur.valide) !== 1) {
        return res.json({
          error: "Ton compte attend la validation d'un administrateur.",
        });
      }

      const secret = process.env.JWT_SECRET_KEY;

      if (!secret) {
        console.error("JWT_SECRET_KEY manque dans le fichier .env de l'API.");
        return res.json({ error: "Configuration de l'API incomplète" });
      }

      // Le jeton est créé uniquement après la vérification du mot de passe.
      const token = jwt.sign(
        {
          id: utilisateur.id_utilisateur,
          email: utilisateur.email,
          role: utilisateur.id_roles,
        },
        secret,
        { expiresIn: process.env.JWT_EXPIRES_IN || "10min" },
      );

      return res.json({
        message: "Connexion réussie",
        token,
        role: Number(utilisateur.id_roles),
      });
    } catch {
      console.error("Erreur pendant la vérification du mot de passe.");
      return res.json({ error: "Erreur lors de la vérification du mot de passe" });
    }
  });
});

// Crée un compte visiteur et enregistre son mot de passe sous forme de hash.
app.post("/inscription", async (req, res) => {
  const { pseudo, email, mot_de_passe, confirmation } = req.body || {};

  if (
    typeof pseudo !== "string" ||
    typeof email !== "string" ||
    typeof mot_de_passe !== "string" ||
    typeof confirmation !== "string" ||
    !pseudo.trim() ||
    !email.trim() ||
    !mot_de_passe
  ) {
    return res.json({ error: "Tous les champs sont requis" });
  }

  if (mot_de_passe !== confirmation) {
    return res.json({ error: "Les mots de passe ne correspondent pas" });
  }

  try {
    const motDePasseHash = await bcrypt.hash(mot_de_passe, 10);
    const sql =
      "INSERT INTO utilisateurs (email, mdp, pseudo, id_roles) VALUES (?, ?, ?, ?)";

    config.query(
      sql,
      [email.trim().toLowerCase(), motDePasseHash, pseudo.trim(), 2],
      (err) => {
        if (err?.code === "ER_DUP_ENTRY") {
          return res.json({ error: "Cette adresse e-mail est déjà utilisée" });
        }

        if (err) {
          console.error("Erreur lors de la création du compte.");
          return res.json({ error: "Impossible de créer le compte" });
        }

        return res.json({
          message:
            "Inscription reçue. Un administrateur doit valider ton compte avant la connexion.",
        });
      },
    );
  } catch {
    console.error("Erreur pendant le hachage du mot de passe.");
    return res.json({ error: "Impossible de créer le compte" });
  }
});

// Retourne uniquement les inscriptions qui attendent une validation admin.
app.get("/admin/inscriptions", verifierAdmin, (req, res) => {
  const sqlDemandes =
    "SELECT id_utilisateur, pseudo, email FROM utilisateurs WHERE valide = 0 AND id_roles = 2 ORDER BY id_utilisateur";
  const sqlStatistiques =
    "SELECT (SELECT COUNT(*) FROM jeux) AS total_jeux, (SELECT COUNT(*) FROM consoles) AS total_consoles, (SELECT COUNT(*) FROM utilisateurs WHERE id_roles = 2 AND valide = 1) AS total_membres, (SELECT COUNT(*) FROM utilisateurs WHERE id_roles = 2 AND valide = 0) AS en_attente";
  const sqlRepartitionConsoles =
    "SELECT c.nom, COUNT(DISTINCT p.id_jeux) AS nombre_jeux FROM consoles c LEFT JOIN posseder p ON p.id_consoles = c.id_consoles GROUP BY c.id_consoles, c.nom HAVING COUNT(DISTINCT p.id_jeux) > 0 ORDER BY nombre_jeux DESC, c.nom ASC";

  config.query(sqlDemandes, (err, demandes) => {
    if (err) {
      console.error("Erreur lors du chargement des inscriptions en attente.");
      return res.json({ error: "Impossible de charger les inscriptions" });
    }

    config.query(sqlStatistiques, (statistiquesErr, lignesStatistiques) => {
      if (statistiquesErr) {
        console.error("Erreur lors du chargement des statistiques utilisateurs.");
        return res.json({ error: "Impossible de charger les statistiques" });
      }

      const stats = lignesStatistiques[0];

      config.query(
        sqlRepartitionConsoles,
        (repartitionErr, lignesRepartition) => {
          if (repartitionErr) {
            console.error("Erreur lors du chargement des jeux par console.");
            return res.json({
              error: "Impossible de charger la répartition des jeux",
            });
          }

          return res.json({
            demandes,
            statistiques: {
              total_jeux: Number(stats.total_jeux),
              total_consoles: Number(stats.total_consoles),
              total_membres: Number(stats.total_membres),
              en_attente: Number(stats.en_attente),
            },
            repartition: lignesRepartition.map((ligne) => ({
              nom: ligne.nom,
              nombre_jeux: Number(ligne.nombre_jeux),
            })),
          });
        },
      );
    });
  });
});

// Retourne les jeux et consoles de la collection pour les administrateurs.
app.get("/admin/collection", verifierAdmin, (req, res) => {
  const sqlJeux =
    "SELECT j.id_jeux, j.nom, j.image_url, DATE_FORMAT(j.annee, '%Y') AS annee, j.prix_achat, j.prix_marche, ca.libelle AS categorie, e.libelle AS etat, COALESCE(GROUP_CONCAT(DISTINCT c.nom ORDER BY c.nom SEPARATOR '||'), '') AS consoles FROM jeux j JOIN categories ca ON ca.id_categories = j.id_categories JOIN etat e ON e.id_etat = j.id_etat LEFT JOIN posseder p ON p.id_jeux = j.id_jeux LEFT JOIN consoles c ON c.id_consoles = p.id_consoles GROUP BY j.id_jeux, j.nom, j.image_url, j.annee, j.prix_achat, j.prix_marche, ca.libelle, e.libelle ORDER BY j.nom";
  const sqlConsoles =
    "SELECT c.id_consoles, c.nom, c.image_url, DATE_FORMAT(c.annee, '%Y') AS annee, c.prix_achat, c.prix_marche, c.couleurs, e.libelle AS etat, COUNT(DISTINCT p.id_jeux) AS nombre_jeux FROM consoles c JOIN etat e ON e.id_etat = c.id_etat LEFT JOIN posseder p ON p.id_consoles = c.id_consoles GROUP BY c.id_consoles, c.nom, c.image_url, c.annee, c.prix_achat, c.prix_marche, c.couleurs, e.libelle ORDER BY c.nom";

  config.query(sqlJeux, (jeuxErr, lignesJeux) => {
    if (jeuxErr) {
      console.error("Erreur lors du chargement des jeux de la collection.");
      return res.json({ error: "Impossible de charger les jeux" });
    }

    config.query(sqlConsoles, (consolesErr, lignesConsoles) => {
      if (consolesErr) {
        console.error("Erreur lors du chargement des consoles de la collection.");
        return res.json({ error: "Impossible de charger les consoles" });
      }

      return res.json({
        jeux: lignesJeux.map((jeu) => ({
          id: Number(jeu.id_jeux),
          nom: jeu.nom,
          image_url: jeu.image_url || null,
          annee: jeu.annee,
          prix_achat: Number(jeu.prix_achat),
          prix_marche: Number(jeu.prix_marche),
          categorie: jeu.categorie,
          etat: jeu.etat,
          consoles: jeu.consoles ? jeu.consoles.split("||") : [],
        })),
        consoles: lignesConsoles.map((consoleInfo) => ({
          id: Number(consoleInfo.id_consoles),
          nom: consoleInfo.nom,
          image_url: consoleInfo.image_url || null,
          annee: consoleInfo.annee,
          prix_achat: Number(consoleInfo.prix_achat),
          prix_marche: Number(consoleInfo.prix_marche),
          couleurs: consoleInfo.couleurs,
          etat: consoleInfo.etat,
          nombre_jeux: Number(consoleInfo.nombre_jeux),
        })),
      });
    });
  });
});

// Active le compte visiteur choisi par l'administrateur.
app.post("/admin/inscriptions/:id/valider", verifierAdmin, (req, res) => {
  const idUtilisateur = Number(req.params.id);

  if (!Number.isInteger(idUtilisateur) || idUtilisateur < 1) {
    return res.json({ error: "Identifiant de compte invalide" });
  }

  const sql =
    "UPDATE utilisateurs SET valide = 1 WHERE id_utilisateur = ? AND id_roles = 2 AND valide = 0";

  config.query(sql, [idUtilisateur], (err, resultat) => {
    if (err) {
      console.error("Erreur lors de la validation de l'inscription.");
      return res.json({ error: "Impossible de valider cette inscription" });
    }

    if (resultat.affectedRows === 0) {
      return res.json({
        error: "Cette inscription est introuvable ou déjà validée",
      });
    }

    return res.json({ message: "Compte validé" });
  });
});

// Démarre l'API après la déclaration de ses routes.
app.listen(port, () => {
  console.log(`API active sur http://localhost:${port}`);
});
