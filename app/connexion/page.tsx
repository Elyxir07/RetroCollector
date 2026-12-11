import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connexion",
};

export default function Connexion() {
  return (
    <div>
      <h1>Connexion</h1>
      <Link href="/">Accueil</Link>
    </div>
  );
}
