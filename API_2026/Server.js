/* eslint @typescript-eslint/no-require-imports: "off" */

// Charge les variables avant d'importer la connexion à la base de données.
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const config = require("./bdd.js");
const { verifierAdmin, verifierConnexion } = require("./auth.js");

const app = express();
const port = 8000;

// Autorise le site Next.js local à appeler cette API.
app.use(cors({ origin: "http://localhost:3000" }));

// Permet à Express de lire les données JSON envoyées par le formulaire.
app.use(express.json());

function dateValide(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const dateParsee = new Date(`${date}T00:00:00.000Z`);
  return (
    !Number.isNaN(dateParsee.getTime()) &&
    dateParsee.toISOString().slice(0, 10) === date
  );
}

function prixValide(prix) {
  return (
    typeof prix === "number" &&
    Number.isFinite(prix) &&
    prix >= 0 &&
    prix <= 99999999.99 &&
    Number(prix.toFixed(2)) === prix
  );
}

function verifierImageUrl(imageUrl) {
  if (imageUrl === undefined || imageUrl === null || imageUrl === "") {
    return { url: null };
  }

  if (typeof imageUrl !== "string") {
    return { erreur: "L'URL du visuel doit être une adresse HTTPS valide." };
  }

  const valeur = imageUrl.trim();
  if (!valeur) return { url: null };
  if (valeur.length > 500) {
    return { erreur: "L'URL du visuel ne peut pas dépasser 500 caractères." };
  }

  try {
    const url = new URL(valeur);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "raw.githubusercontent.com" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname === "/"
    ) {
      return {
        erreur:
          "Utilise une URL HTTPS d'image hébergée sur raw.githubusercontent.com.",
      };
    }

    return { url: url.href };
  } catch {
    return { erreur: "L'URL du visuel doit être une adresse HTTPS valide." };
  }
}

function executerTransaction(res, nomOperation, messageErreur, operation) {
  const connexion = config.creerConnexion();

  connexion.beginTransaction((transactionErr) => {
    if (transactionErr) {
      console.error(
        `Erreur au démarrage de l'opération ${nomOperation} (${transactionErr.code || "inconnue"}).`,
      );
      return connexion.end(() =>
        res.status(500).json({ error: messageErreur }),
      );
    }

    const terminer = (erreur, statut, message) => {
      if (erreur && statut >= 500) {
        console.error(
          `Erreur pendant l'opération ${nomOperation} (${erreur.code || "inconnue"}).`,
        );
      }

      if (statut >= 400) {
        return connexion.rollback((rollbackErr) => {
          if (rollbackErr) {
            console.error(
              `Erreur lors de l'annulation de ${nomOperation} (${rollbackErr.code || "inconnue"}).`,
            );
          }
          return connexion.end(() =>
            res.status(statut).json({ error: message }),
          );
        });
      }

      return connexion.commit((commitErr) => {
        if (commitErr) {
          console.error(
            `Erreur lors de la validation de ${nomOperation} (${commitErr.code || "inconnue"}).`,
          );
          return connexion.rollback((rollbackErr) => {
            if (rollbackErr) {
              console.error(
                `Erreur lors de l'annulation de ${nomOperation} (${rollbackErr.code || "inconnue"}).`,
              );
            }
            return connexion.end(() =>
              res.status(500).json({ error: messageErreur }),
            );
          });
        }

        return connexion.end(() =>
          res.status(statut).json({ message }),
        );
      });
    };

    operation(connexion, terminer);
  });
}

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

