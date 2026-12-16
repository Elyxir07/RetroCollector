//! Composant serveur : la coque est une image, l'écran reçoit le formulaire
import type { ReactNode } from "react";

type GameBoyProps = {
  children: ReactNode;
  image: string;
  variante: "connexion" | "inscription";
};

export default function GameBoy({ children, image, variante }: GameBoyProps) {
  return (
    <div
      className={`gameboy gameboy-${variante}`}
      style={{ backgroundImage: `url(${image})` }}
    >
      <div className="gameboy-ecran">{children}</div>
    </div>
  );
}
