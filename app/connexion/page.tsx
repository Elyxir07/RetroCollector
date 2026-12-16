//! Page d'accueil : titre + 2 Game Boy côte à côte
import type { Metadata } from "next";
import GameBoy from "@/components/GameBoy";
import FormConnexion from "@/components/FormConnexion";
import FormInscription from "@/components/FormInscription";

export const metadata: Metadata = {
  title: "Bienvenue sur Retro Collector",
};

export default function Accueil() {
  return (
    <main className="accueil">
      <h1>Bienvenue sur Retro Collector</h1>

      <div className="consoles">
        <GameBoy image="/gameboy-connexion.png" variante="connexion">
          <FormConnexion />
        </GameBoy>

        <GameBoy image="/gameboy-inscription.png" variante="inscription">
          <FormInscription />
        </GameBoy>
      </div>
    </main>
  );
}
