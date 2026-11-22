# SUNU STYLE

Application e-commerce indépendante pour une boutique familiale au Sénégal. Le dépôt ne contient aucune configuration StudLife.

## État actuel

- Vitrine React responsive avec recherche, filtre de catégorie/prix et sélecteur FR/WO.
- Catalogue alimenté par Supabase lorsqu'il est configuré; aucun faux produit réel n'est inclus.
- Schéma PostgreSQL initial et politiques RLS dans `supabase/migrations/`.
- WhatsApp construit à partir du numéro du vendeur enregistré; aucun numéro n'est prérempli.
- L'interface indique qu'une traduction wolof est à vérifier tant que son statut n'est pas `verified`.
- Emplacement publicitaire discret en attente d'un compte AdSense.

## Démarrage local

1. Installer Node.js LTS.
2. Dans ce dossier, exécuter `npm install` puis `npm run dev`.
3. Copier `.env.example` vers `.env.local` et ajouter uniquement l'URL et la clé publique publishable du projet Supabase SUNU STYLE.
4. Ne jamais mettre une clé `service_role` dans une variable `VITE_` ni dans le navigateur.

Sans projet Supabase configuré, la vitrine s'affiche avec un catalogue vide et une indication de configuration. Les photos de couverture sont des visuels d'ambiance distants; elles ne représentent pas des produits en vente.

## Configuration manuelle Supabase requise

Créer un nouveau projet Supabase réservé à SUNU STYLE, puis appliquer le SQL de `supabase/migrations/202611210001_initial_schema.sql` dans son SQL Editor. Cette migration ajoute l'authentification déclenchée par profil vendeur, les tables, le stockage d'images et les politiques RLS. Elle n'insère que les cinq catégories de base, jamais des utilisateurs ni des produits.

Après création du projet, renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans `.env.local`. Le premier compte admin devra être créé puis promu manuellement depuis l'éditeur SQL en mettant `profiles.role = 'admin'` pour son UUID connu. Ne jamais exposer cette opération dans une inscription publique.

Le parcours de création de comptes vendeurs doit être administré; ne pas laisser l'inscription publique attribuer un accès de vendeur sans vérification. Avant le lancement, examiner les politiques RLS et les limites de stockage, puis définir la procédure de modération et de validation des traductions.

## Déploiement ultérieur

Créer un dépôt GitHub neuf pour ce dossier et un projet Vercel neuf, puis y configurer les deux variables d'environnement publiques du projet SUNU STYLE. Ajouter les secrets uniquement dans les paramètres Vercel protégés. Ne pas réutiliser de dépôt ou de projet appartenant à StudLife.
