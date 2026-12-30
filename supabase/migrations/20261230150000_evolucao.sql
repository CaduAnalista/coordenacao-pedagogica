-- Evolução: turmas, alunos, notas de leitura e escrita (1 a 5) e anotações sobre o aluno.
-- São dados de crianças: cada pessoa só acessa as próprias linhas.
-- As chaves com "dono" impedem ligar uma nota ao aluno, ou um aluno à turma, de outra pessoa.

create table public.turmas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  criada_em timestamptz not null default now(),
  unique (id, dono)
);
create index turmas_dono on public.turmas (dono);

create table public.alunos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  turma_id uuid not null,
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  criado_em timestamptz not null default now(),
  unique (id, dono),
  -- turma com alunos não pode ser apagada; "no action" deixa apagar a conta inteira
  foreign key (turma_id, dono) references public.turmas (id, dono)
);
create index alunos_dono on public.alunos (dono);
create index alunos_turma on public.alunos (turma_id, dono);

create table public.notas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  aluno_id uuid not null,
  mes date not null check (extract(day from mes) = 1),
  leitura smallint check (leitura between 1 and 5),
  escrita smallint check (escrita between 1 and 5),
  unique (aluno_id, mes),
  foreign key (aluno_id, dono) references public.alunos (id, dono) on delete cascade
);
create index notas_dono on public.notas (dono);
create index notas_aluno on public.notas (aluno_id, dono);

create table public.observacoes (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  aluno_id uuid not null,
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  dia date not null,
  criada_em timestamptz not null default now(),
  foreign key (aluno_id, dono) references public.alunos (id, dono) on delete cascade
);
create index observacoes_dono on public.observacoes (dono);
create index observacoes_aluno on public.observacoes (aluno_id, dono);

alter table public.turmas enable row level security;
alter table public.alunos enable row level security;
alter table public.notas enable row level security;
alter table public.observacoes enable row level security;

-- Sem login, nada. Com login, só o que a tela usa; "dono" nunca é escolhido por ela.
-- O "id" vem da tela para que tentar de novo o mesmo cadastro não crie repetidos.
revoke all on public.turmas, public.alunos, public.notas, public.observacoes from anon, authenticated;
grant select, delete on public.turmas, public.alunos, public.observacoes to authenticated;
grant insert (id, nome), update (nome) on public.turmas to authenticated;
grant insert (id, nome, turma_id), update (nome, turma_id) on public.alunos to authenticated;
grant select, insert (aluno_id, mes, leitura, escrita), update (aluno_id, mes, leitura, escrita) on public.notas to authenticated;
grant insert (id, aluno_id, texto, dia) on public.observacoes to authenticated;

create policy "ver as proprias turmas" on public.turmas for select to authenticated using (dono = (select auth.uid()));
create policy "criar as proprias turmas" on public.turmas for insert to authenticated with check (dono = (select auth.uid()));
create policy "mudar as proprias turmas" on public.turmas for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar as proprias turmas" on public.turmas for delete to authenticated using (dono = (select auth.uid()));

create policy "ver os proprios alunos" on public.alunos for select to authenticated using (dono = (select auth.uid()));
create policy "criar os proprios alunos" on public.alunos for insert to authenticated with check (dono = (select auth.uid()));
create policy "mudar os proprios alunos" on public.alunos for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "apagar os proprios alunos" on public.alunos for delete to authenticated using (dono = (select auth.uid()));

create policy "ver as proprias notas" on public.notas for select to authenticated using (dono = (select auth.uid()));
create policy "criar as proprias notas" on public.notas for insert to authenticated with check (dono = (select auth.uid()));
create policy "mudar as proprias notas" on public.notas for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));

create policy "ver as proprias observacoes" on public.observacoes for select to authenticated using (dono = (select auth.uid()));
create policy "criar as proprias observacoes" on public.observacoes for insert to authenticated with check (dono = (select auth.uid()));
create policy "apagar as proprias observacoes" on public.observacoes for delete to authenticated using (dono = (select auth.uid()));