app.get("/catalogue", verifierConnexion, (req, res) => {
  const sqlJeux =
    "SELECT j.id_jeux, j.nom, j.image_url, DATE_FORMAT(j.annee, '%Y-%m-%d') AS date_sortie, DATE_FORMAT(j.annee, '%Y') AS annee, j.prix_achat, j.prix_marche, j.id_categories, ca.libelle AS categorie, j.id_etat, e.libelle AS etat, COALESCE(GROUP_CONCAT(DISTINCT c.nom ORDER BY c.nom SEPARATOR '||'), '') AS consoles, COALESCE(GROUP_CONCAT(DISTINCT p.id_consoles ORDER BY p.id_consoles SEPARATOR '||'), '') AS ids_consoles FROM jeux j JOIN categories ca ON ca.id_categories = j.id_categories JOIN etat e ON e.id_etat = j.id_etat LEFT JOIN posseder p ON p.id_jeux = j.id_jeux LEFT JOIN consoles c ON c.id_consoles = p.id_consoles GROUP BY j.id_jeux, j.nom, j.image_url, j.annee, j.prix_achat, j.prix_marche, j.id_categories, ca.libelle, j.id_etat, e.libelle ORDER BY j.nom";
  const sqlConsoles =
    "SELECT c.id_consoles, c.nom, c.image_url, DATE_FORMAT(c.annee, '%Y-%m-%d') AS date_sortie, DATE_FORMAT(c.annee, '%Y') AS annee, c.prix_achat, c.prix_marche, c.couleurs, c.id_etat, e.libelle AS etat, COUNT(DISTINCT p.id_jeux) AS nombre_jeux FROM consoles c JOIN etat e ON e.id_etat = c.id_etat LEFT JOIN posseder p ON p.id_consoles = c.id_consoles GROUP BY c.id_consoles, c.nom, c.image_url, c.annee, c.prix_achat, c.prix_marche, c.couleurs, c.id_etat, e.libelle ORDER BY c.nom";

  config.query(sqlJeux, (jeuxErr, lignesJeux) => {
    if (jeuxErr) {
      console.error("Erreur lors du chargement des jeux du catalogue.");
      return res
        .status(500)
        .json({ error: "Impossible de charger les jeux du catalogue." });
    }

    config.query(sqlConsoles, (consolesErr, lignesConsoles) => {
      if (consolesErr) {
        console.error("Erreur lors du chargement des consoles du catalogue.");
        return res
          .status(500)
          .json({ error: "Impossible de charger les consoles du catalogue." });
      }

      return res.json({
        role: Number(req.utilisateur.role),
        jeux: lignesJeux.map((jeu) => ({
          id: Number(jeu.id_jeux),
          nom: jeu.nom,
          image_url: jeu.image_url || null,
          date_sortie: jeu.date_sortie,
          annee: jeu.annee,
          prix_achat: Number(jeu.prix_achat),
          prix_marche: Number(jeu.prix_marche),
          id_categories: Number(jeu.id_categories),
          categorie: jeu.categorie,
          id_etat: Number(jeu.id_etat),
          etat: jeu.etat,
          consoles: jeu.consoles ? jeu.consoles.split("||") : [],
          ids_consoles: jeu.ids_consoles
            ? jeu.ids_consoles.split("||").map(Number)
            : [],
        })),
        consoles: lignesConsoles.map((consoleInfo) => ({
          id: Number(consoleInfo.id_consoles),
          nom: consoleInfo.nom,
          image_url: consoleInfo.image_url || null,
          date_sortie: consoleInfo.date_sortie,
          annee: consoleInfo.annee,
          prix_achat: Number(consoleInfo.prix_achat),
          prix_marche: Number(consoleInfo.prix_marche),
          couleurs: consoleInfo.couleurs,
          id_etat: Number(consoleInfo.id_etat),
          etat: consoleInfo.etat,
          nombre_jeux: Number(consoleInfo.nombre_jeux),
        })),
      });
    });
  });
});

