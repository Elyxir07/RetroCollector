-- À exécuter une seule fois après avoir importé retrocollector.sql.
-- Les comptes existants sont en attente par défaut ; les administrateurs restent actifs.
ALTER TABLE utilisateurs
  ADD COLUMN valide TINYINT(1) NOT NULL DEFAULT 0;

UPDATE utilisateurs
SET valide = 1
WHERE id_roles = 1;
