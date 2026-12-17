-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : 127.0.0.1:3306
-- Généré le : jeu. 10 déc. 2026 à 11:17
-- Version du serveur : 9.1.0
-- Version de PHP : 8.4.0

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `retrocollector`
--

-- --------------------------------------------------------

--
-- Structure de la table `categories`
--

DROP TABLE IF EXISTS `categories`;
CREATE TABLE IF NOT EXISTS `categories` (
  `id_categories` int NOT NULL AUTO_INCREMENT,
  `libelle` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id_categories`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `categories`
--

INSERT INTO `categories` (`id_categories`, `libelle`) VALUES
(1, 'Plateforme'),
(2, 'RPG'),
(3, 'Course'),
(4, 'Combat'),
(5, 'Aventure'),
(6, 'Puzzle'),
(7, 'Arcade'),
(8, 'Shoot\'em up');

-- --------------------------------------------------------

--
-- Structure de la table `consoles`
--

DROP TABLE IF EXISTS `consoles`;
CREATE TABLE IF NOT EXISTS `consoles` (
  `id_consoles` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `annee` date NOT NULL,
  `prix_achat` decimal(10,2) NOT NULL,
  `prix_marche` decimal(10,2) NOT NULL,
  `couleurs` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id_etat` int NOT NULL,
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_consoles`),
  KEY `fk_consoles_etat` (`id_etat`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `consoles`
--

INSERT INTO `consoles` (`id_consoles`, `nom`, `annee`, `prix_achat`, `prix_marche`, `couleurs`, `id_etat`) VALUES
(1, 'Nintendo Entertainment System', '1983-07-15', 60.00, 120.00, 'Gris et noir', 3),
(2, 'Super Nintendo', '1990-11-21', 90.00, 150.00, 'Gris clair et violet', 2),
(3, 'Sega Mega Drive', '1988-10-29', 55.00, 95.00, 'Noir', 3),
(4, 'Game Boy', '1989-04-21', 40.00, 80.00, 'Gris', 4),
(5, 'PlayStation', '1994-12-03', 35.00, 70.00, 'Gris', 3),
(6, 'Dreamcast', '1998-11-27', 80.00, 130.00, 'Blanc', 2),
(7, 'Neo Geo AES', '1990-04-26', 450.00, 1200.00, 'Noir', 2),
(8, 'Atari 2600', '1977-10-14', 70.00, 110.00, 'Noir et bois', 4);

-- --------------------------------------------------------

--
-- Structure de la table `etat`
--

DROP TABLE IF EXISTS `etat`;
CREATE TABLE IF NOT EXISTS `etat` (
  `id_etat` int NOT NULL AUTO_INCREMENT,
  `libelle` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id_etat`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `etat`
--

INSERT INTO `etat` (`id_etat`, `libelle`) VALUES
(1, 'Neuf (scellé)'),
(2, 'Très bon état'),
(3, 'Bon état'),
(4, 'État moyen'),
(5, 'Pour pièces');

-- --------------------------------------------------------

--
-- Structure de la table `jeux`
--

DROP TABLE IF EXISTS `jeux`;
CREATE TABLE IF NOT EXISTS `jeux` (
  `id_jeux` int NOT NULL AUTO_INCREMENT,
  `nom` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `annee` date NOT NULL,
  `prix_achat` decimal(10,2) NOT NULL,
  `prix_marche` decimal(10,2) NOT NULL,
  `id_categories` int NOT NULL,
  `id_etat` int NOT NULL,
  `image_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_jeux`),
  KEY `fk_jeux_categories` (`id_categories`),
  KEY `fk_jeux_etat` (`id_etat`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `jeux`
--

INSERT INTO `jeux` (`id_jeux`, `nom`, `annee`, `prix_achat`, `prix_marche`, `id_categories`, `id_etat`) VALUES
(1, 'Super Mario Bros.', '1985-09-13', 15.00, 35.00, 1, 3),
(2, 'The Legend of Zelda', '1986-02-21', 25.00, 60.00, 5, 3),
(3, 'Super Mario World', '1990-11-21', 20.00, 45.00, 1, 2),
(4, 'Chrono Trigger', '1995-03-11', 120.00, 250.00, 2, 2),
(5, 'Sonic the Hedgehog', '1991-06-23', 8.00, 20.00, 1, 3),
(6, 'Streets of Rage 2', '1992-12-20', 30.00, 65.00, 4, 2),
(7, 'Tetris', '1989-06-14', 10.00, 25.00, 6, 4),
(8, 'Pokémon Version Rouge', '1996-02-27', 35.00, 70.00, 2, 3),
(9, 'Gran Turismo', '1997-12-23', 5.00, 12.00, 3, 2),
(10, 'Final Fantasy VII', '1997-01-31', 18.00, 40.00, 2, 2),
(11, 'Crazy Taxi', '1999-01-21', 12.00, 30.00, 3, 1),
(12, 'Metal Slug', '1996-04-19', 300.00, 900.00, 8, 2),
(13, 'Pac-Man', '1982-03-24', 6.00, 15.00, 7, 4);

-- --------------------------------------------------------

--
-- Structure de la table `posseder`
--

DROP TABLE IF EXISTS `posseder`;
CREATE TABLE IF NOT EXISTS `posseder` (
  `id_consoles` int NOT NULL,
  `id_jeux` int NOT NULL,
  PRIMARY KEY (`id_consoles`,`id_jeux`),
  KEY `fk_posseder_jeux` (`id_jeux`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `posseder`
--

INSERT INTO `posseder` (`id_consoles`, `id_jeux`) VALUES
(1, 1),
(1, 2),
(2, 3),
(2, 4),
(3, 5),
(3, 6),
(4, 7),
(4, 8),
(5, 9),
(5, 10),
(6, 11),
(7, 12),
(8, 13);

-- --------------------------------------------------------

--
-- Structure de la table `roles`
--

DROP TABLE IF EXISTS `roles`;
CREATE TABLE IF NOT EXISTS `roles` (
  `id_roles` int NOT NULL AUTO_INCREMENT,
  `libelle` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id_roles`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `roles`
--

INSERT INTO `roles` (`id_roles`, `libelle`) VALUES
(1, 'Administrateur'),
(2, 'Visiteur');

-- --------------------------------------------------------

--
-- Structure de la table `utilisateurs`
--

DROP TABLE IF EXISTS `utilisateurs`;
CREATE TABLE IF NOT EXISTS `utilisateurs` (
  `id_utilisateur` int NOT NULL AUTO_INCREMENT,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mdp` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pseudo` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `id_roles` int NOT NULL,
  PRIMARY KEY (`id_utilisateur`),
  UNIQUE KEY `uq_utilisateurs_email` (`email`),
  KEY `fk_utilisateurs_roles` (`id_roles`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Déchargement des données de la table `utilisateurs`
--

INSERT INTO `utilisateurs` (`id_utilisateur`, `email`, `mdp`, `pseudo`, `id_roles`) VALUES
(1, 'admin@retrocollector.fr', '$2y$10$Zx8Qm1Lk3Vb7Nt5Rp2Wd9eHs4Jf6Ga0Cy8Uo1Ti3Xe5Mb7Kq9Lw2', 'AdminRetro', 1),
(2, 'visiteur@example.com', '$2y$10$Wd9Xs1Qb5Nc7Vk3Lp8Rm2eTf4Jh6Gy0Ca1Uo7Ti3Ze9Mb5Kq2Lw', 'InvitéCurieux', 2);

--
-- Contraintes pour les tables déchargées
--

--
-- Contraintes pour la table `consoles`
--
ALTER TABLE `consoles`
  ADD CONSTRAINT `fk_consoles_etat` FOREIGN KEY (`id_etat`) REFERENCES `etat` (`id_etat`);

--
-- Contraintes pour la table `jeux`
--
ALTER TABLE `jeux`
  ADD CONSTRAINT `fk_jeux_categories` FOREIGN KEY (`id_categories`) REFERENCES `categories` (`id_categories`),
  ADD CONSTRAINT `fk_jeux_etat` FOREIGN KEY (`id_etat`) REFERENCES `etat` (`id_etat`);

--
-- Contraintes pour la table `posseder`
--
ALTER TABLE `posseder`
  ADD CONSTRAINT `fk_posseder_consoles` FOREIGN KEY (`id_consoles`) REFERENCES `consoles` (`id_consoles`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_posseder_jeux` FOREIGN KEY (`id_jeux`) REFERENCES `jeux` (`id_jeux`) ON DELETE CASCADE;

--
-- Contraintes pour la table `utilisateurs`
--
ALTER TABLE `utilisateurs`
  ADD CONSTRAINT `fk_utilisateurs_roles` FOREIGN KEY (`id_roles`) REFERENCES `roles` (`id_roles`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