app.get("/admin/options-ajout", verifierAdmin, (req, res) => {
  config.query(
    "SELECT id_categories, libelle FROM categories ORDER BY libelle",
    (categoriesErr, categories) => {
      if (categoriesErr) {
        console.error("Erreur lors du chargement des catégories.");
        return res
          .status(500)
          .json({ error: "Impossible de charger les catégories." });
      }

      config.query(
        "SELECT id_etat, libelle FROM etat ORDER BY id_etat",
        (etatsErr, etats) => {
          if (etatsErr) {
            console.error("Erreur lors du chargement des états.");
            return res
              .status(500)
              .json({ error: "Impossible de charger les états." });
          }

          config.query(
            "SELECT id_consoles, nom FROM consoles ORDER BY nom",
            (consolesErr, consoles) => {
              if (consolesErr) {
                console.error("Erreur lors du chargement des consoles.");
                return res
                  .status(500)
                  .json({ error: "Impossible de charger les consoles." });
              }

              return res.json({
                categories: categories.map((categorie) => ({
                  id: Number(categorie.id_categories),
                  libelle: categorie.libelle,
                })),
                etats: etats.map((etat) => ({
                  id: Number(etat.id_etat),
                  libelle: etat.libelle,
                })),
                consoles: consoles.map((consoleInfo) => ({
                  id: Number(consoleInfo.id_consoles),
                  nom: consoleInfo.nom,
                })),
              });
            },
          );
        },
      );
    },
  );
});

app.post("/admin/consoles", verifierAdmin, (req, res) => {
  const donnees = req.body || {};
  const nom = typeof donnees.nom === "string" ? donnees.nom.trim() : "";
  const { annee, prix_achat, prix_marche, id_etat } = donnees;
  const couleurs =
    typeof donnees.couleurs === "string" ? donnees.couleurs.trim() : "";
  const image = verifierImageUrl(donnees.image_url);

  if (!nom || nom.length > 100) {
    return res
      .status(400)
      .json({ error: "Le nom de la console est requis (100 caractères max)." });
  }
  if (!dateValide(annee)) {
    return res.status(400).json({ error: "La date de sortie est invalide." });
  }
  if (!prixValide(prix_achat) || !prixValide(prix_marche)) {
    return res
      .status(400)
      .json({ error: "Les prix doivent être des montants positifs valides." });
  }
  if (!Number.isInteger(id_etat) || id_etat < 1) {
    return res.status(400).json({ error: "Sélectionne un état valide." });
  }
  if (donnees.couleurs != null && typeof donnees.couleurs !== "string") {
    return res.status(400).json({ error: "Le champ couleurs est invalide." });
  }
  if (couleurs.length > 100) {
    return res
      .status(400)
      .json({ error: "Les couleurs ne peuvent pas dépasser 100 caractères." });
  }
  if (image.erreur) {
    return res.status(400).json({ error: image.erreur });
  }

  config.query(
    "SELECT id_etat FROM etat WHERE id_etat = ?",
    [id_etat],
    (etatErr, etats) => {
      if (etatErr) {
        console.error("Erreur lors de la vérification de l'état.");
        return res
          .status(500)
          .json({ error: "Impossible de vérifier l'état sélectionné." });
      }
      if (etats.length === 0) {
        return res.status(400).json({ error: "L'état sélectionné n'existe pas." });
      }

      config.query(
        "INSERT INTO consoles (nom, annee, prix_achat, prix_marche, couleurs, id_etat, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          nom,
          annee,
          prix_achat,
          prix_marche,
          couleurs || null,
          id_etat,
          image.url,
        ],
        (insertErr, resultat) => {
          if (insertErr) {
            console.error(
              `Erreur lors de l'ajout d'une console (${insertErr.code || "inconnue"}).`,
            );
            return res
              .status(500)
              .json({ error: "Impossible d'enregistrer la console." });
          }

          return res.status(201).json({
            id: Number(resultat.insertId),
            message: "Console enregistrée.",
          });
        },
      );
    },
  );
});

