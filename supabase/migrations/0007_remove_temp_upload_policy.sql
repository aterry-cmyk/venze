-- The 'site' bucket is written only by the server; remove the temporary upload rule used to add brand art.
drop policy if exists site_upload_temp on storage.objects;
