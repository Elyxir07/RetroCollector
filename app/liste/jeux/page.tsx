"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import BoutonDeconnexion from "@/components/BoutonDeconnexion";

type JeuCatalogue = {
  id: number;
  nom: string;
  image_url: string | null;
  date_sortie: string;
  annee: string;
  prix_achat: number;
  prix_marche: number;
  id_categories: number;
  categorie: string;
  id_etat: number;
  etat: string;
  consoles: string[];
  ids_consoles: number[];
};

type ConsoleCatalogue = {
  id: number;
  nom: string;
  image_url: string | null;
  date_sortie: string;
  annee: string;
  prix_achat: number;
  prix_marche: number;
  couleurs: string | null;
  id_etat: number;
  etat: string;
  nombre_jeux: number;
};

type ReponseCatalogue = {
  role?: number;
  jeux?: JeuCatalogue[];
  consoles?: ConsoleCatalogue[];
  error?: string;
};

type Option = {
  id: number;
  libelle: string;
};

type ConsoleOption = {
  id: number;
  nom: string;
};

type OptionsAjout = {
  categories: Option[];
  etats: Option[];
  consoles: ConsoleOption[];
  error?: string;
};

type ReponseApi = {
  error?: string;
  message?: string;
};

type TypeFiltre = "tout" | "jeu" | "console";
type SelectionCatalogue =
  | { type: "jeu"; id: number }
  | { type: "console"; id: number };
type ElementCatalogue =
  | { type: "jeu"; element: JeuCatalogue }
  | { type: "console"; element: ConsoleCatalogue };

const API_URL = "http://localhost:8000";
const ELEMENTS_PAR_PAGE = 12;
const formateurPrix = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

