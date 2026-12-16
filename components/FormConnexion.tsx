//! Composant client : il gérera la validation plus tard
"use client";

export default function FormConnexion() {
  return (
    <form>
      <h2>Connexion</h2>

      <label htmlFor="connexion-email">Email :</label>
      <input
        id="connexion-email"
        type="email"
        name="email"
        placeholder="user@example.com"
        required
      />

      <label htmlFor="connexion-password">Mot de passe :</label>
      <input id="connexion-password" type="password" name="password" required />

      <button type="submit">Se connecter</button>
      <p>Press START to login</p>
    </form>
  );
}
