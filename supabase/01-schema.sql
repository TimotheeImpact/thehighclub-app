-- =====================================================================
-- The High Club - appli membres (bêta) : base de données Supabase
-- A coller une seule fois dans Supabase > SQL Editor > New query > Run.
-- =====================================================================

-- 1. Liste des membres autorisés (remplie par le bureau)
create table if not exists public.membres (
  email        text primary key check (email = lower(email)),
  code         text unique not null,           -- code membre personnel, ex. THC-4F7K
  prenom       text,
  nom          text,
  role         text not null default 'membre' check (role in ('membre','admin')),
  user_id      uuid unique references auth.users(id) on delete set null,
  actif        boolean not null default true,
  cree_le      timestamptz not null default now()
);
alter table public.membres enable row level security;
-- Personne ne lit cette table directement : tout passe par les fonctions ci-dessous.

-- Est-ce que la personne connectée est un membre actif ?
create or replace function public.est_membre() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membres
                 where email = lower(auth.jwt() ->> 'email') and actif);
$$;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membres
                 where email = lower(auth.jwt() ->> 'email') and actif and role = 'admin');
$$;

-- Etape 1 de la connexion : le code membre correspond-il à cet e-mail ?
-- (appelable sans être connecté, ne renvoie que vrai / faux)
create or replace function public.verifier_code(p_email text, p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membres
                 where email = lower(trim(p_email))
                   and upper(code) = upper(trim(p_code))
                   and actif);
$$;
grant execute on function public.verifier_code(text, text) to anon, authenticated;

-- Après la connexion : relie le compte au membre et crée son profil vide
create or replace function public.activer_compte() returns void
language plpgsql security definer set search_path = public as $$
declare m membres;
begin
  select * into m from membres where email = lower(auth.jwt() ->> 'email') and actif;
  if not found then raise exception 'Pas membre'; end if;
  update membres set user_id = auth.uid() where email = m.email;
  insert into profils (id, prenom, nom) values (auth.uid(), m.prenom, m.nom)
  on conflict (id) do nothing;
end $$;
grant execute on function public.activer_compte() to authenticated;

create or replace function public.mon_role() returns text
language sql stable security definer set search_path = public as $$
  select role from membres where email = lower(auth.jwt() ->> 'email') and actif;
$$;
grant execute on function public.mon_role() to authenticated;

-- 2. Profils (façon LinkedIn, sans numéro de téléphone)
create table if not exists public.profils (
  id           uuid primary key references auth.users(id) on delete cascade,
  prenom       text,
  nom          text,
  titre        text,              -- ex. Analyste investissement
  entreprise   text,
  ville        text,
  bio          text check (char_length(bio) <= 600),
  linkedin     text,
  photo        text,              -- chemin dans le stockage "photos"
  cv           text,              -- chemin dans le stockage "cv"
  experiences  jsonb not null default '[]',   -- [{poste, entreprise, debut, fin}]
  formations   jsonb not null default '[]',   -- [{diplome, ecole, annee}]
  centres      text[] not null default '{}',  -- ex. {Bureaux, Data centers, Résidentiel}
  visible      boolean not null default true, -- apparaître dans l'annuaire
  maj_le       timestamptz not null default now()
);
alter table public.profils enable row level security;
create policy "membres lisent les profils visibles" on public.profils
  for select using (est_membre() and (visible or id = auth.uid()));
create policy "chacun crée son profil" on public.profils
  for insert with check (id = auth.uid() and est_membre());
create policy "chacun modifie son profil" on public.profils
  for update using (id = auth.uid()) with check (id = auth.uid());