app.post("/admin/jeux", verifierAdmin, (req, res) => {
  const donnees = req.body || {};
  const nom = typeof donnees.nom === "string" ? donnees.nom.trim() : "";
  const {
    annee,
    prix_achat,
    prix_marche,
    id_categories,
    id_etat,
    ids_consoles,
  } = donnees;
  const image = verifierImageUrl(donnees.image_url);

  if (!nom || nom.length > 100) {
    return res
      .status(400)
      .json({ error: "Le nom du jeu est requis (100 caractères max)." });
  }
  if (!dateValide(annee)) {
    return res.status(400).json({ error: "La date de sortie est invalide." });
  }
  if (!prixValide(prix_achat) || !prixValide(prix_marche)) {
    return res
      .status(400)
      .json({ error: "Les prix doivent être des montants positifs valides." });
  }
  if (
    !Number.isInteger(id_categories) ||
    id_categories < 1 ||
    !Number.isInteger(id_etat) ||
    id_etat < 1
  ) {
    return res
      .status(400)
      .json({ error: "Sélectionne une catégorie et un état valides." });
  }
  if (
    ids_consoles !== undefined &&
    (!Array.isArray(ids_consoles) ||
      !ids_consoles.every((id) => Number.isInteger(id) && id > 0))
  ) {
    return res.status(400).json({ error: "La sélection de consoles est invalide." });
  }
  if (image.erreur) {
    return res.status(400).json({ error: image.erreur });
  }

  const consolesSelectionnees = [...new Set(ids_consoles || [])];
  const sqlReferences =
    "SELECT (SELECT COUNT(*) FROM categories WHERE id_categories = ?) AS categorie_valide, (SELECT COUNT(*) FROM etat WHERE id_etat = ?) AS etat_valide";

  config.query(
    sqlReferences,
    [id_categories, id_etat],
    (referencesErr, references) => {
      if (referencesErr) {
        console.error("Erreur lors de la vérification des références du jeu.");
        return res
          .status(500)
          .json({ error: "Impossible de vérifier la catégorie et l'état." });
      }
      if (
        Number(references[0].categorie_valide) !== 1 ||
        Number(references[0].etat_valide) !== 1
      ) {
        return res
          .status(400)
          .json({ error: "La catégorie ou l'état sélectionné n'existe pas." });
      }

      const insererJeu = () => {
        config.query(
          "INSERT INTO jeux (nom, annee, prix_achat, prix_marche, id_categories, id_etat, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [
            nom,
            annee,
            prix_achat,
            prix_marche,
            id_categories,
            id_etat,
            image.url,
          ],
          (insertErr, resultat) => {
            if (insertErr) {
              console.error(
                `Erreur lors de l'ajout d'un jeu (${insertErr.code || "inconnue"}).`,
              );
              return res
                .status(500)
                .json({ error: "Impossible d'enregistrer le jeu." });
            }

            const idJeu = Number(resultat.insertId);
            if (consolesSelectionnees.length === 0) {
              return res.status(201).json({
                id: idJeu,
                message: "Jeu enregistré.",
              });
            }

            const marqueurs = consolesSelectionnees
              .map(() => "(?, ?)")
              .join(", ");
            const valeurs = consolesSelectionnees.flatMap((idConsole) => [
              idConsole,
              idJeu,
            ]);

            config.query(
              `INSERT INTO posseder (id_consoles, id_jeux) VALUES ${marqueurs}`,
              valeurs,
              (associationErr) => {
                if (!associationErr) {
                  return res.status(201).json({
                    id: idJeu,
                    message: "Jeu enregistré.",
                  });
                }

                console.error(
                  `Erreur lors de l'association des consoles au jeu (${associationErr.code || "inconnue"}).`,
                );
                config.query(
                  "DELETE FROM jeux WHERE id_jeux = ?",
                  [idJeu],
                  (suppressionErr) => {
                    if (suppressionErr) {
                      console.error(
                        `Erreur lors du nettoyage du jeu (${suppressionErr.code || "inconnue"}).`,
                      );
                      return res.status(500).json({
                        error:
                          "Le jeu a été enregistré, mais les consoles n'ont pas pu lui être associées.",
                      });
                    }

                    return res.status(500).json({
                      error:
                        "Impossible d'associer les consoles; le jeu n'a pas été conservé.",
                    });
                  },
                );
              },
            );
          },
        );
      };

      if (consolesSelectionnees.length === 0) {
        return insererJeu();
      }

      const marqueurs = consolesSelectionnees.map(() => "?").join(", ");
      config.query(
        `SELECT id_consoles FROM consoles WHERE id_consoles IN (${marqueurs})`,
        consolesSelectionnees,
        (consolesErr, consoles) => {
          if (consolesErr) {
            console.error("Erreur lors de la vérification des consoles.");
            return res
              .status(500)
              .json({ error: "Impossible de vérifier les consoles sélectionnées." });
          }
          if (consoles.length !== consolesSelectionnees.length) {
            return res
              .status(400)
              .json({ error: "Une des consoles sélectionnées n'existe pas." });
          }

          return insererJeu();
        },
      );
    },
  );
});

