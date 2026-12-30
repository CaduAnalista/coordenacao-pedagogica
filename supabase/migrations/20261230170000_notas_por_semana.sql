-- As notas passam a ser por semana, para o visual semanal pedido pelo dono.
-- "semana" guarda a segunda-feira. Cada semana pertence ao mês da sua quarta-feira.
-- Nenhuma nota é apagada: as que valiam para o mês ficam na 1ª semana dele.
alter table public.notas drop constraint notas_mes_check;
alter table public.notas rename column mes to semana;
update public.notas set semana = semana + ((3 - extract(isodow from semana)::int + 7) % 7) - 2;
alter table public.notas add constraint notas_semana_segunda check (extract(isodow from semana) = 1);
alter table public.notas rename constraint notas_aluno_id_mes_key to notas_aluno_id_semana_key;
