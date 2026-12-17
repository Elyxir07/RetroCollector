"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BoutonDeconnexion from "@/components/BoutonDeconnexion";

type JeuCollection = {
  id: number;
  nom: string;
  image_url: string | null;
  annee: string;
  prix_achat: number;
  prix_marche: number;
  categorie: string;
  etat: string;
  consoles: string[];
};

type ConsoleCollection = {
  id: number;
  nom: string;
  image_url: string | null;
  annee: string;
  prix_achat: number;
  prix_marche: number;
  couleurs: string | null;
  etat: string;
  nombre_jeux: number;
};

type ReponseCollection = {
  error?: string;
  jeux?: JeuCollection[];
  consoles?: ConsoleCollection[];
};

type PaginationProps = {
  page: number;
  nombrePages: number;
  nomListe: string;
  changerPage: (page: number) => void;
};

const API_URL = "http://localhost:8000";
const ELEMENTS_PAR_PAGE = 4;
const MAX_PAGES_AFFICHEES = 5;
const formateurPrix = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

function obtenirPagesAffichees(page: number, nombrePages: number) {
  if (nombrePages <= MAX_PAGES_AFFICHEES) {
    return Array.from({ length: nombrePages }, (_, index) => index + 1);
  }

  if (page <= 3) {
    return [1, 2, 3, 4, "points-fin", nombrePages] as const;
  }

  if (page >= nombrePages - 2) {
    return [
      1,
      "points-debut",
      nombrePages - 3,
      nombrePages - 2,
      nombrePages - 1,
      nombrePages,
    ] as const;
  }

  return [
    1,
    "points-debut",
    page - 1,
    page,
    page + 1,
    "points-fin",
    nombrePages,
  ] as const;
}

