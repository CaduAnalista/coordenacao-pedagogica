-- As notas passam a ser por semana, para o visual semanal pedido pelo dono.
-- "semana" guarda a segunda-feira. Cada semana pertence ao mês da sua quarta-feira.
-- Nenhuma nota é apagada: as que valiam para o mês ficam na 1ª semana dele.
-- Se qualquer nota mudar de aluno, mês ou valor, tudo é desfeito.
do $m$
declare antes text; depois text;
begin
  lock table public.notas in access exclusive mode;
  select count(*) || md5(coalesce(string_agg(concat_ws('|', id, dono, aluno_id, to_char(mes,'YYYY-MM'), leitura, escrita), ',' order by id), '')) into antes from public.notas;
  alter table public.notas drop constraint notas_mes_check;
  alter table public.notas rename column mes to semana;
  update public.notas set semana = semana + ((3 - extract(isodow from semana)::int + 7) % 7) - 2;
  alter table public.notas add constraint notas_semana_segunda check (extract(isodow from semana) = 1);
  alter table public.notas rename constraint notas_aluno_id_mes_key to notas_aluno_id_semana_key;
  select count(*) || md5(coalesce(string_agg(concat_ws('|', id, dono, aluno_id, to_char(semana + 2,'YYYY-MM'), leitura, escrita), ',' order by id), '')) into depois from public.notas;
  if antes is distinct from depois then raise exception 'As notas mudaram: nada foi aplicado'; end if;
end $m$;
