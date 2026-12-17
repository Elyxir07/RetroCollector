"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition } from "react";
import { useEffect, useState } from "react";
import BoutonDeconnexion from "@/components/BoutonDeconnexion";

type DemandeInscription = {
  id_utilisateur: number;
  pseudo: string;
  email: string;
};

type ReponseApi = {
  error?: string;
  message?: string;
  demandes?: DemandeInscription[];
  statistiques?: StatistiquesUtilisateurs;
  repartition?: JeuxParConsole[];
};

type StatistiquesUtilisateurs = {
  total_jeux: number;
  total_consoles: number;
  total_membres: number;
  en_attente: number;
};

type JeuxParConsole = {
  nom: string;
  nombre_jeux: number;
};

const API_URL = "http://localhost:8000";
const COULEURS_GRAPHIQUE = ["#5d8b7b", "#d8aa4e", "#a75b73", "#929898", "#80688a"];

export default function AccueilAdmin() {
  const router = useRouter();
  const [demandes, setDemandes] = useState<DemandeInscription[]>([]);
  const [statistiques, setStatistiques] =
    useState<StatistiquesUtilisateurs | null>(null);
  const [repartition, setRepartition] = useState<JeuxParConsole[]>([]);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [chargement, setChargement] = useState(true);
  const [apiDisponible, setApiDisponible] = useState(false);
  const [validationEnCours, setValidationEnCours] = useState<number | null>(
    null,
  );

  useEffect(() => {
    let actif = true;

    async function chargerDemandes() {
      const token = sessionStorage.getItem("retrocollector-token");

      if (!token) {
        router.replace("/connexion");
        return;
      }

      try {
        const reponse = await fetch(`${API_URL}/admin/inscriptions`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (actif) setApiDisponible(true);
        const resultat: ReponseApi = await reponse.json();

        if (!actif) return;

        if (resultat.error) {
          setErreur(resultat.error);
          return;
        }

        setDemandes(resultat.demandes ?? []);
        setStatistiques(resultat.statistiques ?? null);
        setRepartition(resultat.repartition ?? []);
      } catch {
        if (actif) {
          setApiDisponible(false);
          setErreur("Impossible de contacter l'API.");
        }
      } finally {
        if (actif) {
          setChargement(false);
        }
      }
    }

    void chargerDemandes();

    return () => {
      actif = false;
    };
  }, [router]);

  async function validerInscription(idUtilisateur: number) {
    const token = sessionStorage.getItem("retrocollector-token");

    if (!token) {
      router.replace("/connexion");
      return;
    }

    setErreur("");
    setMessage("");
    setValidationEnCours(idUtilisateur);

    try {
      const reponse = await fetch(
        `${API_URL}/admin/inscriptions/${idUtilisateur}/valider`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setApiDisponible(true);
      const resultat: ReponseApi = await reponse.json();

      if (resultat.error) {
        setErreur(resultat.error);
        return;
      }

      setDemandes((liste) =>
        liste.filter((demande) => demande.id_utilisateur !== idUtilisateur),
      );
      setStatistiques((actuelles) =>
        actuelles
          ? {
              ...actuelles,
              total_membres: actuelles.total_membres + 1,
              en_attente: Math.max(0, actuelles.en_attente - 1),
            }
          : actuelles,
      );
      setMessage(resultat.message ?? "Compte validé.");
    } catch {
      setApiDisponible(false);
      setErreur("Impossible de contacter l'API.");
    } finally {
      setValidationEnCours(null);
    }
  }

  const perimetre = 2 * Math.PI * 38;
  const consolesPrincipales = repartition.slice(0, 4);
  const totalAutresConsoles = repartition
    .slice(4)
    .reduce((total, consoleInfo) => total + consoleInfo.nombre_jeux, 0);
  const donneesGraphique =
    totalAutresConsoles > 0
      ? [
          ...consolesPrincipales,
          { nom: "Autres", nombre_jeux: totalAutresConsoles },
        ]
      : consolesPrincipales;
  const totalJeuxRepartis = donneesGraphique.reduce(
    (total, consoleInfo) => total + consoleInfo.nombre_jeux,
    0,
  );
  const segmentsGraphique = donneesGraphique.map((consoleInfo, index) => {
    const jeuxAvant = donneesGraphique
      .slice(0, index)
      .reduce((total, consolePrecedente) => total + consolePrecedente.nombre_jeux, 0);
    const longueur = totalJeuxRepartis
      ? (perimetre * consoleInfo.nombre_jeux) / totalJeuxRepartis
      : 0;

    return {
      ...consoleInfo,
      couleur: COULEURS_GRAPHIQUE[index % COULEURS_GRAPHIQUE.length],
      longueur,
      decalage: totalJeuxRepartis
        ? -(perimetre * jeuxAvant) / totalJeuxRepartis
        : 0,
    };
  });

  return (
    <main className="admin-console">
      <div className="admin-coque">
        <ViewTransition name="retro-display" share="morph" default="none">
          <div className="admin-ecran">
            <nav className="admin-navigation" aria-label="Navigation principale">
              <span aria-current="page">Accueil</span>
              <Link href="/liste/consoles">Collection</Link>
              <Link href="/liste/jeux">Catalogue</Link>
              <Link href="/accueil/admin#demandes">Admin</Link>
            <BoutonDeconnexion />
            </nav>

            <div className="admin-contenu">
              <section className="admin-apercu">
                <h1>
                  <span>[</span> Retro Collector <span>]</span>
                </h1>

                <div className="admin-apercu-grille">
                  <div className="admin-cartes-stats">
                    <article className="admin-carte-stat">
                      <Image
                        className="admin-stat-image"
                        src="/images/admin/jeux-bdd.png"
                        alt=""
                        width={85}
                        height={87}
                      />
                      <div>
                        <span>Jeux en BDD</span>
                        <strong>{statistiques?.total_jeux ?? "—"}</strong>
                        <small>
                          {statistiques?.total_consoles ?? "—"} consoles
                        </small>
                      </div>
                    </article>
                    <article className="admin-carte-stat">
                      <Image
                        className="admin-stat-image"
                        src="/images/admin/transactions.png"
                        alt=""
                        width={99}
                        height={92}
                      />
                      <div>
                        <span>Transactions</span>
                        <strong className="admin-stat-a-venir">À venir</strong>
                        <small>Table à ajouter</small>
                      </div>
                    </article>
                    <article className="admin-carte-stat">
                      <Image
                        className="admin-stat-image"
                        src="/images/admin/membres-valides.png"
                        alt=""
                        width={78}
                        height={91}
                      />
                      <div>
                        <span>Membres validés</span>
                        <strong>{statistiques?.total_membres ?? "—"}</strong>
                        <small>
                          {statistiques?.en_attente ?? "—"} en attente
                        </small>
                      </div>
                    </article>
                  </div>

                  <div className="admin-graphique">
                    <h2 className="admin-graphique-titre">
                      Répartition des jeux par console
                    </h2>
                    <div className="admin-graphique-contenu">
                      <svg
                        className="admin-donut"
                        viewBox="0 0 100 100"
                        role="img"
                        aria-label={`Répartition de ${totalJeuxRepartis} jeux par console`}
                      >
                        <circle
                          className="admin-donut-fond"
                          cx="50"
                          cy="50"
                          r="38"
                        />
                        {segmentsGraphique.map((segment) => (
                          <circle
                            key={segment.nom}
                            className="admin-donut-segment"
                            cx="50"
                            cy="50"
                            r="38"
                            style={{ stroke: segment.couleur }}
                            strokeDasharray={`${segment.longueur} ${perimetre - segment.longueur}`}
                            strokeDashoffset={segment.decalage}
                          />
                        ))}
                        <text x="50" y="47" textAnchor="middle">
                          {totalJeuxRepartis}
                        </text>
                        <text
                          className="admin-donut-legende"
                          x="50"
                          y="59"
                          textAnchor="middle"
                        >
                          jeux
                        </text>
                      </svg>
                      <div className="admin-legende">
                        {donneesGraphique.map((consoleInfo, index) => (
                          <span key={consoleInfo.nom}>
                            <i
                              className="admin-point"
                              style={{
                                backgroundColor:
                                  COULEURS_GRAPHIQUE[
                                    index % COULEURS_GRAPHIQUE.length
                                  ],
                              }}
                            />
                            {consoleInfo.nom}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <aside className="admin-colonne">
                <div className="admin-alerte">
                  <span aria-hidden="true">⚠</span>
                  <strong>
                    {statistiques?.en_attente ?? demandes.length} inscription
                    {(statistiques?.en_attente ?? demandes.length) === 1
                      ? ""
                      : "s"}{" "}
                    en attente
                  </strong>
                  <a href="#demandes">Voir tout</a>
                </div>

                <section
                  id="demandes"
                  className="admin-demandes"
                  aria-labelledby="titre-demandes"
                >
                  <div className="admin-demandes-entete">
                    <h2 id="titre-demandes">À valider</h2>
                    <span>{demandes.length}</span>
                  </div>

                  {chargement && <p>Chargement des inscriptions...</p>}
                  {erreur && <p role="alert">{erreur}</p>}
                  {message && <p role="status">{message}</p>}

                  {!chargement && !erreur && demandes.length === 0 && (
                    <p>Aucune inscription en attente.</p>
                  )}

                  {demandes.length > 0 && (
                    <ul className="admin-liste-demandes">
                      {demandes.map((demande) => (
                        <li key={demande.id_utilisateur}>
                          <div>
                            <strong>{demande.pseudo}</strong>
                            <span>{demande.email}</span>
                          </div>
                          <button
                            type="button"
                            disabled={
                              validationEnCours === demande.id_utilisateur
                            }
                            onClick={() =>
                              void validerInscription(demande.id_utilisateur)
                            }
                          >
                            {validationEnCours === demande.id_utilisateur
                              ? "..."
                              : "Valider"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="admin-maintenance">
                  <strong>Mode maintenance</strong>
                  <div>
                    <button type="button" className="admin-toggle-actif" disabled>
                      OFF
                    </button>
                    <button type="button" disabled>
                      ON
                    </button>
                  </div>
                  <small>À connecter plus tard</small>
                </section>

                <section className="admin-serveur">
                  <strong>
                    Serveur :{" "}
                    {chargement
                      ? "VÉRIFICATION..."
                      : apiDisponible
                        ? "OK"
                        : "HORS LIGNE"}
                  </strong>
                  <span>Ping : non mesuré</span>
                  <span>BDD : {statistiques ? "100% EN LIGNE" : "INCONNUE"}</span>
                </section>
              </aside>
          </div>
        </div>
        </ViewTransition>
      </div>
    </main>
  );
}
