-- Brukernavn (Dan 10. des 2026): en kort @adresse kompisene kan skrive inn for å finne deg, uten at du må gi bort e-posten.
-- Alt annet (kompiser, meldinger, nøkler, push) peker fortsatt på bruker-id-en og er uendret.

alter table public.profiles add column username text;
alter table public.profiles add column find_by_email boolean not null default true; -- eksisterende brukere: på (ingenting slutter å virke)
alter table public.profiles alter column find_by_email set default false;           -- nye brukere: av
alter table public.profiles add constraint profiles_username_check check (username is null or username ~ '^[a-z0-9_]{3,20}$');
create unique index profiles_username_key on public.profiles (username);

-- Navn ingen kan ta. Ikke lesbar for klientene (RLS på, ingen policy).
create table public.reserved_usernames (name text primary key);
insert into public.reserved_usernames(name) values
  ('admin'),('administrator'),('prek'),('prekapp'),('support'),('help'),('hjelp'),('root'),('system'),('moderator'),('mod'),
  ('team'),('staff'),('official'),('info'),('security'),('sikkerhet'),('null'),('undefined'),('anonymous'),('anonym'),
  ('me'),('meg'),('deg'),('you'),('alle'),('everyone'),('here'),('kontakt'),('contact'),('abuse'),('postmaster'),('noreply'),('no_reply');
alter table public.reserved_usernames enable row level security;
revoke all on public.reserved_usernames from anon, authenticated;

-- Gamle brukernavn står sperret i 30 dager etter et bytte, så ingen kan overta navnet og late som de er deg. Eieren kan ta det tilbake selv.
create table public.username_history (
  name text primary key,
  owner uuid not null references public.profiles(id) on delete cascade,
  free_at timestamptz not null
);
alter table public.username_history enable row level security;
revoke all on public.username_history from anon, authenticated;

-- Telling av oppslag per bruker, så ingen kan lete etter hvem som finnes (maks 120 navn per 10 minutter).
create table public.username_checks (user_id uuid not null, at timestamptz not null default now());
create index username_checks_at_idx on public.username_checks (at);
create index username_checks_user_idx on public.username_checks (user_id, at);
alter table public.username_checks enable row level security;
revoke all on public.username_checks from anon, authenticated;

-- Klienten får lage profil med disse feltene (brukernavnet settes bare via set_username), og slå e-postoppslag av og på.
revoke insert on public.profiles from authenticated;
grant insert (id, fp, name, pub) on public.profiles to authenticated;
grant update (find_by_email) on public.profiles to authenticated;

-- ---------------------------------------------------------------- hjelpefunksjoner (ikke tilgjengelige for klientene)
create function public.uname_norm(p text) returns text
  language sql immutable set search_path = ''
as $$ select lower(regexp_replace(btrim(coalesce(p,'')), '^@+', '')) $$;

create function public.username_ok(p text) returns text
  language sql stable security definer set search_path = ''
as $$
  select case
    when p is null or p !~ '^[a-z0-9_]{3,20}$' then 'ugyldig'
    when exists (select 1 from public.reserved_usernames r where r.name = p) then 'reservert'
    when exists (select 1 from public.profiles x where x.username = p) then 'tatt'
    when exists (select 1 from public.username_history h where h.name = p and h.free_at > now() and h.owner <> (select auth.uid())) then 'tatt'
    else null end
$$;

create function public.username_rate(p_n int) returns void
  language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); c int;
begin
  if me is null then raise exception 'ikke innlogget'; end if;
  delete from public.username_checks where at < now() - interval '1 hour';
  select count(*) into c from public.username_checks where user_id = me and at > now() - interval '10 minutes';
  if c + p_n > 120 then raise exception 'for mange forsøk, vent litt'; end if;
  insert into public.username_checks(user_id) select me from generate_series(1, p_n);
end $$;

-- ---------------------------------------------------------------- funksjoner appen kaller
-- Hvilke av disse navnene er ledige? (opptil 10 om gangen)
create function public.usernames_free(p_names text[]) returns text[]
  language plpgsql security definer set search_path = ''
as $$
declare r text[] := '{}'; x text;
begin
  if p_names is null or cardinality(p_names) = 0 then return r; end if;
  if cardinality(p_names) > 10 then raise exception 'for mange navn'; end if;
  perform public.username_rate(cardinality(p_names));
  foreach x in array p_names loop
    x := public.uname_norm(x);
    if public.username_ok(x) is null then r := r || x; end if;
  end loop;
  return r;
end $$;

-- Sett eller bytt eget brukernavn. Det gamle sperres i 30 dager (men du kan ta det tilbake selv).
create function public.set_username(p_name text) returns text
  language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid()); n text := public.uname_norm(p_name); old text; code text;
begin
  if me is null then raise exception 'ikke innlogget'; end if;
  select username into old from public.profiles where id = me;
  if not found then raise exception 'lag profil først'; end if;
  if old is not distinct from n then return n; end if;
  perform public.username_rate(1);
  code := public.username_ok(n);
  if code = 'ugyldig' then raise exception 'ugyldig brukernavn'; end if;
  if code is not null then raise exception 'brukernavnet er ikke ledig'; end if;
  begin
    update public.profiles set username = n where id = me;
  exception when unique_violation then
    raise exception 'brukernavnet er ikke ledig';
  end;
  delete from public.username_history where name = n and owner = me;
  if old is not null then
    insert into public.username_history(name, owner, free_at) values (old, me, now() + interval '30 days')
    on conflict (name) do update set owner = excluded.owner, free_at = excluded.free_at;
  end if;
  return n;
end $$;

-- Eksakt treff på brukernavn (ingen liste å bla i). Samme svar som find_by_email.
create function public.find_by_username(p_name text) returns table(id uuid, name text, fp text, pub jsonb)
  language plpgsql security definer set search_path = ''
as $$
begin
  perform public.username_rate(1);
  return query
    select p.id, p.name, p.fp, p.pub from public.profiles p
    where p.username = public.uname_norm(p_name) and p.id <> (select auth.uid())
    limit 1;
end $$;

-- E-postoppslag finner bare dem som har latt det være på.
create or replace function public.find_by_email(p_email text)
  returns table(id uuid, name text, fp text, pub jsonb)
  language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, p.fp, p.pub
  from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email)) and p.id <> (select auth.uid()) and p.find_by_email
  limit 1
$$;

revoke execute on function public.uname_norm(text), public.username_ok(text), public.username_rate(int) from public, anon, authenticated;
revoke execute on function public.usernames_free(text[]), public.set_username(text), public.find_by_username(text) from public, anon;
grant execute on function public.usernames_free(text[]), public.set_username(text), public.find_by_username(text) to authenticated, service_role;
