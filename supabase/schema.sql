-- =============================================================
-- CEFEA Membros — schema do banco (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no SQL Editor do Supabase.
-- =============================================================

create extension if not exists "pgcrypto";

-- ---------- Papéis de acesso ----------
-- pendente   : criou conta mas ainda não foi liberado (não vê nada)
-- secretaria : cadastra, edita e consulta membros
-- admin      : tudo + excluir, exportar, gerenciar usuários e ver auditoria
do $$ begin
  create type papel as enum ('pendente', 'secretaria', 'admin');
exception when duplicate_object then null; end $$;

-- ---------- Perfis (1 por usuário do sistema) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text,
  email      text,
  papel      papel not null default 'pendente',
  criado_em  timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é convidado/criado
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Papel do usuário logado (usado nas regras de segurança)
create or replace function public.meu_papel()
returns papel language sql stable security definer set search_path = public as $$
  select papel from public.profiles where id = auth.uid()
$$;

-- ---------- Membros ----------
create table if not exists public.membros (
  id                  uuid primary key default gen_random_uuid(),
  nome                text not null check (length(trim(nome)) > 1),
  data_nascimento     date,
  sexo                text check (sexo in ('M', 'F')),
  estado_civil        text,
  cpf                 text,
  telefone            text,
  telefone_2          text,
  email               text,
  cep                 text,
  logradouro          text,
  numero              text,
  complemento         text,
  bairro              text,
  cidade              text,
  uf                  text,
  status              text not null default 'ativo'
                      check (status in ('ativo', 'inativo', 'visitante', 'transferido')),
  cargo               text,          -- membro, diácono, presbítero, obreiro...
  grupo               text,          -- célula / departamento / ministério
  data_membresia      date,
  data_batismo        date,
  observacoes         text,
  consentimento_lgpd  boolean not null default false,
  consentimento_em    timestamptz,
  criado_em           timestamptz not null default now(),
  criado_por          uuid default auth.uid() references auth.users(id),
  atualizado_em       timestamptz not null default now(),
  atualizado_por      uuid references auth.users(id)
);

create unique index if not exists membros_cpf_unico on public.membros (cpf) where cpf is not null and cpf <> '';
create index if not exists membros_nome_idx on public.membros (lower(nome));

create or replace function public.membros_atualizar()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  if new.consentimento_lgpd and (old.consentimento_lgpd is distinct from true) then
    new.consentimento_em := now();
  end if;
  return new;
end $$;

drop trigger if exists membros_atualizar on public.membros;
create trigger membros_atualizar before update on public.membros
  for each row execute function public.membros_atualizar();

create or replace function public.membros_inserir()
returns trigger language plpgsql as $$
begin
  if new.consentimento_lgpd then new.consentimento_em := now(); end if;
  return new;
end $$;

drop trigger if exists membros_inserir on public.membros;
create trigger membros_inserir before insert on public.membros
  for each row execute function public.membros_inserir();

-- ---------- Auditoria (quem fez o quê) ----------
create table if not exists public.auditoria (
  id           bigserial primary key,
  em           timestamptz not null default now(),
  usuario_id   uuid default auth.uid(),
  usuario_nome text,
  acao         text not null,      -- inserir | editar | excluir | exportar
  registro_id  uuid,
  descricao    text,
  dados_antes  jsonb,
  dados_depois jsonb
);

create or replace function public.auditar_membros()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.profiles where id = auth.uid();
  if tg_op = 'INSERT' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_depois)
    values (auth.uid(), v_nome, 'inserir', new.id, new.nome, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes, dados_depois)
    values (auth.uid(), v_nome, 'editar', new.id, new.nome, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes)
    values (auth.uid(), v_nome, 'excluir', old.id, old.nome, to_jsonb(old));
    return old;
  end if;
end $$;

drop trigger if exists auditar_membros on public.membros;
create trigger auditar_membros after insert or update or delete on public.membros
  for each row execute function public.auditar_membros();