app.put("/admin/jeux/:id", verifierAdmin, (req, res) => {
  const idJeu = Number(req.params.id);
  const donnees = req.body || {};
  const nom = typeof donnees.nom === "string" ? donnees.nom.trim() : "";
  const {
    annee,
    prix_achat,
    prix_marche,
    id_categories,
    id_etat,
    ids_consoles,
  } = donnees;
  const image = verifierImageUrl(donnees.image_url);

  if (!Number.isInteger(idJeu) || idJeu < 1) {
    return res.status(400).json({ error: "Identifiant de jeu invalide." });
  }
  if (!nom || nom.length > 100) {
    return res
      .status(400)
      .json({ error: "Le nom du jeu est requis (100 caractères max)." });
  }
  if (!dateValide(annee)) {
    return res.status(400).json({ error: "La date de sortie est invalide." });
  }
  if (!prixValide(prix_achat) || !prixValide(prix_marche)) {
    return res
      .status(400)
      .json({ error: "Les prix doivent être des montants positifs valides." });
  }
  if (
    !Number.isInteger(id_categories) ||
    id_categories < 1 ||
    !Number.isInteger(id_etat) ||
    id_etat < 1
  ) {
    return res
      .status(400)
      .json({ error: "Sélectionne une catégorie et un état valides." });
  }
  if (
    ids_consoles !== undefined &&
    (!Array.isArray(ids_consoles) ||
      !ids_consoles.every((id) => Number.isInteger(id) && id > 0))
  ) {
    return res.status(400).json({ error: "La sélection de consoles est invalide." });
  }
  if (image.erreur) {
    return res.status(400).json({ error: image.erreur });
  }

  const consolesSelectionnees = [...new Set(ids_consoles || [])];
  const sqlReferences =
    "SELECT (SELECT COUNT(*) FROM categories WHERE id_categories = ?) AS categorie_valide, (SELECT COUNT(*) FROM etat WHERE id_etat = ?) AS etat_valide";

  config.query(
    sqlReferences,
    [id_categories, id_etat],
    (referencesErr, references) => {
      if (referencesErr) {
        console.error("Erreur lors de la vérification des références du jeu.");
        return res
          .status(500)
          .json({ error: "Impossible de vérifier la catégorie et l'état." });
      }
      if (
        Number(references[0].categorie_valide) !== 1 ||
        Number(references[0].etat_valide) !== 1
      ) {
        return res
          .status(400)
          .json({ error: "La catégorie ou l'état sélectionné n'existe pas." });
      }

      const mettreAJourJeu = () => {
        executerTransaction(
          res,
          "modification du jeu",
          "Impossible de modifier le jeu.",
          (connexion, terminer) => {
            connexion.query(
              "SELECT id_jeux FROM jeux WHERE id_jeux = ? FOR UPDATE",
              [idJeu],
              (lectureErr, jeux) => {
                if (lectureErr) {
                  return terminer(
                    lectureErr,
                    500,
                    "Impossible de vérifier le jeu.",
                  );
                }
                if (jeux.length === 0) {
                  return terminer(null, 404, "Jeu introuvable.");
                }

                connexion.query(
                  "UPDATE jeux SET nom = ?, annee = ?, prix_achat = ?, prix_marche = ?, id_categories = ?, id_etat = ?, image_url = ? WHERE id_jeux = ?",
                  [
                    nom,
                    annee,
                    prix_achat,
                    prix_marche,
                    id_categories,
                    id_etat,
                    image.url,
                    idJeu,
                  ],
                  (updateErr) => {
                    if (updateErr) {
                      return terminer(
                        updateErr,
                        500,
                        "Impossible de modifier le jeu.",
                      );
                    }

                    connexion.query(
                      "DELETE FROM posseder WHERE id_jeux = ?",
                      [idJeu],
                      (suppressionErr) => {
                        if (suppressionErr) {
                          return terminer(
                            suppressionErr,
                            500,
                            "Impossible de mettre à jour les consoles associées.",
                          );
                        }

                        if (consolesSelectionnees.length === 0) {
                          return terminer(null, 200, "Modifications enregistrées.");
                        }

                        const marqueurs = consolesSelectionnees
                          .map(() => "(?, ?)")
                          .join(", ");
                        const valeurs = consolesSelectionnees.flatMap(
                          (idConsole) => [idConsole, idJeu],
                        );
                        connexion.query(
                          `INSERT INTO posseder (id_consoles, id_jeux) VALUES ${marqueurs}`,
                          valeurs,
                          (associationErr) => {
                            if (associationErr) {
                              return terminer(
                                associationErr,
                                500,
                                "Impossible de mettre à jour les consoles associées.",
                              );
                            }
                            return terminer(null, 200, "Modifications enregistrées.");
                          },
                        );
                      },
                    );
                  },
                );
              },
            );
          },
        );
      };

      if (consolesSelectionnees.length === 0) {
        return mettreAJourJeu();
      }

      const marqueurs = consolesSelectionnees.map(() => "?").join(", ");
      config.query(
        `SELECT id_consoles FROM consoles WHERE id_consoles IN (${marqueurs})`,
        consolesSelectionnees,
        (consolesErr, consoles) => {
          if (consolesErr) {
            console.error("Erreur lors de la vérification des consoles.");
            return res
              .status(500)
              .json({ error: "Impossible de vérifier les consoles sélectionnées." });
          }
          if (consoles.length !== consolesSelectionnees.length) {
            return res
              .status(400)
              .json({ error: "Une des consoles sélectionnées n'existe pas." });
          }
          return mettreAJourJeu();
        },
      );
    },
  );
});

