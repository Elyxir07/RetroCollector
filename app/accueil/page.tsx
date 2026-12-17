import Link from "next/link";
import { ViewTransition } from "react";
import BoutonDeconnexion from "@/components/BoutonDeconnexion";

export default function AccueilMembre() {
  return (
    <main className="membre-console">
      <div className="membre-coque">
        <ViewTransition name="retro-display" share="morph" default="none">
          <div className="membre-ecran">
            <nav className="membre-navigation" aria-label="Navigation principale">
              <Link href="/accueil" aria-current="page">
                Accueil
              </Link>
              <Link href="/liste/jeux">Catalogue</Link>
              <span
                className="membre-navigation-indisponible"
                aria-disabled="true"
                title="La messagerie avec l'administrateur n'est pas encore disponible."
              >
                Discuter avec l’admin
              </span>
            </nav>

            <section className="membre-contenu" aria-labelledby="titre-membre">
              <article className="membre-carte">
                <header className="membre-carte-entete">
                  <span aria-hidden="true">◆</span>
                  <h1 id="titre-membre">Retro Collector</h1>
                  <span aria-hidden="true">◆</span>
                </header>

                <div className="membre-message">
                  <p className="membre-bienvenue">
                    Merci de votre inscription à RETRO COLLECTOR
                  </p>
                  <p>
                    Veuillez respecter les conditions et règles du site afin de
                    passer d’agréables discussions autour de la même passion.
                  </p>
                  <span className="membre-mentions">Mentions légales</span>
                </div>
              </article>
            </section>
          </div>
        </ViewTransition>
      </div>
    </main>
  );
}
