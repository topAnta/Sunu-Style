-- SUNU STYLE: schéma initial indépendant.
-- À exécuter uniquement dans le nouveau projet Supabase SUNU STYLE.
create extension if not exists pgcrypto;

create type public.app_role as enum ('seller', 'admin');
create type public.product_status as enum ('draft', 'pending', 'published', 'rejected');
create type public.translation_status as enum ('not_started', 'needs_review', 'verified');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role public.app_role not null default 'seller',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.sellers (
  id uuid primary key references public.profiles(id) on delete cascade,
  whatsapp_number text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint seller_phone_format check (whatsapp_number is null or whatsapp_number ~ '^\+[1-9][0-9]{7,14}$')
);
create table public.categories (
  id uuid primary key default gen_random_uuid(), slug text not null unique,
  name_fr text not null, name_wo text, is_active boolean not null default true,
  sort_order integer not null default 0, created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(), seller_id uuid not null references public.sellers(id) on delete cascade,
  category_id uuid not null references public.categories(id), name_fr text not null,
  name_wo text, description_fr text not null default '', description_wo text,
  translation_status public.translation_status not null default 'not_started',
  price_xof integer not null check (price_xof > 0), status public.product_status not null default 'draft',
  moderation_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.product_images (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null unique, alt_text text, sort_order integer not null default 0, created_at timestamptz not null default now()
);
create table public.platform_settings (
  key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now()
);

create index products_public_idx on public.products(status, created_at desc);
create index products_seller_idx on public.products(seller_id, created_at desc);
create index products_category_idx on public.products(category_id);
create index product_images_product_idx on public.product_images(product_id, sort_order);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'::public.app_role)
$$;
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''));
  insert into public.sellers (id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.sellers enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.platform_settings enable row level security;

create policy "profiles read self or admin" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles admin update" on public.profiles for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "sellers read self admin or published contact" on public.sellers for select to anon, authenticated using (id = (select auth.uid()) or (select public.is_admin()) or exists (select 1 from public.products p where p.seller_id = sellers.id and p.status = 'published'));
create policy "seller updates own contact" on public.sellers for update to authenticated using (id = (select auth.uid()) and is_active) with check (id = (select auth.uid()));
create policy "categories public read active" on public.categories for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "category admin manage" on public.categories for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products public read published" on public.products for select to anon, authenticated using (status = 'published' or seller_id = (select auth.uid()) or (select public.is_admin()));
create policy "seller creates own draft" on public.products for insert to authenticated with check (seller_id = (select auth.uid()) and status in ('draft','pending') and exists (select 1 from public.sellers s where s.id = (select auth.uid()) and s.is_active));
create policy "seller updates own unpublished" on public.products for update to authenticated using (seller_id = (select auth.uid()) and status in ('draft','pending','rejected')) with check (seller_id = (select auth.uid()) and status in ('draft','pending'));
create policy "seller deletes own draft" on public.products for delete to authenticated using (seller_id = (select auth.uid()) and status in ('draft','rejected'));
create policy "admin manages products" on public.products for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "images public read published or owner" on public.product_images for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id and (p.status = 'published' or p.seller_id = (select auth.uid()) or (select public.is_admin()))));
create policy "seller adds images to own drafts" on public.product_images for insert to authenticated with check (exists (select 1 from public.products p where p.id = product_id and p.seller_id = (select auth.uid()) and p.status in ('draft','pending')));
create policy "seller removes own product images" on public.product_images for delete to authenticated using (exists (select 1 from public.products p where p.id = product_id and p.seller_id = (select auth.uid()) and p.status in ('draft','pending','rejected')));
create policy "admin manages product images" on public.product_images for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "settings admin only" on public.platform_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "public reads product images" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy "seller uploads to own product folder" on storage.objects for insert to authenticated with check (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.products p where p.id::text = (storage.foldername(name))[2] and p.seller_id = (select auth.uid()) and p.status in ('draft','pending'))
);
create policy "seller deletes own product photos" on storage.objects for delete to authenticated using (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "admin manages product images storage" on storage.objects for all to authenticated using (bucket_id = 'product-images' and (select public.is_admin())) with check (bucket_id = 'product-images' and (select public.is_admin()));

-- Catégories de base (taxonomie du projet, pas des comptes ni données personnelles).
insert into public.categories (slug, name_fr, name_wo, sort_order) values
('femmes','Femmes','Jigéen',1), ('hommes','Hommes','Góor',2), ('chaussures','Chaussures','Dallu',3), ('hijabs','Hijabs','Hijab',4), ('accessoires','Accessoires','Yëf yu yokk',5)
on conflict (slug) do nothing;