app.put("/admin/consoles/:id", verifierAdmin, (req, res) => {
  const idConsole = Number(req.params.id);
  const donnees = req.body || {};
  const nom = typeof donnees.nom === "string" ? donnees.nom.trim() : "";
  const { annee, prix_achat, prix_marche, id_etat } = donnees;
  const couleurs =
    typeof donnees.couleurs === "string" ? donnees.couleurs.trim() : "";
  const image = verifierImageUrl(donnees.image_url);

  if (!Number.isInteger(idConsole) || idConsole < 1) {
    return res.status(400).json({ error: "Identifiant de console invalide." });
  }
  if (!nom || nom.length > 100) {
    return res
      .status(400)
      .json({ error: "Le nom de la console est requis (100 caractères max)." });
  }
  if (!dateValide(annee)) {
    return res.status(400).json({ error: "La date de sortie est invalide." });
  }
  if (!prixValide(prix_achat) || !prixValide(prix_marche)) {
    return res
      .status(400)
      .json({ error: "Les prix doivent être des montants positifs valides." });
  }
  if (!Number.isInteger(id_etat) || id_etat < 1) {
    return res.status(400).json({ error: "Sélectionne un état valide." });
  }
  if (donnees.couleurs != null && typeof donnees.couleurs !== "string") {
    return res.status(400).json({ error: "Le champ couleurs est invalide." });
  }
  if (couleurs.length > 100) {
    return res
      .status(400)
      .json({ error: "Les couleurs ne peuvent pas dépasser 100 caractères." });
  }
  if (image.erreur) {
    return res.status(400).json({ error: image.erreur });
  }

  config.query(
    "SELECT id_etat FROM etat WHERE id_etat = ?",
    [id_etat],
    (etatErr, etats) => {
      if (etatErr) {
        console.error("Erreur lors de la vérification de l'état.");
        return res
          .status(500)
          .json({ error: "Impossible de vérifier l'état sélectionné." });
      }
      if (etats.length === 0) {
        return res.status(400).json({ error: "L'état sélectionné n'existe pas." });
      }

      executerTransaction(
        res,
        "modification de la console",
        "Impossible de modifier la console.",
        (connexion, terminer) => {
          connexion.query(
            "SELECT id_consoles FROM consoles WHERE id_consoles = ? FOR UPDATE",
            [idConsole],
            (lectureErr, consoles) => {
              if (lectureErr) {
                return terminer(
                  lectureErr,
                  500,
                  "Impossible de vérifier la console.",
                );
              }
              if (consoles.length === 0) {
                return terminer(null, 404, "Console introuvable.");
              }

              connexion.query(
                "UPDATE consoles SET nom = ?, annee = ?, prix_achat = ?, prix_marche = ?, couleurs = ?, id_etat = ?, image_url = ? WHERE id_consoles = ?",
                [
                  nom,
                  annee,
                  prix_achat,
                  prix_marche,
                  couleurs || null,
                  id_etat,
                  image.url,
                  idConsole,
                ],
                (updateErr) => {
                  if (updateErr) {
                    return terminer(
                      updateErr,
                      500,
                      "Impossible de modifier la console.",
                    );
                  }
                  return terminer(null, 200, "Modifications enregistrées.");
                },
              );
            },
          );
        },
      );
    },
  );
});