-- Registro de exportação (planilha) — só admin
create or replace function public.registrar_exportacao(qtd int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.meu_papel() <> 'admin' then raise exception 'sem permissão'; end if;
  insert into auditoria (usuario_id, usuario_nome, acao, descricao)
  select auth.uid(), nome, 'exportar', qtd || ' membros exportados' from profiles where id = auth.uid();
end $$;

-- =============================================================
-- SEGURANÇA (Row Level Security)
-- Ninguém de fora acessa nada. Membros da igreja NÃO têm login.
-- =============================================================
alter table public.profiles  enable row level security;
alter table public.membros   enable row level security;
alter table public.auditoria enable row level security;

-- profiles
drop policy if exists "ver o proprio perfil ou admin" on public.profiles;
create policy "ver o proprio perfil ou admin" on public.profiles
  for select using (id = auth.uid() or public.meu_papel() = 'admin');

drop policy if exists "admin altera perfis" on public.profiles;
create policy "admin altera perfis" on public.profiles
  for update using (public.meu_papel() = 'admin') with check (public.meu_papel() = 'admin');

-- membros
drop policy if exists "equipe ve membros" on public.membros;
create policy "equipe ve membros" on public.membros
  for select using (public.meu_papel() in ('secretaria', 'admin'));

drop policy if exists "equipe cadastra membros" on public.membros;
create policy "equipe cadastra membros" on public.membros
  for insert with check (public.meu_papel() in ('secretaria', 'admin'));

drop policy if exists "equipe edita membros" on public.membros;
create policy "equipe edita membros" on public.membros
  for update using (public.meu_papel() in ('secretaria', 'admin'))
  with check (public.meu_papel() in ('secretaria', 'admin'));

drop policy if exists "admin exclui membros" on public.membros;
create policy "admin exclui membros" on public.membros
  for delete using (public.meu_papel() = 'admin');

-- auditoria: só leitura, só admin (escrita é feita pelos triggers)
drop policy if exists "admin ve auditoria" on public.auditoria;
create policy "admin ve auditoria" on public.auditoria
  for select using (public.meu_papel() = 'admin');

-- Impede que um usuário comum mude o próprio papel por fora do app
revoke update on public.profiles from anon;
revoke all on public.membros   from anon;
revoke all on public.auditoria from anon;
revoke all on public.profiles  from anon;

-- =============================================================
-- PRIMEIRO ADMIN — depois de convidar o pastor pelo painel
-- (Authentication > Users > Invite user), rode:
--   update public.profiles set papel = 'admin', nome = 'Pastor Fulano'
--   where email = 'email-do-pastor@exemplo.com';
-- =============================================================

-- =============================================================
-- AUTOCADASTRO DE MEMBROS (formulário público)
-- O membro preenche o próprio cadastro por um link. Ele só consegue
-- ENVIAR — nunca ler nada. Entra como "aguardando" até a secretaria aprovar.
-- =============================================================
alter table public.membros drop constraint if exists membros_status_check;
alter table public.membros add constraint membros_status_check
  check (status in ('aguardando', 'ativo', 'inativo', 'visitante', 'transferido'));
alter table public.membros add column if not exists origem text not null default 'secretaria';

-- Configuração do autocadastro (aberto/fechado). O código da igreja não é mais usado.
create table if not exists public.config (
  id               int primary key default 1 check (id = 1),
  codigo_cadastro  text,               -- null = não exige código
  cadastro_aberto  boolean not null default true
);
insert into public.config (id, codigo_cadastro) values (1, null) on conflict do nothing;
update public.config set codigo_cadastro = null where id = 1;
alter table public.config enable row level security;
drop policy if exists "equipe ve config" on public.config;
create policy "equipe ve config" on public.config for select using (public.meu_papel() in ('secretaria', 'admin'));
drop policy if exists "admin altera config" on public.config;
create policy "admin altera config" on public.config for update using (public.meu_papel() = 'admin');
revoke all on public.config from anon;

-- Função pública: único ponto de entrada para quem não tem login
create or replace function public.cadastro_publico(dados jsonb, codigo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  cfg public.config;
  v_cpf text := nullif(regexp_replace(coalesce(dados->>'cpf', ''), '\D', '', 'g'), '');
begin
  select * into cfg from public.config where id = 1;
  if not coalesce(cfg.cadastro_aberto, false) then return 'fechado'; end if;
  if length(trim(coalesce(dados->>'nome', ''))) < 3 then return 'nome_invalido'; end if;
  if coalesce((dados->>'consentimento_lgpd')::boolean, false) = false then return 'sem_consentimento'; end if;

  -- Se o CPF já existe, não revela isso para quem está de fora: responde "ok" e não duplica
  if v_cpf is not null and exists (
    select 1 from public.membros where regexp_replace(coalesce(cpf, ''), '\D', '', 'g') = v_cpf
  ) then
    return 'ok';
  end if;

  insert into public.membros (
    nome, data_nascimento, sexo, estado_civil, cpf, telefone, email,
    cep, logradouro, numero, complemento, bairro, cidade, uf,
    grupo, data_batismo, consentimento_lgpd, status, origem, cargo
  ) values (
    left(trim(dados->>'nome'), 150),
    nullif(dados->>'data_nascimento', '')::date,
    nullif(dados->>'sexo', ''),
    left(nullif(dados->>'estado_civil', ''), 40),
    left(nullif(dados->>'cpf', ''), 14),
    left(nullif(dados->>'telefone', ''), 20),
    left(nullif(dados->>'email', ''), 150),
    left(nullif(dados->>'cep', ''), 9),
    left(nullif(dados->>'logradouro', ''), 150),
    left(nullif(dados->>'numero', ''), 20),
    left(nullif(dados->>'complemento', ''), 80),
    left(nullif(dados->>'bairro', ''), 80),
    left(nullif(dados->>'cidade', ''), 80),
    left(nullif(dados->>'uf', ''), 2),
    left(nullif(dados->>'grupo', ''), 80),
    nullif(dados->>'data_batismo', '')::date,
    true, 'aguardando', 'autocadastro', 'Membro'
  );
  return 'ok';
end $$;

revoke all on function public.cadastro_publico(jsonb, text) from public;
grant execute on function public.cadastro_publico(jsonb, text) to anon, authenticated;

-- Auditoria: autocadastro aparece como "Autocadastro (link)"
create or replace function public.auditar_membros()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.profiles where id = auth.uid();
  if auth.uid() is null then v_nome := 'Autocadastro (link)'; end if;
  if tg_op = 'INSERT' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_depois)
    values (auth.uid(), v_nome, 'inserir', new.id, new.nome, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes, dados_depois)
    values (auth.uid(), v_nome,
      case when old.status = 'aguardando' and new.status <> 'aguardando' then 'aprovar' else 'editar' end,
      new.id, new.nome, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes)
    values (auth.uid(), v_nome, 'excluir', old.id, old.nome, to_jsonb(old));
    return old;
  end if;
end $$;


-- =============================================================
-- FOTO DO MEMBRO (guardada reduzida, direto na tabela)
-- =============================================================
alter table public.membros add column if not exists foto text;
alter table public.membros add column if not exists foto_mini text;
alter table public.membros drop constraint if exists membros_foto_check;
alter table public.membros add constraint membros_foto_check check (
  (foto is null or (foto like 'data:image/%' and length(foto) < 300000)) and
  (foto_mini is null or (foto_mini like 'data:image/%' and length(foto_mini) < 30000))
);

create or replace function public.cadastro_publico(dados jsonb, codigo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  cfg public.config;
  v_cpf text := nullif(regexp_replace(coalesce(dados->>'cpf', ''), '\D', '', 'g'), '');
  v_foto text := dados->>'foto';
  v_mini text := dados->>'foto_mini';
begin
  select * into cfg from public.config where id = 1;
  if not coalesce(cfg.cadastro_aberto, false) then return 'fechado'; end if;
  if length(trim(coalesce(dados->>'nome', ''))) < 3 then return 'nome_invalido'; end if;
  if coalesce((dados->>'consentimento_lgpd')::boolean, false) = false then return 'sem_consentimento'; end if;
  if v_foto is not null and (v_foto not like 'data:image/%' or length(v_foto) >= 300000) then v_foto := null; v_mini := null; end if;
  if v_mini is not null and (v_mini not like 'data:image/%' or length(v_mini) >= 30000) then v_mini := null; end if;

  if v_cpf is not null and exists (
    select 1 from public.membros where regexp_replace(coalesce(cpf, ''), '\D', '', 'g') = v_cpf
  ) then
    return 'ok';
  end if;

  insert into public.membros (
    nome, data_nascimento, sexo, estado_civil, cpf, telefone, email,
    cep, logradouro, numero, complemento, bairro, cidade, uf,
    grupo, data_batismo, consentimento_lgpd, status, origem, cargo, foto, foto_mini
  ) values (
    left(trim(dados->>'nome'), 150),
    nullif(dados->>'data_nascimento', '')::date,
    nullif(dados->>'sexo', ''),
    left(nullif(dados->>'estado_civil', ''), 40),
    left(nullif(dados->>'cpf', ''), 14),
    left(nullif(dados->>'telefone', ''), 20),
    left(nullif(dados->>'email', ''), 150),
    left(nullif(dados->>'cep', ''), 9),
    left(nullif(dados->>'logradouro', ''), 150),
    left(nullif(dados->>'numero', ''), 20),
    left(nullif(dados->>'complemento', ''), 80),
    left(nullif(dados->>'bairro', ''), 80),
    left(nullif(dados->>'cidade', ''), 80),
    left(nullif(dados->>'uf', ''), 2),
    left(nullif(dados->>'grupo', ''), 80),
    nullif(dados->>'data_batismo', '')::date,
    true, 'aguardando', 'autocadastro', 'Membro', v_foto, v_mini
  );
  return 'ok';
end $$;

-- o histórico não guarda a foto (só os dados), para não pesar
create or replace function public.auditar_membros()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.profiles where id = auth.uid();
  if auth.uid() is null then v_nome := 'Autocadastro (link)'; end if;
  if tg_op = 'INSERT' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_depois)
    values (auth.uid(), v_nome, 'inserir', new.id, new.nome, to_jsonb(new) - 'foto' - 'foto_mini');
    return new;
  elsif tg_op = 'UPDATE' then
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes, dados_depois)
    values (auth.uid(), v_nome,
      case when old.status = 'aguardando' and new.status <> 'aguardando' then 'aprovar' else 'editar' end,
      new.id, new.nome, to_jsonb(old) - 'foto' - 'foto_mini', to_jsonb(new) - 'foto' - 'foto_mini');
    return new;
  else
    insert into auditoria (usuario_id, usuario_nome, acao, registro_id, descricao, dados_antes)
    values (auth.uid(), v_nome, 'excluir', old.id, old.nome, to_jsonb(old) - 'foto' - 'foto_mini');
    return old;
  end if;
end $$;
