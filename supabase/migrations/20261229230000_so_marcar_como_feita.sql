-- A tela só marca a anotação como feita; o banco não precisa permitir mais que isso.
revoke update on public.anotacoes from authenticated;
grant update (feita) on public.anotacoes to authenticated;