function supprimerElementCatalogue(
  res,
  table,
  colonneId,
  colonneLien,
  idElement,
  libelle,
) {
  const id = Number(idElement);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: `Identifiant de ${libelle} invalide.` });
  }

  return executerTransaction(
    res,
    `suppression ${libelle}`,
    `Impossible de supprimer ${libelle}.`,
    (connexion, terminer) => {
      connexion.query(
        `SELECT ${colonneId} FROM ${table} WHERE ${colonneId} = ? FOR UPDATE`,
        [id],
        (lectureErr, elements) => {
          if (lectureErr) {
            return terminer(lectureErr, 500, `Impossible de vérifier ${libelle}.`);
          }
          if (elements.length === 0) {
            return terminer(null, 404, `${libelle} introuvable.`);
          }

          connexion.query(
            `DELETE FROM posseder WHERE ${colonneLien} = ?`,
            [id],
            (liensErr) => {
              if (liensErr) {
                return terminer(
                  liensErr,
                  500,
                  `Impossible de supprimer ${libelle}.`,
                );
              }

              connexion.query(
                `DELETE FROM ${table} WHERE ${colonneId} = ?`,
                [id],
                (suppressionErr, resultat) => {
                  if (suppressionErr) {
                    return terminer(
                      suppressionErr,
                      500,
                      `Impossible de supprimer ${libelle}.`,
                    );
                  }
                  if (resultat.affectedRows === 0) {
                    return terminer(null, 404, `${libelle} introuvable.`);
                  }
                  return terminer(
                    null,
                    200,
                    `${libelle} supprimé du catalogue.`,
                  );
                },
              );
            },
          );
        },
      );
    },
  );
}

app.delete("/admin/jeux/:id", verifierAdmin, (req, res) =>
  supprimerElementCatalogue(
    res,
    "jeux",
    "id_jeux",
    "id_jeux",
    req.params.id,
    "jeu",
  ),
);

app.delete("/admin/consoles/:id", verifierAdmin, (req, res) =>
  supprimerElementCatalogue(
    res,
    "consoles",
    "id_consoles",
    "id_consoles",
    req.params.id,
    "console",
  ),
);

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