function obtenirPagesAffichees(page: number, nombrePages: number) {
  if (nombrePages <= 5) {
    return Array.from({ length: nombrePages }, (_, index) => index + 1);
  }
  if (page <= 3) return [1, 2, 3, 4, "points-fin", nombrePages] as const;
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

function euros(valeur: number) {
  return formateurPrix.format(valeur);
}

export default function Catalogue() {
  const router = useRouter();
  const [jeux, setJeux] = useState<JeuCatalogue[]>([]);
  const [consoles, setConsoles] = useState<ConsoleCatalogue[]>([]);
  const [role, setRole] = useState<number | null>(null);
  const [optionsAjout, setOptionsAjout] = useState<OptionsAjout | null>(null);
  const [erreurOptions, setErreurOptions] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [typeFiltre, setTypeFiltre] = useState<TypeFiltre>("tout");
  const [categorieFiltre, setCategorieFiltre] = useState("");
  const [etatFiltre, setEtatFiltre] = useState("");
  const [consoleFiltre, setConsoleFiltre] = useState("");
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<SelectionCatalogue | null>(null);
  const [modeEdition, setModeEdition] = useState(false);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreurAction, setErreurAction] = useState("");
  const [messageAction, setMessageAction] = useState("");

  const chargerCatalogue = useCallback(
    async (signal?: AbortSignal) => {
      const token = sessionStorage.getItem("retrocollector-token");
      if (!token) {
        router.replace("/connexion");
        return;
      }

      try {
        const reponse = await fetch(`${API_URL}/catalogue`, {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        const resultat: ReponseCatalogue = await reponse.json();

        setErreur("");
        if (resultat.error) {
          setErreur(resultat.error);
          if (resultat.error.includes("reconnecte-toi")) {
            router.replace("/connexion");
          }
          return;
        }
        if (
          !reponse.ok ||
          typeof resultat.role !== "number" ||
          !Array.isArray(resultat.jeux) ||
          !Array.isArray(resultat.consoles)
        ) {
          setErreur("La réponse de l'API du catalogue est invalide.");
          return;
        }

        setRole(resultat.role);
        setJeux(resultat.jeux);
        setConsoles(resultat.consoles);
      } catch {
        if (!signal?.aborted) {
          setErreur("Impossible de charger le catalogue depuis l'API.");
        }
      } finally {
        if (!signal?.aborted) setChargement(false);
      }
    },
    [router],
  );

  useEffect(() => {
    const controleur = new AbortController();
    async function chargerAuMontage() {
      await chargerCatalogue(controleur.signal);
    }
    void chargerAuMontage();
    return () => controleur.abort();
  }, [chargerCatalogue]);

  useEffect(() => {
    if (role !== 1) return;
    let actif = true;

    async function chargerOptionsAdmin() {
      const token = sessionStorage.getItem("retrocollector-token");
      if (!token) return;

      try {
        const reponse = await fetch(`${API_URL}/admin/options-ajout`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const resultat: OptionsAjout = await reponse.json();

        if (!actif) return;
        if (
          !reponse.ok ||
          resultat.error ||
          !Array.isArray(resultat.categories) ||
          !Array.isArray(resultat.etats) ||
          !Array.isArray(resultat.consoles)
        ) {
          setErreurOptions(
            resultat.error ?? "Impossible de charger les options de modification.",
          );
          return;
        }
        setOptionsAjout(resultat);
      } catch {
        if (actif) {
          setErreurOptions(
            "Impossible de charger les options de modification depuis l'API.",
          );
        }
      }
    }

    void chargerOptionsAdmin();
    return () => {
      actif = false;
    };
  }, [role]);

  useEffect(() => {
    if (!selection) return;
    function fermerAvecEchap(event: KeyboardEvent) {
      if (event.key === "Escape") setSelection(null);
    }
    window.addEventListener("keydown", fermerAvecEchap);
    return () => window.removeEventListener("keydown", fermerAvecEchap);
  }, [selection]);

  const estAdmin = role === 1;
  const jeuxCategories = useMemo(() => {
    const categories = new Map<number, string>();
    for (const jeu of jeux) categories.set(jeu.id_categories, jeu.categorie);
    return Array.from(categories, ([id, libelle]) => ({ id, libelle })).sort(
      (a, b) => a.libelle.localeCompare(b.libelle, "fr"),
    );
  }, [jeux]);

  const etats = useMemo(() => {
    const valeurs = new Map<number, string>();
    for (const jeu of jeux) valeurs.set(jeu.id_etat, jeu.etat);
    for (const consoleInfo of consoles) {
      valeurs.set(consoleInfo.id_etat, consoleInfo.etat);
    }
    return Array.from(valeurs, ([id, libelle]) => ({ id, libelle })).sort(
      (a, b) => a.libelle.localeCompare(b.libelle, "fr"),
    );
  }, [jeux, consoles]);

  const tousLesElements = useMemo<ElementCatalogue[]>(
    () => [
      ...jeux.map((element) => ({ type: "jeu" as const, element })),
      ...consoles.map((element) => ({ type: "console" as const, element })),
    ],
    [jeux, consoles],
  );

  const elementsFiltres = useMemo(() => {
    const rechercheNormalisee = recherche.trim().toLocaleLowerCase("fr");
    const idCategorie = Number(categorieFiltre);
    const idEtat = Number(etatFiltre);
    const idConsole = Number(consoleFiltre);

    return tousLesElements.filter((item) => {
      if (typeFiltre !== "tout" && item.type !== typeFiltre) return false;
      if (etatFiltre && item.element.id_etat !== idEtat) return false;
      if (
        categorieFiltre &&
        (item.type !== "jeu" || item.element.id_categories !== idCategorie)
      ) {
        return false;
      }
      if (consoleFiltre) {
        if (
          item.type === "jeu" &&
          !item.element.ids_consoles.includes(idConsole)
        ) {
          return false;
        }
        if (item.type === "console" && item.element.id !== idConsole) {
          return false;
        }
      }
      if (!rechercheNormalisee) return true;

      const texte =
        item.type === "jeu"
          ? [
              item.element.nom,
              item.element.categorie,
              item.element.etat,
              item.element.consoles.join(" "),
              item.element.annee,
            ]
          : [
              item.element.nom,
              item.element.etat,
              item.element.couleurs ?? "",
              item.element.annee,
            ];
      return texte.join(" ").toLocaleLowerCase("fr").includes(rechercheNormalisee);
    });
  }, [
    tousLesElements,
    recherche,
    typeFiltre,
    categorieFiltre,
    etatFiltre,
    consoleFiltre,
  ]);

  const nombrePages = Math.max(
    1,
    Math.ceil(elementsFiltres.length / ELEMENTS_PAR_PAGE),
  );
  const pageCourante = Math.min(page, nombrePages);
  const elementsVisibles = elementsFiltres.slice(
    (pageCourante - 1) * ELEMENTS_PAR_PAGE,
    pageCourante * ELEMENTS_PAR_PAGE,
  );
  const pagesAffichees = obtenirPagesAffichees(pageCourante, nombrePages);
  const jeuSelectionne =
    selection?.type === "jeu"
      ? jeux.find((jeu) => jeu.id === selection.id)
      : undefined;
  const consoleSelectionnee =
    selection?.type === "console"
      ? consoles.find((consoleInfo) => consoleInfo.id === selection.id)
      : undefined;

  function ouvrirFiche(nouvelleSelection: SelectionCatalogue) {
    setModeEdition(false);
    setConfirmerSuppression(false);
    setErreurAction("");
    setMessageAction("");
    setSelection(nouvelleSelection);
  }

  function fermerFiche() {
    setSelection(null);
    setModeEdition(false);
    setConfirmerSuppression(false);
    setErreurAction("");
    setMessageAction("");
  }

  function reinitialiserFiltres() {
    setRecherche("");
    setTypeFiltre("tout");
    setCategorieFiltre("");
    setEtatFiltre("");
    setConsoleFiltre("");
    setPage(1);
  }

  async function enregistrerModification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || !estAdmin) return;

    const formulaire = event.currentTarget;
    const donnees = new FormData(formulaire);
    const token = sessionStorage.getItem("retrocollector-token");
    if (!token) {
      router.replace("/connexion");
      return;
    }

    setErreurAction("");
    setMessageAction("");
    setEnregistrement(true);
    const url =
      selection.type === "jeu"
        ? `${API_URL}/admin/jeux/${selection.id}`
        : `${API_URL}/admin/consoles/${selection.id}`;
    const commun = {
      nom: String(donnees.get("nom") ?? "").trim(),
      annee: donnees.get("annee"),
      prix_achat: Number(donnees.get("prix_achat")),
      prix_marche: Number(donnees.get("prix_marche")),
      id_etat: Number(donnees.get("id_etat")),
      image_url: String(donnees.get("image_url") ?? "").trim(),
    };
    const corps =
      selection.type === "jeu"
        ? {
            ...commun,
            id_categories: Number(donnees.get("id_categories")),
            ids_consoles: donnees
              .getAll("id_consoles")
              .map((id) => Number(id)),
          }
        : {
            ...commun,
            couleurs: String(donnees.get("couleurs") ?? "").trim(),
          };

    try {
      const reponse = await fetch(url, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corps),
      });
      const resultat: ReponseApi = await reponse.json();

      if (!reponse.ok || resultat.error) {
        setErreurAction(
          resultat.error ?? "Impossible d'enregistrer les modifications.",
        );
        return;
      }

      await chargerCatalogue();
      setModeEdition(false);
      setMessageAction(resultat.message ?? "Modifications enregistrées.");
    } catch {
      setErreurAction("Impossible de contacter l'API pour modifier cet élément.");
    } finally {
      setEnregistrement(false);
    }
  }

  async function supprimerSelection() {
    if (!selection || !estAdmin) return;
    const token = sessionStorage.getItem("retrocollector-token");
    if (!token) {
      router.replace("/connexion");
      return;
    }

    setErreurAction("");
    setEnregistrement(true);
    const typeLibelle = selection.type === "jeu" ? "jeu" : "console";

    try {
      const reponse = await fetch(
        `${API_URL}/admin/${typeLibelle === "jeu" ? "jeux" : "consoles"}/${selection.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const resultat: ReponseApi = await reponse.json();

      if (!reponse.ok || resultat.error) {
        setErreurAction(
          resultat.error ?? `Impossible de supprimer ce ${typeLibelle}.`,
        );
        return;
      }

      setSelection(null);
      setConfirmerSuppression(false);
      await chargerCatalogue();
    } catch {
      setErreurAction("Impossible de contacter l'API pour supprimer cet élément.");
    } finally {
      setEnregistrement(false);
    }
  }

  const titreDetail = jeuSelectionne?.nom ?? consoleSelectionnee?.nom ?? "";

  return (
    <main className={estAdmin ? "admin-console" : "membre-console"}>
      <div className={estAdmin ? "admin-coque" : "membre-coque"}>
        <div className={estAdmin ? "admin-ecran" : "membre-ecran"}>
          {estAdmin ? (
            <nav className="admin-navigation" aria-label="Navigation principale">
              <Link href="/accueil/admin">Accueil</Link>
              <Link href="/liste/consoles">Collection</Link>
              <span aria-current="page">Catalogue</span>
              <Link href="/accueil/admin#demandes">Admin</Link>
              <BoutonDeconnexion />
            </nav>
          ) : (
            <nav className="membre-navigation" aria-label="Navigation principale">
              <Link href="/accueil">Accueil</Link>
              <Link href="/liste/jeux" aria-current="page">
                Catalogue
              </Link>
              <span
                className="membre-navigation-indisponible"
                aria-disabled="true"
                title="La messagerie avec l'administrateur n'est pas encore disponible."
              >
                Discuter avec l’admin
              </span>
              <BoutonDeconnexion />
            </nav>
          )}

          <div className="catalogue-contenu">
            <header className="collection-entete catalogue-entete">
              <h1>Catalogue</h1>
              <p>
                {jeux.length} jeux · {consoles.length} consoles enregistrés
              </p>
            </header>

            <div className="collection-actions catalogue-outils">
              <label className="collection-action catalogue-recherche">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  value={recherche}
                  onChange={(event) => {
                    setRecherche(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Rechercher un jeu, une console..."
                  aria-label="Rechercher dans le catalogue"
                />
              </label>
              <button
                className="collection-action catalogue-filtre-bouton"
                type="button"
                aria-expanded={filtresOuverts}
                onClick={() => setFiltresOuverts((ouvert) => !ouvert)}
              >
                FILTRES ⚙
              </button>
            </div>

            {filtresOuverts && (
              <div className="catalogue-filtres">
                <label>
                  Type
                  <select
                    value={typeFiltre}
                    onChange={(event) => {
                      setTypeFiltre(event.target.value as TypeFiltre);
                      setPage(1);
                    }}
                  >
                    <option value="tout">Jeux et consoles</option>
                    <option value="jeu">Jeux</option>
                    <option value="console">Consoles</option>
                  </select>
                </label>
                <label>
                  Catégorie
                  <select
                    value={categorieFiltre}
                    onChange={(event) => {
                      setCategorieFiltre(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Toutes</option>
                    {jeuxCategories.map((categorie) => (
                      <option key={categorie.id} value={categorie.id}>
                        {categorie.libelle}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  État
                  <select
                    value={etatFiltre}
                    onChange={(event) => {
                      setEtatFiltre(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tous</option>
                    {etats.map((etat) => (
                      <option key={etat.id} value={etat.id}>
                        {etat.libelle}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Console
                  <select
                    value={consoleFiltre}
                    onChange={(event) => {
                      setConsoleFiltre(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Toutes</option>
                    {consoles.map((consoleInfo) => (
                      <option key={consoleInfo.id} value={consoleInfo.id}>
                        {consoleInfo.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="collection-action catalogue-reinitialiser"
                  type="button"
                  onClick={reinitialiserFiltres}
                >
                  Effacer les filtres
                </button>
              </div>
            )}

            <section
              className="collection-section catalogue-panneau"
              aria-labelledby="titre-catalogue"
            >
              <div className="collection-section-entete">
                <h2 id="titre-catalogue">Jeux et consoles</h2>
                <span>
                  {elementsFiltres.length} résultats · {ELEMENTS_PAR_PAGE} par
                  page
                </span>
              </div>

              {chargement && (
                <p className="catalogue-etat" role="status">
                  Chargement du catalogue...
                </p>
              )}
              {erreur && (
                <p className="catalogue-etat catalogue-erreur" role="alert">
                  {erreur}
                </p>
              )}

              {!chargement && !erreur && (
                <>
                  <div className="collection-grille catalogue-resultats">
                    {elementsVisibles.map((item) => (
                      <button
                        className="collection-carte catalogue-carte"
                        type="button"
                        key={`${item.type}-${item.element.id}`}
                        onClick={() => {
                          if (item.type === "jeu") {
                            ouvrirFiche({
                              type: "jeu",
                              id: item.element.id,
                            });
                          } else {
                            ouvrirFiche({
                              type: "console",
                              id: item.element.id,
                            });
                          }
                        }}
                      >
                        <span className="collection-visuel">
                          <Image
                            src={
                              item.element.image_url?.trim() ||
                              (item.type === "jeu"
                                ? "/images/collection/cartouche.png"
                                : "/images/collection/console.png")
                            }
                            alt=""
                            width={100}
                            height={100}
                          />
                          {!item.element.image_url?.trim() && (
                            <span>Visuel à ajouter</span>
                          )}
                        </span>
                        <span className="collection-carte-infos catalogue-carte-infos">
                          <strong>{item.element.nom}</strong>
                          {item.type === "jeu" && (
                            <span className="collection-console-nom">
                              {item.element.consoles.join(", ") ||
                                "Console non renseignée"}
                            </span>
                          )}
                          <span className="catalogue-carte-type">
                            {item.type === "jeu" ? "JEU" : "CONSOLE"}
                          </span>
                          <span className="catalogue-carte-details">
                            {item.type === "jeu" ? (
                              <>
                                <span>
                                  <b>Année</b>
                                  {item.element.annee}
                                </span>
                                <span>
                                  <b>Catégorie</b>
                                  {item.element.categorie}
                                </span>
                                <span>
                                  <b>État</b>
                                  {item.element.etat}
                                </span>
                                <span>
                                  <b>Achat</b>
                                  {euros(item.element.prix_achat)}
                                </span>
                              </>
                            ) : (
                              <>
                                <span>
                                  <b>Année</b>
                                  {item.element.annee}
                                </span>
                                <span>
                                  <b>État</b>
                                  {item.element.etat}
                                </span>
                                <span>
                                  <b>Jeux associés</b>
                                  {item.element.nombre_jeux}
                                </span>
                                <span>
                                  <b>Couleurs</b>
                                  {item.element.couleurs ?? "—"}
                                </span>
                                <span>
                                  <b>Achat</b>
                                  {euros(item.element.prix_achat)}
                                </span>
                              </>
                            )}
                          </span>
                          <strong className="catalogue-carte-prix">
                            Marché : {euros(item.element.prix_marche)}
                          </strong>
                        </span>
                      </button>
                    ))}
                  </div>

                  {elementsFiltres.length === 0 && (
                    <p className="catalogue-etat">
                      Aucun résultat ne correspond à ces critères.
                    </p>
                  )}

                  {elementsFiltres.length > 0 && (
                    <nav
                      className="catalogue-pagination"
                      aria-label="Pages du catalogue"
                    >
                      <button
                        type="button"
                        disabled={pageCourante === 1}
                        onClick={() => setPage(pageCourante - 1)}
                      >
                        ‹ Préc
                      </button>
                      {pagesAffichees.map((numero, index) =>
                        typeof numero === "number" ? (
                          <button
                            type="button"
                            key={numero}
                            aria-current={
                              pageCourante === numero ? "page" : undefined
                            }
                            onClick={() => setPage(numero)}
                          >
                            {numero}
                          </button>
                        ) : (
                          <span
                            key={`${numero}-${index}`}
                            aria-hidden="true"
                          >
                            …
                          </span>
                        ),
                      )}
                      <button
                        type="button"
                        disabled={pageCourante === nombrePages}
                        onClick={() => setPage(pageCourante + 1)}
                      >
                        Suiv ›
                      </button>
                    </nav>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      </div>

      {(jeuSelectionne || consoleSelectionnee) && (
        <div
          className="catalogue-modale-fond"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) fermerFiche();
          }}
        >
          <section
            className="catalogue-modale"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-fiche-catalogue"
          >
            <header className="catalogue-modale-entete">
              <span aria-hidden="true">▣</span>
              <strong>[ AFFICHAGE DÉTAILLÉ ]</strong>
              <button
                type="button"
                className="catalogue-fermer-haut"
                aria-label="Retour au catalogue"
                onClick={fermerFiche}
              >
                ×
              </button>
            </header>

            {modeEdition && estAdmin && (
              <form className="ajout-formulaire catalogue-formulaire-edition" onSubmit={enregistrerModification}>
                <h2 className="sr-only" id="titre-fiche-catalogue">
                  Modifier : {titreDetail}
                </h2>
                {erreurOptions && (
                  <p className="ajout-message ajout-message-erreur" role="alert">
                    {erreurOptions}
                  </p>
                )}
                {erreurAction && (
                  <p className="ajout-message ajout-message-erreur" role="alert">
                    {erreurAction}
                  </p>
                )}
                {optionsAjout ? (
                  <>
                    {jeuSelectionne && (
                      <div className="ajout-grille">
                        <label className="ajout-champ">
                          Nom du jeu
                          <input
                            name="nom"
                            type="text"
                            maxLength={100}
                            defaultValue={jeuSelectionne.nom}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          Date de sortie
                          <input
                            name="annee"
                            type="date"
                            defaultValue={jeuSelectionne.date_sortie}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          Catégorie
                          <select
                            name="id_categories"
                            defaultValue={jeuSelectionne.id_categories}
                            required
                          >
                            {optionsAjout.categories.map((categorie) => (
                              <option key={categorie.id} value={categorie.id}>
                                {categorie.libelle}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="ajout-champ">
                          État
                          <select
                            name="id_etat"
                            defaultValue={jeuSelectionne.id_etat}
                            required
                          >
                            {optionsAjout.etats.map((etat) => (
                              <option key={etat.id} value={etat.id}>
                                {etat.libelle}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="ajout-champ">
                          Prix d’achat (€)
                          <input
                            name="prix_achat"
                            type="number"
                            min="0"
                            max="99999999.99"
                            step="0.01"
                            defaultValue={jeuSelectionne.prix_achat}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          Valeur de marché (€)
                          <input
                            name="prix_marche"
                            type="number"
                            min="0"
                            max="99999999.99"
                            step="0.01"
                            defaultValue={jeuSelectionne.prix_marche}
                            required
                          />
                        </label>
                        <label className="ajout-champ ajout-champ-large">
                          URL de la jaquette (facultatif)
                          <input
                            name="image_url"
                            type="url"
                            maxLength={500}
                            defaultValue={jeuSelectionne.image_url ?? ""}
                            placeholder="https://raw.githubusercontent.com/..."
                          />
                        </label>
                      </div>
                    )}

                    {jeuSelectionne && (
                      <fieldset className="ajout-fieldset">
                        <legend>Consoles associées</legend>
                        <div className="ajout-console-choix">
                          {optionsAjout.consoles.map((consoleInfo) => (
                            <label
                              className="ajout-console-option"
                              key={consoleInfo.id}
                            >
                              <input
                                type="checkbox"
                                name="id_consoles"
                                value={consoleInfo.id}
                                defaultChecked={jeuSelectionne.ids_consoles.includes(
                                  consoleInfo.id,
                                )}
                              />
                              <span>{consoleInfo.nom}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}

                    {consoleSelectionnee && (
                      <div className="ajout-grille">
                        <label className="ajout-champ">
                          Nom de la console
                          <input
                            name="nom"
                            type="text"
                            maxLength={100}
                            defaultValue={consoleSelectionnee.nom}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          Date de sortie
                          <input
                            name="annee"
                            type="date"
                            defaultValue={consoleSelectionnee.date_sortie}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          État
                          <select
                            name="id_etat"
                            defaultValue={consoleSelectionnee.id_etat}
                            required
                          >
                            {optionsAjout.etats.map((etat) => (
                              <option key={etat.id} value={etat.id}>
                                {etat.libelle}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="ajout-champ">
                          Couleurs (facultatif)
                          <input
                            name="couleurs"
                            type="text"
                            maxLength={100}
                            defaultValue={consoleSelectionnee.couleurs ?? ""}
                          />
                        </label>
                        <label className="ajout-champ">
                          Prix d’achat (€)
                          <input
                            name="prix_achat"
                            type="number"
                            min="0"
                            max="99999999.99"
                            step="0.01"
                            defaultValue={consoleSelectionnee.prix_achat}
                            required
                          />
                        </label>
                        <label className="ajout-champ">
                          Valeur de marché (€)
                          <input
                            name="prix_marche"
                            type="number"
                            min="0"
                            max="99999999.99"
                            step="0.01"
                            defaultValue={consoleSelectionnee.prix_marche}
                            required
                          />
                        </label>
                        <label className="ajout-champ ajout-champ-large">
                          URL du visuel (facultatif)
                          <input
                            name="image_url"
                            type="url"
                            maxLength={500}
                            defaultValue={consoleSelectionnee.image_url ?? ""}
                            placeholder="https://raw.githubusercontent.com/..."
                          />
                        </label>
                      </div>
                    )}

                    <div className="ajout-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setModeEdition(false);
                          setErreurAction("");
                        }}
                      >
                        Annuler
                      </button>
                      <button type="submit" disabled={enregistrement}>
                        {enregistrement ? "Enregistrement..." : "Enregistrer"}
                      </button>
                    </div>
                  </>
                ) : (
                  !erreurOptions && (
                    <p role="status">Chargement des champs modifiables...</p>
                  )
                )}
              </form>
            )}

            {!modeEdition && jeuSelectionne && (
              <div className="catalogue-fiche-corps">
                <div className="catalogue-fiche-visuel">
                  <Image
                    src={
                      jeuSelectionne.image_url ||
                      "/images/collection/cartouche.png"
                    }
                    alt={`Jaquette de ${jeuSelectionne.nom}`}
                    width={320}
                    height={320}
                  />
                </div>
                <div className="catalogue-fiche-infos">
                  <h2 id="titre-fiche-catalogue">{jeuSelectionne.nom}</h2>
                  <dl>
                    <div>
                      <dt>Console(s)</dt>
                      <dd>
                        {jeuSelectionne.consoles.length
                          ? jeuSelectionne.consoles.join(", ")
                          : "Non renseignée"}
                      </dd>
                    </div>
                    <div>
                      <dt>Année</dt>
                      <dd>{jeuSelectionne.annee}</dd>
                    </div>
                    <div>
                      <dt>Genre / catégorie</dt>
                      <dd>{jeuSelectionne.categorie}</dd>
                    </div>
                    <div>
                      <dt>État</dt>
                      <dd>{jeuSelectionne.etat}</dd>
                    </div>
                    <div>
                      <dt>Prix d’achat</dt>
                      <dd>{euros(jeuSelectionne.prix_achat)}</dd>
                    </div>
                    <div>
                      <dt>Cote estimée</dt>
                      <dd>{euros(jeuSelectionne.prix_marche)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}

            {!modeEdition && consoleSelectionnee && (
              <div className="catalogue-fiche-corps">
                <div className="catalogue-fiche-visuel">
                  <Image
                    src={
                      consoleSelectionnee.image_url ||
                      "/images/collection/console.png"
                    }
                    alt={`Visuel de ${consoleSelectionnee.nom}`}
                    width={320}
                    height={320}
                  />
                </div>
                <div className="catalogue-fiche-infos">
                  <h2 id="titre-fiche-catalogue">{consoleSelectionnee.nom}</h2>
                  <dl>
                    <div>
                      <dt>Année</dt>
                      <dd>{consoleSelectionnee.annee}</dd>
                    </div>
                    <div>
                      <dt>Couleurs</dt>
                      <dd>{consoleSelectionnee.couleurs ?? "Non renseignées"}</dd>
                    </div>
                    <div>
                      <dt>État</dt>
                      <dd>{consoleSelectionnee.etat}</dd>
                    </div>
                    <div>
                      <dt>Jeux associés</dt>
                      <dd>{consoleSelectionnee.nombre_jeux}</dd>
                    </div>
                    <div>
                      <dt>Prix d’achat</dt>
                      <dd>{euros(consoleSelectionnee.prix_achat)}</dd>
                    </div>
                    <div>
                      <dt>Cote estimée</dt>
                      <dd>{euros(consoleSelectionnee.prix_marche)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}

            {erreurAction && !modeEdition && (
              <p className="ajout-message ajout-message-erreur" role="alert">
                {erreurAction}
              </p>
            )}
            {messageAction && !modeEdition && (
              <p className="ajout-message ajout-message-succes" role="status">
                {messageAction}
              </p>
            )}

            {confirmerSuppression && estAdmin && (
              <div className="catalogue-confirmation" role="alert">
                <p>
                  Supprimer définitivement cet élément du catalogue ? Cette
                  action est irréversible.
                </p>
                <div className="ajout-actions">
                  <button
                    type="button"
                    disabled={enregistrement}
                    onClick={() => setConfirmerSuppression(false)}
                  >
                    Annuler
                  </button>
                  <button
                    className="catalogue-bouton-supprimer"
                    type="button"
                    disabled={enregistrement}
                    onClick={() => void supprimerSelection()}
                  >
                    {enregistrement ? "Suppression..." : "Confirmer la suppression"}
                  </button>
                </div>
              </div>
            )}

            {!modeEdition && (
              <footer className="catalogue-modale-actions">
                {estAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setErreurAction("");
                        setMessageAction("");
                        setConfirmerSuppression(false);
                        setModeEdition(true);
                      }}
                      disabled={enregistrement}
                    >
                      ✎ MODIFIER
                    </button>
                    <button
                      className="catalogue-bouton-supprimer"
                      type="button"
                      onClick={() => setConfirmerSuppression(true)}
                      disabled={enregistrement}
                    >
                      ⌫ SUPPRIMER
                    </button>
                  </>
                )}
                <button type="button" onClick={fermerFiche}>
                  ← RETOUR AU CATALOGUE
                </button>
              </footer>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