function telechargerCollection(
  jeux: JeuCollection[],
  consoles: ConsoleCollection[],
  format: "csv" | "json",
) {
  let contenu: string;
  let typeFichier: string;

  if (format === "json") {
    contenu = JSON.stringify({ jeux, consoles }, null, 2);
    typeFichier = "application/json;charset=utf-8";
  } else {
    const lignes: (string | number)[][] = [
      [
        "Type",
        "Nom",
        "Année",
        "Console(s)",
        "Catégorie",
        "État",
        "Couleurs",
        "Prix d'achat",
        "Valeur de marché",
      ],
      ...jeux.map((jeu) => [
        "Jeu",
        jeu.nom,
        jeu.annee,
        jeu.consoles.join(", "),
        jeu.categorie,
        jeu.etat,
        "",
        jeu.prix_achat,
        jeu.prix_marche,
      ]),
      ...consoles.map((consoleInfo) => [
        "Console",
        consoleInfo.nom,
        consoleInfo.annee,
        `${consoleInfo.nombre_jeux} jeux`,
        "",
        consoleInfo.etat,
        consoleInfo.couleurs ?? "",
        consoleInfo.prix_achat,
        consoleInfo.prix_marche,
      ]),
    ];
    const echapperCSV = (valeur: string | number) => {
      const texte = String(valeur);
      const securise = /^[=+\-@]/.test(texte.trimStart())
        ? `'${texte}`
        : texte;
      return `"${securise.replace(/"/g, '""')}"`;
    };

    contenu = `\uFEFF${lignes
      .map((ligne) => ligne.map(echapperCSV).join(";"))
      .join("\r\n")}`;
    typeFichier = "text/csv;charset=utf-8";
  }

  const url = URL.createObjectURL(new Blob([contenu], { type: typeFichier }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = `retrocollector-collection.${format}`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Pagination({
  page,
  nombrePages,
  nomListe,
  changerPage,
}: PaginationProps) {
  const pagesAffichees = obtenirPagesAffichees(page, nombrePages);

  return (
    <nav
      className="collection-pagination"
      aria-label={`Pagination ${nomListe}`}
    >
      <button
        type="button"
        disabled={page === 1}
        onClick={() => changerPage(page - 1)}
      >
        ‹ Préc
      </button>
      {pagesAffichees.map((item, index) =>
        typeof item === "number" ? (
          <button
            key={item}
            type="button"
            aria-current={item === page ? "page" : undefined}
            onClick={() => changerPage(item)}
          >
            {item}
          </button>
        ) : (
          <span
            className="collection-pagination-ellipsis"
            key={`${item}-${index}`}
            aria-hidden="true"
          >
            …
          </span>
        ),
      )}
      <button
        type="button"
        disabled={page === nombrePages}
        onClick={() => changerPage(page + 1)}
      >
        Suiv ›
      </button>
    </nav>
  );
}

export default function CollectionAdmin() {
  const router = useRouter();
  const [jeux, setJeux] = useState<JeuCollection[]>([]);
  const [consoles, setConsoles] = useState<ConsoleCollection[]>([]);
  const [pageJeux, setPageJeux] = useState(1);
  const [pageConsoles, setPageConsoles] = useState(1);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let actif = true;

    async function chargerCollection() {
      const token = sessionStorage.getItem("retrocollector-token");

      if (!token) {
        router.replace("/connexion");
        return;
      }

      try {
        const reponse = await fetch(`${API_URL}/admin/collection`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const resultat: ReponseCollection = await reponse.json();

        if (!actif) return;

        if (resultat.error) {
          setErreur(resultat.error);
          return;
        }

        setJeux(resultat.jeux ?? []);
        setConsoles(resultat.consoles ?? []);
      } catch {
        if (actif) {
          setErreur("Impossible de charger la collection depuis l'API.");
        }
      } finally {
        if (actif) setChargement(false);
      }
    }

    void chargerCollection();

    return () => {
      actif = false;
    };
  }, [router]);

  const nombrePagesJeux = Math.max(
    1,
    Math.ceil(jeux.length / ELEMENTS_PAR_PAGE),
  );
  const nombrePagesConsoles = Math.max(
    1,
    Math.ceil(consoles.length / ELEMENTS_PAR_PAGE),
  );
  const jeuxVisibles = jeux.slice(
    (pageJeux - 1) * ELEMENTS_PAR_PAGE,
    pageJeux * ELEMENTS_PAR_PAGE,
  );
  const consolesVisibles = consoles.slice(
    (pageConsoles - 1) * ELEMENTS_PAR_PAGE,
    pageConsoles * ELEMENTS_PAR_PAGE,
  );

  return (
    <main className="admin-console">
      <div className="admin-coque">
        <div className="admin-ecran">
          <nav className="admin-navigation" aria-label="Navigation principale">
            <Link href="/accueil/admin">Accueil</Link>
            <span aria-current="page">Collection</span>
            <Link href="/liste/jeux">Catalogue</Link>
            <Link href="/accueil/admin#demandes">Admin</Link>
            <BoutonDeconnexion />
          </nav>

          <div className="collection-contenu">
            <header className="collection-entete">
              <h1>Collection</h1>
              <p>
                {jeux.length} jeux · {consoles.length} consoles enregistrés
              </p>
            </header>

            <div className="collection-actions">
              <Link
                className="collection-action collection-action-jeu"
                href="/crud/ajouter/jeu"
              >
                + Ajouter un nouveau jeu
              </Link>
              <details className="collection-export">
                <summary>Exporter CSV/JSON</summary>
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      telechargerCollection(jeux, consoles, "csv")
                    }
                  >
                    Télécharger CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      telechargerCollection(jeux, consoles, "json")
                    }
                  >
                    Télécharger JSON
                  </button>
                </div>
              </details>
              <Link
                className="collection-action collection-action-console"
                href="/crud/ajouter/console"
              >
                + Ajouter une console
              </Link>
            </div>

            {chargement && <p role="status">Chargement de la collection...</p>}
            {erreur && <p role="alert">{erreur}</p>}

            {!chargement && !erreur && (
              <>
                <section
                  className="collection-section"
                  aria-labelledby="titre-jeux"
                >
                  <div className="collection-section-entete">
                    <h2 id="titre-jeux">Jeux</h2>
                    <span>{jeux.length} jeux · 4 par page</span>
                  </div>

                  {jeux.length === 0 ? (
                    <p className="collection-vide">Aucun jeu enregistré.</p>
                  ) : (
                    <>
                      <div className="collection-grille">
                        {jeuxVisibles.map((jeu) => (
                          <article className="collection-carte" key={jeu.id}>
                            <div className="collection-visuel">
                              <Image
                                src={
                                  jeu.image_url?.trim() ||
                                  "/images/collection/cartouche.png"
                                }
                                alt={
                                  jeu.image_url?.trim()
                                    ? `Jaquette de ${jeu.nom}`
                                    : ""
                                }
                                width={100}
                                height={74}
                              />
                              {!jeu.image_url?.trim() && (
                                <span>Visuel à ajouter</span>
                              )}
                            </div>
                            <div className="collection-carte-infos">
                              <h3>{jeu.nom}</h3>
                              <p className="collection-console-nom">
                                {jeu.consoles.length
                                  ? jeu.consoles.join(", ")
                                  : "Console non renseignée"}
                              </p>
                              <dl>
                                <div>
                                  <dt>Année</dt>
                                  <dd>{jeu.annee}</dd>
                                </div>
                                <div>
                                  <dt>Catégorie</dt>
                                  <dd>{jeu.categorie}</dd>
                                </div>
                                <div>
                                  <dt>État</dt>
                                  <dd>{jeu.etat}</dd>
                                </div>
                                <div>
                                  <dt>Achat</dt>
                                  <dd>{formateurPrix.format(jeu.prix_achat)}</dd>
                                </div>
                              </dl>
                              <strong>
                                Marché : {formateurPrix.format(jeu.prix_marche)}
                              </strong>
                            </div>
                          </article>
                        ))}
                      </div>
                      <Pagination
                        page={pageJeux}
                        nombrePages={nombrePagesJeux}
                        nomListe="des jeux"
                        changerPage={setPageJeux}
                      />
                    </>
                  )}
                </section>

                <section
                  className="collection-section"
                  aria-labelledby="titre-consoles"
                >
                  <div className="collection-section-entete">
                    <h2 id="titre-consoles">Consoles</h2>
                    <span>{consoles.length} consoles · 4 par page</span>
                  </div>

                  {consoles.length === 0 ? (
                    <p className="collection-vide">
                      Aucune console enregistrée.
                    </p>
                  ) : (
                    <>
                      <div className="collection-grille">
                        {consolesVisibles.map((consoleInfo) => (
                          <article
                            className="collection-carte collection-carte-console"
                            key={consoleInfo.id}
                          >
                            <div className="collection-visuel">
                              <Image
                                src={
                                  consoleInfo.image_url?.trim() ||
                                  "/images/collection/console.png"
                                }
                                alt={
                                  consoleInfo.image_url?.trim()
                                    ? `Visuel de ${consoleInfo.nom}`
                                    : ""
                                }
                                width={66}
                                height={92}
                              />
                              {!consoleInfo.image_url?.trim() && (
                                <span>Visuel à ajouter</span>
                              )}
                            </div>
                            <div className="collection-carte-infos">
                              <h3>{consoleInfo.nom}</h3>
                              <dl>
                                <div>
                                  <dt>Année</dt>
                                  <dd>{consoleInfo.annee}</dd>
                                </div>
                                <div>
                                  <dt>État</dt>
                                  <dd>{consoleInfo.etat}</dd>
                                </div>
                                <div>
                                  <dt>Jeux associés</dt>
                                  <dd>{consoleInfo.nombre_jeux}</dd>
                                </div>
                                <div>
                                  <dt>Couleurs</dt>
                                  <dd>{consoleInfo.couleurs ?? "—"}</dd>
                                </div>
                                <div>
                                  <dt>Achat</dt>
                                  <dd>
                                    {formateurPrix.format(consoleInfo.prix_achat)}
                                  </dd>
                                </div>
                              </dl>
                              <strong>
                                Marché :{" "}
                                {formateurPrix.format(consoleInfo.prix_marche)}
                              </strong>
                            </div>
                          </article>
                        ))}
                      </div>
                      <Pagination
                        page={pageConsoles}
                        nombrePages={nombrePagesConsoles}
                        nomListe="des consoles"
                        changerPage={setPageConsoles}
                      />
                    </>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
