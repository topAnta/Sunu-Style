-- SUNU STYLE : publication directe par les vendeurs, nom de boutique, outils admin.
-- À exécuter APRÈS 202611210001_initial_schema.sql, dans le SQL Editor du projet SUNU STYLE.

-- 1. Nom de boutique affiché aux clients (lu par la vitrine : seller:sellers(display_name, whatsapp_number)).
alter table public.sellers add column if not exists display_name text not null default '';
update public.sellers s set display_name = p.display_name
from public.profiles p where p.id = s.id and s.display_name = '' and p.display_name <> '';

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''));
  insert into public.sellers (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''));
  return new;
end;
$$;

-- 2. Un vendeur ne peut modifier que son nom de boutique et son WhatsApp (pas is_active).
revoke update on public.sellers from anon, authenticated;
grant update (display_name, whatsapp_number) on public.sellers to authenticated;

-- 3. Produits : publication directe, sans validation.
drop policy if exists "products public read published" on public.products;
create policy "products public read published" on public.products for select to anon, authenticated using (
  (status = 'published' and exists (select 1 from public.sellers s where s.id = seller_id and s.is_active))
  or seller_id = (select auth.uid()) or (select public.is_admin())
);

drop policy if exists "seller creates own draft" on public.products;
drop policy if exists "seller creates own product" on public.products;
create policy "seller creates own product" on public.products for insert to authenticated with check (
  seller_id = (select auth.uid()) and status in ('draft','published')
  and exists (select 1 from public.sellers s where s.id = (select auth.uid()) and s.is_active)
);

drop policy if exists "seller updates own unpublished" on public.products;
drop policy if exists "seller updates own product" on public.products;
create policy "seller updates own product" on public.products for update to authenticated
  using (seller_id = (select auth.uid()) and exists (select 1 from public.sellers s where s.id = (select auth.uid()) and s.is_active))
  with check (seller_id = (select auth.uid()) and status in ('draft','published'));

drop policy if exists "seller deletes own draft" on public.products;
drop policy if exists "seller deletes own product" on public.products;
create policy "seller deletes own product" on public.products for delete to authenticated using (seller_id = (select auth.uid()));

-- 4. Photos : le vendeur gère les photos de tous ses produits.
drop policy if exists "seller adds images to own drafts" on public.product_images;
drop policy if exists "seller adds images to own products" on public.product_images;
create policy "seller adds images to own products" on public.product_images for insert to authenticated with check (
  exists (select 1 from public.products p where p.id = product_id and p.seller_id = (select auth.uid()))
);
drop policy if exists "seller removes own product images" on public.product_images;
create policy "seller removes own product images" on public.product_images for delete to authenticated using (
  exists (select 1 from public.products p where p.id = product_id and p.seller_id = (select auth.uid()))
);

drop policy if exists "seller uploads to own product folder" on storage.objects;
create policy "seller uploads to own product folder" on storage.objects for insert to authenticated with check (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.products p where p.id::text = (storage.foldername(name))[2] and p.seller_id = (select auth.uid()))
);

-- 5. Outils admin (vérifient is_admin() côté serveur).
create or replace function public.admin_list_sellers()
returns table (id uuid, email text, display_name text, whatsapp_number text, is_active boolean, role public.app_role, product_count bigint, published_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Accès réservé à l''administratrice'; end if;
  return query
    select s.id, u.email::text, s.display_name, s.whatsapp_number, s.is_active, p.role,
      (select count(*) from public.products x where x.seller_id = s.id),
      (select count(*) from public.products x where x.seller_id = s.id and x.status = 'published')
    from public.sellers s
    join public.profiles p on p.id = s.id
    join auth.users u on u.id = s.id
    order by s.created_at;
end;
$$;

create or replace function public.admin_set_seller_active(target uuid, active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Accès réservé à l''administratrice'; end if;
  if target = auth.uid() and not active then raise exception 'Tu ne peux pas désactiver ton propre compte'; end if;
  update public.sellers set is_active = active where id = target;
end;
$$;

revoke execute on function public.admin_list_sellers() from public, anon;
revoke execute on function public.admin_set_seller_active(uuid, boolean) from public, anon;
grant execute on function public.admin_list_sellers() to authenticated;
grant execute on function public.admin_set_seller_active(uuid, boolean) to authenticated;
