-- Imprimerie / copy-shop : espace de stockage privé des fichiers envoyés par les clients.
-- Aucun accès public : le serveur (clé de service) dépose les fichiers et crée des liens temporaires de téléchargement.
insert into storage.buckets (id, name, public, file_size_limit)
values ('print-files', 'print-files', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;
