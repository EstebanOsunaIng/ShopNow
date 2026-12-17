-- =====================================================================
-- 0800 · Supabase Storage: imágenes de productos
-- Ruta obligatoria: <store_id>/<product_id>/<archivo>. Lectura pública;
-- escritura solo para miembros con catalog.manage de ESA tienda.
-- Solo imágenes (jpg, png, webp, avif) de hasta 5 MB.
-- El bloque se omite si el esquema storage no existe (pruebas locales).
-- =====================================================================
do $outer$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    raise notice 'Esquema storage no encontrado: se omite la configuración de Storage.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy product_images_insert on storage.objects for insert to authenticated
    with check (
      bucket_id = 'product-images'
      and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp', 'avif')
      and (storage.foldername(name))[1] = any ((select app.my_writable_store_ids_with('catalog.manage'))::text[])
    )
  $p$;
  execute $p$
    create policy product_images_update on storage.objects for update to authenticated
    using (bucket_id = 'product-images' and (storage.foldername(name))[1] = any ((select app.my_writable_store_ids_with('catalog.manage'))::text[]))
  $p$;
  execute $p$
    create policy product_images_delete on storage.objects for delete to authenticated
    using (bucket_id = 'product-images' and (storage.foldername(name))[1] = any ((select app.my_writable_store_ids_with('catalog.manage'))::text[]))
  $p$;
end
$outer$;
