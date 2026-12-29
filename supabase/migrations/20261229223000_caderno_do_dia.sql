-- Caderno do dia: anotações e ideias. Cada pessoa só acessa as próprias linhas.

create table public.anotacoes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 200),
  dia date not null,
  hora time,
  feita boolean not null default false,
  criada_em timestamptz not null default now()
);
create index anotacoes_dono_dia on public.anotacoes (dono, dia);

create table public.ideias (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 300),
  criada_em timestamptz not null default now()
);
create index ideias_dono on public.ideias (dono);

alter table public.anotacoes enable row level security;
alter table public.ideias enable row level security;

-- Sem login, nada. Com login, só o necessário; "dono" nunca é escolhido pela tela.
revoke all on public.anotacoes, public.ideias from anon, authenticated;
grant select, delete on public.anotacoes to authenticated;
grant insert (texto, dia, hora, feita), update (texto, dia, hora, feita) on public.anotacoes to authenticated;
grant select on public.ideias to authenticated;
grant insert (texto) on public.ideias to authenticated;

create policy "ver as proprias anotacoes" on public.anotacoes
  for select to authenticated using (dono = (select auth.uid()));
create policy "criar as proprias anotacoes" on public.anotacoes
  for insert to authenticated with check (dono = (select auth.uid()));
create policy "mudar as proprias anotacoes" on public.anotacoes
  for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar as proprias anotacoes" on public.anotacoes
  for delete to authenticated using (dono = (select auth.uid()));

create policy "ver as proprias ideias" on public.ideias
  for select to authenticated using (dono = (select auth.uid()));
create policy "criar as proprias ideias" on public.ideias
  for insert to authenticated with check (dono = (select auth.uid()));