-- 3. Contenus publiés par le bureau : actu, événements, offres
create table if not exists public.actus (
  id         bigint generated always as identity primary key,
  titre      text not null,
  texte      text,
  image      text,
  lien       text,
  publie_le  timestamptz not null default now()
);
create table if not exists public.evenements (
  id          bigint generated always as identity primary key,
  titre       text not null,
  debut       timestamptz not null,
  fin         timestamptz,
  lieu        text,
  description text,
  lien        text,               -- inscription
  image       text
);
create table if not exists public.offres (
  id          bigint generated always as identity primary key,
  titre       text not null,
  entreprise  text not null,
  type        text not null default 'CDI' check (type in ('CDI','CDD','Stage','Alternance','VIE','Freelance')),
  lieu        text,
  description text,
  lien        text,               -- candidature
  contact_id  uuid references public.profils(id) on delete set null, -- membre à contacter via le chat
  publie_le   timestamptz not null default now(),
  active      boolean not null default true
);
do $$ declare t text; begin
  foreach t in array array['actus','evenements','offres'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "membres lisent" on public.%I for select using (est_membre())', t);
    execute format('create policy "admins écrivent" on public.%I for all using (est_admin()) with check (est_admin())', t);
  end loop;
end $$;

-- 4. Chat entre membres
create table if not exists public.conversations (
  id         bigint generated always as identity primary key,
  a          uuid not null references public.profils(id) on delete cascade,
  b          uuid not null references public.profils(id) on delete cascade,
  maj_le     timestamptz not null default now(),
  check (a < b),
  unique (a, b)
);
create table if not exists public.messages (
  id               bigint generated always as identity primary key,
  conversation_id  bigint not null references public.conversations(id) on delete cascade,
  auteur           uuid not null references public.profils(id) on delete cascade default auth.uid(),
  texte            text not null check (char_length(texte) between 1 and 2000),
  envoye_le        timestamptz not null default now(),
  lu               boolean not null default false
);
create index if not exists messages_conv on public.messages (conversation_id, envoye_le);
create table if not exists public.blocages (
  qui    uuid not null references public.profils(id) on delete cascade default auth.uid(),
  bloque uuid not null references public.profils(id) on delete cascade,
  primary key (qui, bloque)
);
create table if not exists public.signalements (
  id          bigint generated always as identity primary key,
  auteur      uuid not null default auth.uid(),
  cible       uuid not null references public.profils(id) on delete cascade,
  message_id  bigint references public.messages(id) on delete set null,
  raison      text,
  cree_le     timestamptz not null default now()
);
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.blocages      enable row level security;
alter table public.signalements  enable row level security;

create or replace function public.dans_conversation(c bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversations where id = c and auth.uid() in (a, b));
$$;

-- Vrai si l'autre membre de la conversation m'a bloqué (lu en contournant les règles, sans rien révéler d'autre)
create or replace function public.bloque_par_autre(c bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversations cv join blocages bl
                 on bl.qui = case when cv.a = auth.uid() then cv.b else cv.a end and bl.bloque = auth.uid()
                 where cv.id = c);
$$;

create policy "voir mes conversations" on public.conversations
  for select using (auth.uid() in (a, b));
create policy "lire mes messages" on public.messages
  for select using (dans_conversation(conversation_id));
create policy "écrire dans mes conversations" on public.messages
  for insert with check (
    auteur = auth.uid() and est_membre() and dans_conversation(conversation_id)
    and not bloque_par_autre(conversation_id));
create policy "marquer comme lu" on public.messages
  for update using (dans_conversation(conversation_id) and auteur <> auth.uid());
revoke update on public.messages from authenticated;
grant update (lu) on public.messages to authenticated;
create policy "mes blocages" on public.blocages
  for all using (qui = auth.uid()) with check (qui = auth.uid());
create policy "signaler" on public.signalements
  for insert with check (auteur = auth.uid() and est_membre());
create policy "admins lisent les signalements" on public.signalements
  for select using (est_admin());

-- Ouvre (ou retrouve) la conversation avec un autre membre
create or replace function public.ouvrir_conversation(autre uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare x uuid := least(auth.uid(), autre); y uuid := greatest(auth.uid(), autre); cid bigint;
begin
  if not est_membre() or autre = auth.uid() then raise exception 'Interdit'; end if;
  if not exists (select 1 from profils where id = autre) then raise exception 'Membre inconnu'; end if;
  insert into conversations (a, b) values (x, y) on conflict (a, b) do nothing;
  select id into cid from conversations where a = x and b = y;
  return cid;
end $$;
grant execute on function public.ouvrir_conversation(uuid) to authenticated;

-- Met la conversation en haut de la liste à chaque message
create or replace function public.maj_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin update conversations set maj_le = new.envoye_le where id = new.conversation_id; return new; end $$;
drop trigger if exists messages_maj on public.messages;
create trigger messages_maj after insert on public.messages
  for each row execute function public.maj_conversation();

-- Messages en direct
alter publication supabase_realtime add table public.messages;

-- 5. Stockage : photos de profil et CV (PDF), visibles des seuls membres
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg','image/png','image/webp']),
       ('cv', 'cv', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

create policy "membres voient photos et CV" on storage.objects
  for select using (bucket_id in ('photos','cv') and public.est_membre());
create policy "chacun dépose dans son dossier" on storage.objects
  for insert with check (bucket_id in ('photos','cv') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chacun remplace ses fichiers" on storage.objects
  for update using (bucket_id in ('photos','cv') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chacun supprime ses fichiers" on storage.objects
  for delete using (bucket_id in ('photos','cv') and (storage.foldername(name))[1] = auth.uid()::text);

-- 6. Parcours thématiques (façon Duolingo) : progression de chaque membre
create table if not exists public.parcours_progression (
  membre     uuid not null references public.profils(id) on delete cascade default auth.uid(),
  parcours   text not null,
  module     text not null,
  xp         int  not null default 0 check (xp between 0 and 500),
  fini_le    timestamptz not null default now(),
  primary key (membre, parcours, module)
);
alter table public.parcours_progression enable row level security;
create policy "ma progression" on public.parcours_progression
  for all using (membre = auth.uid()) with check (membre = auth.uid() and est_membre());

-- Classement des membres (prénom + initiale du nom + total XP), lisible par les membres
create or replace function public.classement_parcours(p text default null)
returns table (id uuid, nom text, xp bigint)
language sql stable security definer set search_path = public as $$
  select pr.id, coalesce(pr.prenom,'Membre') || ' ' || coalesce(left(pr.nom,1) || '.', ''), sum(pp.xp)
  from parcours_progression pp join profils pr on pr.id = pp.membre
  where est_membre() and pr.visible and (p is null or pp.parcours = p)
  group by pr.id, pr.prenom, pr.nom order by 3 desc limit 20;
$$;
grant execute on function public.classement_parcours(text) to authenticated;
