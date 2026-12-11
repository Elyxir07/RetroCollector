import Link from "next/link";
import './globals.css';
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: {
      default: 'Retro Collector',
      template: 'Retro Collector - %s',
    },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <nav>
        <div className="nav-gauche">
          <Link className="nav-marque" href="/">
            <img className="nav-logo" src="/img/logo/favicon.png" alt="logo" />
            <span className="nav-titre">Collector</span>
          </Link>
        </div>
        <div className="nav-droite">
          <Link className="nav-marque" href="/connexion">
            <span>Se connecter</span>
          </Link>
          <Link className="nav-marque" href="/inscription">
            <span>S'inscrire</span>
          </Link>
        </div>
      </nav>
      <body>{children}</body>
    </html>
  );
}
