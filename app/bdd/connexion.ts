import 'server-only'
import mysql from 'mysql2/promise'

export const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
})



// Exemple d'usage de la connexion à la base de données :

/* 

import { db } from '../bdd/connexion'

type Categorie = { id_categories: number; libelle: string }

export default async function Page() {
  const [categories] = await db.query<Categorie[]>(
    'SELECT id_categories, libelle FROM categories'
  )

  return <ul>{categories.map(c => <li key={c.id_categories}>{c.libelle}</li>)}</ul>
}
  
*/