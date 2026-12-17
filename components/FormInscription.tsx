"use client";

import { useState, type FormEvent } from "react";

type ReponseInscription = {
  error?: string;
  message?: string;
};

export default function FormInscription() {
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  // Envoie les informations à Express pour que le mot de passe soit hashé côté serveur.
  async function sinscrire(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setMessage("");
    setEnCours(true);

    const form = event.currentTarget;
    const donnees = new FormData(form);
    const motDePasse = donnees.get("password");
    const confirmation = donnees.get("confirmPassword");

    if (
      typeof motDePasse !== "string" ||
      typeof confirmation !== "string" ||
      motDePasse !== confirmation
    ) {
      setErreur("Les mots de passe ne correspondent pas.");
      setEnCours(false);
      return;
    }

    try {
      const reponse = await fetch("http://localhost:8000/inscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pseudo: String(donnees.get("pseudo") ?? ""),
          email: String(donnees.get("email") ?? ""),
          mot_de_passe: motDePasse,
          confirmation,
        }),
      });

      const resultat: ReponseInscription = await reponse.json();

      if (resultat.error) {
        setErreur(resultat.error);
        return;
      }

      setMessage(resultat.message || "Inscription réussie.");
      const gameboy = form.closest(".gameboy-inscription");
      if (gameboy) {
        gameboy.classList.remove("gameboy-success");
        requestAnimationFrame(() => gameboy.classList.add("gameboy-success"));
        window.setTimeout(
          () => gameboy.classList.remove("gameboy-success"),
          1000,
        );
      }
      form.reset();
    } catch {
      setErreur("Impossible de contacter l'API. Vérifie qu'elle est démarrée.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={sinscrire}>
      <h2>Inscription</h2>

      <label htmlFor="inscription-pseudo">Pseudo :</label>
      <input
        id="inscription-pseudo"
        type="text"
        name="pseudo"
        placeholder="PlayerOne"
        required
      />

      <label htmlFor="inscription-email">Email :</label>
      <input
        id="inscription-email"
        type="email"
        name="email"
        placeholder="user@example.com"
        autoComplete="email"
        required
      />

      <label htmlFor="inscription-password">Mot de passe :</label>
      <input
        id="inscription-password"
        type="password"
        name="password"
        autoComplete="new-password"
        required
      />

      <label htmlFor="inscription-confirm-password">Confirmer MDP :</label>
      <input
        id="inscription-confirm-password"
        type="password"
        name="confirmPassword"
        autoComplete="new-password"
        required
      />

      <button type="submit" disabled={enCours}>
        {enCours ? "Inscription..." : "S'inscrire"}
      </button>

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <p>Press START to register</p>
    </form>
  );
}
