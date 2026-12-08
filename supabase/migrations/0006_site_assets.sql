-- Public, read-only bucket for the app's own images and fonts (tier icons, plates, fonts).
-- Only the server (service role) writes to it; nobody signed in can upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 5242880, array['image/png','image/jpeg','font/woff2','application/octet-stream'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
