-- Linha do tempo: marcos que a pessoa traça, com aviso. Só acrescenta uma tabela; não mexe nas que existem.

create table public.marcos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  detalhe text check (char_length(detalhe) <= 500),
  dia date not null,
  cor smallint not null default 0 check (cor between 0 and 4),
  avisar_dias smallint check (avisar_dias between 0 and 90), -- quantos dias antes; vazio = sem aviso
  adiado_ate date, -- "lembrar amanhã"
  concluido boolean not null default false,
  criado_em timestamptz not null default now()
);
create index marcos_dono_dia on public.marcos (dono, dia);

alter table public.marcos enable row level security;
revoke all on public.marcos from anon, authenticated;
grant select, delete on public.marcos to authenticated;
grant insert (titulo, detalhe, dia, cor, avisar_dias, concluido), update (titulo, detalhe, dia, cor, avisar_dias, adiado_ate, concluido)
  on public.marcos to authenticated;

create policy "ver os proprios marcos" on public.marcos
  for select to authenticated using (dono = (select auth.uid()));
create policy "criar os proprios marcos" on public.marcos
  for insert to authenticated with check (dono = (select auth.uid()));
create policy "mudar os proprios marcos" on public.marcos
  for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar os proprios marcos" on public.marcos
  for delete to authenticated using (dono = (select auth.uid()));
