-- Videoklipp (27. des 2026): bøtta for krypterte filer tar opp til 50 MB per fil (var 3 MB). 50 MB er maks på Supabase Free.
-- Kjørt i Supabase som «chat_files_limit_50mb» etter Dans ok.
update storage.buckets set file_size_limit = 52428800 where id = 'chat-files';
