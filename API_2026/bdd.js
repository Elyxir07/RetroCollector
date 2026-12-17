/* eslint @typescript-eslint/no-require-imports: "off" */

// Charge les variables du fichier .env de l'API.
require("dotenv").config();

const mysql = require("mysql2");

// Ouvre la connexion MySQL en utilisant les paramètres locaux.
const conn = mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  // Autorise la récupération de la clé RSA uniquement pour une base sur cette machine.
  allowPublicKeyRetrieval:
    process.env.DB_HOST === "127.0.0.1" ||
    process.env.DB_HOST === "localhost",
});

// Évite une erreur MySQL non gérée si le service local n'est pas joignable.
conn.on("error", (error) => {
  console.error(`Erreur de connexion MySQL (${error.code || "inconnue"}).`);
});

module.exports = conn;
