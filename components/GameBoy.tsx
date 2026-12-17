//! Composant serveur : la coque est une image, l'écran reçoit le formulaire
import { ViewTransition, type ReactNode } from "react";

type GameBoyProps = {
  children: ReactNode;
  image: string;
  variante: "connexion" | "inscription";
};

export default function GameBoy({ children, image, variante }: GameBoyProps) {
  const ecran = <div className="gameboy-ecran">{children}</div>;

  return (
    <div
      className={`gameboy gameboy-${variante}`}
      style={{ backgroundImage: `url(${image})` }}
    >
      {variante === "connexion" ? (
        <ViewTransition name="retro-display" share="morph" default="none">
          {ecran}
        </ViewTransition>
      ) : (
        ecran
      )}
    </div>
  );
}
