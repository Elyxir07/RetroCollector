'use client';
import Link from "next/link";
import { useState } from "react";

export default function Accueil() {
  return (
    <div>
      <h1>Accueil</h1>
      <Link href="/connexion">Connexion</Link>
    </div>

  );
}
