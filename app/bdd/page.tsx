import { Suspense } from 'react'
import type { RowDataPacket } from 'mysql2'
import { db } from './connexion'

interface Categorie extends RowDataPacket {
  id_categories: number
  libelle: string
}

async function ListeCategories() {
  const [categories] = await db.query<Categorie[]>(
    'SELECT id_categories, libelle FROM categories'
  )

  return <ul>{categories.map(c => <li key={c.id_categories}>{c.libelle}</li>)}</ul>
}

export default function Page() {
  return (
    <Suspense fallback={<p>Chargement des catégories...</p>}>
      <ListeCategories />
    </Suspense>
  )
}
