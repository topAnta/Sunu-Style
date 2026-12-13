-- SUNU STYLE devient une boutique de hijabs pour femmes.
-- Désactive les anciennes catégories (elles restent en base pour ne pas casser
-- d'éventuels anciens produits) et ajoute les catégories de hijabs.

update public.categories set is_active = false
where slug in ('femmes', 'hommes', 'chaussures', 'hijabs', 'accessoires');

insert into public.categories (slug, name_fr, name_wo, sort_order, is_active) values
  ('hijabs-jersey',     'Hijabs jersey',             'Hijab jersey',             1, true),
  ('hijabs-mousseline', 'Hijabs mousseline',         'Hijab mousseline',         2, true),
  ('hijabs-soie-satin', 'Soie & satin',              'Soie & satin',             3, true),
  ('khimars',           'Khimars',                   'Khimar',                   4, true),
  ('accessoires-hijab', 'Sous-hijabs & accessoires', 'Sous-hijab & accessoires', 5, true)
on conflict (slug) do update
  set name_fr = excluded.name_fr, name_wo = excluded.name_wo,
      sort_order = excluded.sort_order, is_active = true;

-- Les produits encore rangés dans une ancienne catégorie n'apparaîtront plus
-- dans les filtres : il suffit de les modifier dans « Mon espace » pour
-- choisir une nouvelle catégorie de hijab.
