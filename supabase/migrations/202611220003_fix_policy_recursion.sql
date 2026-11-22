-- SUNU STYLE : corrige la récursion entre les règles RLS de products et sellers.
-- À exécuter APRÈS 202611210002_direct_publish.sql.

create or replace function public.seller_is_active(sid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.is_active from public.sellers s where s.id = sid), false)
$$;
revoke execute on function public.seller_is_active(uuid) from public;
grant execute on function public.seller_is_active(uuid) to anon, authenticated;

drop policy if exists "products public read published" on public.products;
create policy "products public read published" on public.products for select to anon, authenticated using (
  (status = 'published' and public.seller_is_active(seller_id))
  or seller_id = (select auth.uid()) or (select public.is_admin())
);

drop policy if exists "seller creates own product" on public.products;
create policy "seller creates own product" on public.products for insert to authenticated with check (
  seller_id = (select auth.uid()) and status in ('draft','published') and public.seller_is_active((select auth.uid()))
);

drop policy if exists "seller updates own product" on public.products;
create policy "seller updates own product" on public.products for update to authenticated
  using (seller_id = (select auth.uid()) and public.seller_is_active((select auth.uid())))
  with check (seller_id = (select auth.uid()) and status in ('draft','published'));
