import { db } from './connexion'

type Categorie = { id_categories: number; libelle: string }

export default async function Page() {
  const [categories] = await db.query<Categorie[]>(
    'SELECT id_categories, libelle FROM categories'
  )

  return <ul>{categories.map(c => <li key={c.id_categories}>{c.libelle}</li>)}</ul>
}
