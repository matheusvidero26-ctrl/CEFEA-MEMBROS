# CEFEA · Sistema de Membros

Igreja CEFEA, Comunidade Evangélica Fé, Esperança e Amor · Pr. José Carlos e Pra. Lena Aguiar · Av. Imirim, 2461, Imirim, São Paulo/SP · @igrejacefea

Sistema interno e fechado para a igreja cadastrar e organizar os membros.

- Só a equipe entra no sistema (convite + liberação do administrador).
- Autocadastro dos membros pelo link `/cadastro`, com foto. O formulário só envia, nunca mostra dados de outros membros.
- A ficha chega como "Aguardando aprovação" e a secretaria aprova.
- Segurança no banco (Row Level Security do Supabase) e histórico de tudo que é alterado.

## Variáveis de ambiente
`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou as `NEXT_PUBLIC_SUPABASE_*` criadas pela integração Supabase + Vercel). Sem elas o app abre em modo demonstração.

## Banco
Rode `supabase/schema.sql` no SQL Editor do Supabase.

## Primeiro administrador
Convide o e-mail em Authentication > Users > Invite user e rode:
```sql
update public.profiles set papel = 'admin' where email = 'EMAIL';
```
