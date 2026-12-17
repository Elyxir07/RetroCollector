"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ReponseConnexion = {
  error?: string;
  token?: string;
  role?: number;
};

export default function FormConnexion() {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [transitionEnCours, setTransitionEnCours] = useState(false);

  useEffect(() => {
    router.prefetch("/accueil", { kind: "full" });
    router.prefetch("/accueil/admin", { kind: "full" });
  }, [router]);

  // Envoie les identifiants au serveur Express, sans accéder à MySQL depuis le navigateur.
  async function seConnecter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setEnCours(true);

    const donnees = new FormData(event.currentTarget);

    try {
      const reponse = await fetch("http://localhost:8000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: donnees.get("email"),
          // Le nom envoyé correspond à celui attendu par l'API du cours.
          mot_de_passe: donnees.get("password"),
        }),
      });

      const resultat: ReponseConnexion = await reponse.json();

      if (resultat.error) {
        setErreur(resultat.error);
        return;
      }

      if (!resultat.token) {
        setErreur("L'API n'a pas confirmé la connexion.");
        return;
      }

      if (typeof resultat.role !== "number") {
        setErreur("L'API n'a pas renvoyé le rôle du compte.");
        return;
      }

      // Le jeton sert aux appels admin ; le serveur vérifie aussi le rôle.
      sessionStorage.setItem("retrocollector-token", resultat.token);
      const destination = resultat.role === 1 ? "/accueil/admin" : "/accueil";

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        router.replace(destination);
        return;
      }

      setTransitionEnCours(true);
      document.documentElement.classList.add("retro-booting");
      const gameboy = document.querySelector<HTMLElement>(".gameboy-connexion");
      const screen = gameboy?.querySelector<HTMLElement>(".gameboy-ecran");

      if (gameboy && screen) {
        const bounds = screen.getBoundingClientRect();
        const offsetX = window.innerWidth / 2 - (bounds.left + bounds.width / 2);
        const offsetY = window.innerHeight / 2 - (bounds.top + bounds.height / 2);

        gameboy.style.setProperty("--screen-offset-x", `${offsetX}px`);
        gameboy.style.setProperty("--screen-offset-y", `${offsetY}px`);
        gameboy.style.setProperty("--screen-offset-mid-x", `${offsetX * 0.42}px`);
        gameboy.style.setProperty("--screen-offset-mid-y", `${offsetY * 0.42}px`);
      }

      window.setTimeout(() => {
        router.replace(destination);
        window.setTimeout(() => {
          document.documentElement.classList.remove("retro-booting");
        }, 900);
      }, 1800);
    } catch {
      setErreur("Impossible de contacter l'API. Vérifie qu'elle est démarrée.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={seConnecter}>
      <h2>Connexion</h2>

      <label htmlFor="connexion-email">Email :</label>
      <input
        id="connexion-email"
        type="email"
        name="email"
        placeholder="user@example.com"
        autoComplete="email"
        required
      />

      <label htmlFor="connexion-password">Mot de passe :</label>
      <input
        id="connexion-password"
        type="password"
        name="password"
        autoComplete="current-password"
        required
      />

      <button type="submit" disabled={enCours || transitionEnCours}>
        {transitionEnCours
          ? "Ouverture de la cartouche..."
          : enCours
            ? "Connexion..."
            : "Se connecter"}
      </button>

      {erreur && <p role="alert">{erreur}</p>}
      <p>Press START to login</p>
    </form>
  );
}
