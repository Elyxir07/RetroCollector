"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import BoutonDeconnexion from "@/components/BoutonDeconnexion";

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

const API_URL = "http://localhost:8000";

export default function AjouterJeu() {
  const router = useRouter();
  const [categories, setCategories] = useState<Option[]>([]);
  const [etats, setEtats] = useState<Option[]>([]);
  const [consoles, setConsoles] = useState<ConsoleOption[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let actif = true;

    async function chargerOptions() {
      const token = sessionStorage.getItem("retrocollector-token");
      if (!token) {
        router.replace("/connexion");
        return;
      }

      try {
        const reponse = await fetch(`${API_URL}/admin/options-ajout`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const resultat: OptionsAjout = await reponse.json();

        if (!actif) return;
        if (!reponse.ok || resultat.error) {
          setErreur(resultat.error ?? "Impossible de charger les champs du formulaire.");
          return;
        }

        setCategories(resultat.categories);
        setEtats(resultat.etats);
        setConsoles(resultat.consoles);
      } catch {
        if (actif) {
          setErreur("Impossible de contacter l'API pour charger le formulaire.");
        }
      } finally {
        if (actif) setChargement(false);
      }
    }

    void chargerOptions();
    return () => {
      actif = false;
    };
  }, [router]);

  async function ajouterJeu(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulaire = event.currentTarget;
    const donnees = new FormData(formulaire);
    const token = sessionStorage.getItem("retrocollector-token");

    if (!token) {
      router.replace("/connexion");
      return;
    }

    setErreur("");
    setMessage("");
    setEnregistrement(true);

    try {
      const reponse = await fetch(`${API_URL}/admin/jeux`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nom: String(donnees.get("nom") ?? "").trim(),
          annee: donnees.get("annee"),
          prix_achat: Number(donnees.get("prix_achat")),
          prix_marche: Number(donnees.get("prix_marche")),
          id_categories: Number(donnees.get("id_categories")),
          id_etat: Number(donnees.get("id_etat")),
          ids_consoles: donnees
            .getAll("id_consoles")
            .map((id) => Number(id)),
          image_url: String(donnees.get("image_url") ?? "").trim(),
        }),
      });
      const resultat: ReponseApi = await reponse.json();

      if (!reponse.ok || resultat.error) {
        setErreur(resultat.error ?? "Impossible d'enregistrer le jeu.");
        return;
      }

      setMessage(resultat.message ?? "Jeu ajouté à la collection.");
      formulaire.reset();
    } catch {
      setErreur("Impossible de contacter l'API pour enregistrer le jeu.");
    } finally {
      setEnregistrement(false);
    }
  }

  const optionsIndisponibles = categories.length === 0 || etats.length === 0;

  return (
    <main className="admin-console">
      <div className="admin-coque">
        <div className="admin-ecran">
          <nav className="admin-navigation" aria-label="Navigation principale">
            <Link href="/accueil/admin">Accueil</Link>
            <Link href="/liste/consoles">Collection</Link>
            <Link href="/liste/jeux">Catalogue</Link>
            <Link href="/accueil/admin#demandes">Admin</Link>
            <BoutonDeconnexion />
          </nav>

          <div className="ajout-contenu">
            <header className="ajout-entete">
              <h1>Ajouter un jeu</h1>
              <p>Renseigne les informations qui seront enregistrées dans la base.</p>
            </header>

            {chargement && <p role="status">Chargement des catégories et des états...</p>}
            {erreur && <p className="ajout-message ajout-message-erreur" role="alert">{erreur}</p>}
            {message && (
              <p className="ajout-message ajout-message-succes" role="status">
                {message}{" "}
                <Link href="/liste/consoles">Voir la collection</Link>
              </p>
            )}
            {!chargement && optionsIndisponibles && !erreur && (
              <p className="ajout-message ajout-message-erreur" role="alert">
                Aucune catégorie ou aucun état n’est disponible. Vérifie les données de référence.
              </p>
            )}

            <form className="ajout-formulaire" onSubmit={ajouterJeu}>
              <div className="ajout-grille">
                <label className="ajout-champ">
                  Nom du jeu
                  <input
                    name="nom"
                    type="text"
                    maxLength={100}
                    autoComplete="off"
                    required
                  />
                </label>

                <label className="ajout-champ">
                  Date de sortie
                  <input name="annee" type="date" required />
                </label>

                <label className="ajout-champ">
                  Catégorie
                  <select
                    name="id_categories"
                    defaultValue=""
                    required
                    disabled={chargement || categories.length === 0}
                  >
                    <option value="" disabled>
                      Choisir une catégorie
                    </option>
                    {categories.map((categorie) => (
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
                    defaultValue=""
                    required
                    disabled={chargement || etats.length === 0}
                  >
                    <option value="" disabled>
                      Choisir un état
                    </option>
                    {etats.map((etat) => (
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
                    inputMode="decimal"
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
                    inputMode="decimal"
                    required
                  />
                </label>

                <label className="ajout-champ ajout-champ-large">
                  URL de la jaquette (facultatif)
                  <input
                    name="image_url"
                    type="url"
                    maxLength={500}
                    placeholder="https://raw.githubusercontent.com/..."
                    aria-describedby="aide-image-jeu"
                  />
                  <small id="aide-image-jeu">
                    Pour afficher l’image, utilise une URL HTTPS hébergée sur raw.githubusercontent.com.
                  </small>
                </label>
              </div>

              <fieldset
                className="ajout-fieldset"
                disabled={chargement || consoles.length === 0}
              >
                <legend>Consoles associées <span className="ajout-optionnel">(facultatif)</span></legend>
                <p className="ajout-aide">
                  Sélectionne les consoles compatibles avec ce jeu.
                </p>
                {consoles.length > 0 ? (
                  <div className="ajout-console-choix">
                    {consoles.map((consoleInfo) => (
                      <label
                        className="ajout-console-option"
                        key={consoleInfo.id}
                      >
                        <input
                          type="checkbox"
                          name="id_consoles"
                          value={consoleInfo.id}
                        />
                        <span>{consoleInfo.nom}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="ajout-aide">
                    Aucune console n’est enregistrée pour le moment.
                  </p>
                )}
              </fieldset>

              <div className="ajout-actions">
                <Link className="ajout-action-annuler" href="/liste/consoles">
                  Annuler
                </Link>
                <button
                  type="submit"
                  disabled={
                    chargement ||
                    enregistrement ||
                    optionsIndisponibles
                  }
                >
                  {enregistrement ? "Enregistrement..." : "Enregistrer le jeu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
