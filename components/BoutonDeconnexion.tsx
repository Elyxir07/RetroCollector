"use client";

import { useRouter } from "next/navigation";

export default function BoutonDeconnexion() {
  const router = useRouter();

  function deconnecter() {
    sessionStorage.removeItem("retrocollector-token");
    router.replace("/connexion");
  }

  return (
    <button
      className="navigation-deconnexion"
      type="button"
      onClick={deconnecter}
    >
      Déconnexion
    </button>
  );
}
