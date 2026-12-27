-- Inscrições de bandas na Hate Live Sessions.
--
-- Acesso: SOMENTE o servidor (função /api/inscricao, com a chave secreta do Supabase)
-- grava e lê esta tabela. Os papéis públicos (anon e authenticated) não têm nenhum acesso:
-- RLS ligado, sem políticas, e privilégios revogados. Assim, a chave pública do projeto
-- (que fica visível no navegador, se algum dia for usada) não alcança estes dados.

create table public.inscricoes (
  id uuid primary key default gen_random_uuid(),
  criada_em timestamptz not null default now(),

  nome_banda text not null check (char_length(nome_banda) between 1 and 120),
  email text not null check (char_length(email) between 5 and 254 and email = lower(email)),
  cidade text not null check (char_length(cidade) between 1 and 120),
  qtd_integrantes smallint not null check (qtd_integrantes between 1 and 30),
  integrantes text not null check (char_length(integrantes) between 1 and 1000),
  estilo text not null check (char_length(estilo) between 1 and 120),
  release_banda text not null check (char_length(release_banda) between 1 and 3000),

  -- Prova do aceite (LGPD): quando a pessoa concordou e qual versão do aviso estava no ar.
  consentimento_em timestamptz not null,
  versao_aviso text not null check (char_length(versao_aviso) between 1 and 40),

  status text not null default 'nova'
    check (status in ('nova', 'em_analise', 'aprovada', 'recusada'))
);

comment on table public.inscricoes is
  'Inscrições na Hate Live Sessions. Contém dados pessoais (LGPD): acesso só pelo servidor.';

-- Uma inscrição por e-mail (evita duplicadas e reenvio acidental).
create unique index inscricoes_email_unico on public.inscricoes (email);

alter table public.inscricoes enable row level security;
revoke all on table public.inscricoes from anon, authenticated;

-- O servidor usa a chave secreta (papel service_role). Garantimos o acesso de forma explícita,
-- porque projetos novos podem não expor tabelas criadas por SQL automaticamente.
grant select, insert, update, delete on table public.inscricoes to service_role;
