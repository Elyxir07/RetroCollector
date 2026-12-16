//! Composant client : il gérera la validation plus tard
"use client";

export default function FormInscription() {
  return (
    <form>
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
        required
      />

      <label htmlFor="inscription-password">Mot de passe :</label>
      <input
        id="inscription-password"
        type="password"
        name="password"
        required
      />

      <label htmlFor="inscription-confirm-password">Confirmer MDP :</label>
      <input
        id="inscription-confirm-password"
        type="password"
        name="confirmPassword"
        required
      />

      <button type="submit">S'inscrire</button>
      <p>Press START to register</p>
    </form>
  );
}
