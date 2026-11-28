# Mesa do Mestre 6.1 — Plano de isolamento multiusuário

Atualizado em 24/11/2026. Fonte: inspeção do repositório no MooniServer, branch `main`, commit `a8652a6bc711e9ea0bc9260d33e8dbfd1807d025`. Estado do servidor e do banco de produção não foi alterado nesta análise.

## Diagnóstico

- `auth_users` e `campaign_members` existem, mas `campaign_members` ainda não autoriza acesso às rotas.
- `/api/rulebook` GET, PUT e POST chamam `legacyOwnerOnly()`; qualquer usuário sem `isLegacyOwner` recebe 403. O app redireciona essas contas para onboarding.
- O frontend cliente envia `tableId` pela query ou pelo corpo. Esse valor não é prova de autorização.
- `rpg_tables` hoje não tem dono. Sistemas são compartilhados em todas as mesas que os usam; regras e templates seguem `systemId`. Dados de campanha usam `tableId`.
- As rotas avançadas concentram múltiplas ações, restauração, importação, busca e exportação. Trocar o gate por uma consulta de membership sem rever cada ação abre risco de leitura, escrita ou restauração fora da campanha.
- A página de jogador é uma projeção de dados, não uma fronteira de acesso. A autenticação e o filtro devem ser impostos no servidor em todos os caminhos.
- O GET agregado pode incluir regras compartilhadas por sistema. Para independência real entre mestres, é necessário decidir se sistemas/templates são catálogo público, cópia por mestre ou recurso compartilhado com proprietário.

## Decisão de arquitetura proposta

Usar `rpg_tables` como campanhas, acrescentando ownership explícito e mantendo `campaign_members` como associação por usuário e campanha. Papéis mínimos: `owner`, `gm`, `player`, `spectator`. Convites são tokens aleatórios de uso único, armazenados apenas como hash, com expiração, escopo de campanha e papel permitido. Não dar autoridade a partir de preferência de cadastro nem do `tableId` enviado pelo cliente.

Aplicar políticas servidoras por ação:
- proprietário da campanha/mestre: ler e editar campanha;
- jogador: apenas projeção pública e endpoints de ações explicitamente permitidas;
- espectador: somente leitura pública;
- proprietário legado: mantém acesso às mesas existentes durante migração, sem tornar dados legados visíveis a novos usuários.

Regras/templates precisam de decisão de escopo antes de habilitar compartilhamento: por sistema global, por cópia privada ou por campanha. A opção segura para o primeiro release multiusuário é copiar o sistema selecionado para o espaço do mestre/campanha ou manter o catálogo base somente leitura; nunca permitir que uma escrita de um mestre altere regras visíveis para outro sem consentimento explícito.

## Plano incremental

1. Homologar Kanban em preview isolado: leitura/edição, arrastar/soltar, teclado, persistência após reload e ausência de requests duplicados. Não usar produção como bancada.
2. Inventariar todas as ações GET/PUT/POST e as tabelas SQLite acessadas, classificando por escopo (usuário, campanha, sistema, global), incluindo busca, exportação, versões, backup, undo, duplicação e bibliotecas.
3. Especificar matriz de permissões e decisão de escopo para sistema/regras/templates; aprovar migração sem tocar no volume real.
4. Criar migração aditiva e repetível de owner de campanha, índices e convites; validar constraints, transações, tokens, expiração e revogação.
5. Extrair autorização server-side centralizada e tornar cada action explicitamente allowlisted por papel e campanha. Falhar fechado para ações desconhecidas.
6. Criar APIs separadas para painel de campanhas, convites e projeção de jogador; limitar respostas por campanha e remover acesso genérico antes da migração de dados.
7. Migrar a campanha legada para o proprietário já provisionado somente em cópia de banco. Comparar contagens e hashes/snapshots dos dados relevantes; planejar rollback.
8. Implementar UI do painel do mestre e fluxo do convite após contratos/API estabilizados.
9. Testar dois mestres, duas campanhas cada, convites expirados/reutilizados/revogados, IDs forjados, acesso cruzado por endpoint, jogador vs mestre, busca/export/restore, e regressão do proprietário legado.
10. Revisão independente de segurança, backup e restauração em preview; manter Cloudflare Access. Publicação exige homologação e autorização própria.

## Critérios de aceite

- Usuário A não consegue listar, ler, pesquisar, exportar, alterar, duplicar, restaurar ou excluir campanha de B, mesmo manipulando IDs e chamando endpoints diretamente.
- Jogador não recebe conteúdo privado em dados, busca, erros, exportações, versões ou snapshots.
- Cada mutação valida papel e campanha no servidor dentro da operação; nenhum privilégio vem do cliente.
- Migração preserva dados do legado e é repetível; rollback comprovado em cópia isolada.
- Testes automatizados usam SQLite novo temporário; nenhum smoke test aponta ao domínio público ou ao volume de produção.
- Kanban visual e persistência aprovados em navegador de preview.
- Cloudflare Access continua ativo até fechar revisão de autorização, recuperação e verificação de conta.

## Riscos e custos

A 6.1 não é uma simples tela de campanhas: a autorização tem que cobrir todas as ações da API legada e a propriedade dos recursos vinculados. A rota de 403 atual é uma proteção útil; removê-la antes de inventariar escopos cria exposição grave. Um único `tableId` não basta para provar ownership. Catálogo compartilhado também pode vazar escrita entre mestres. A etapa exige migração conservadora e testes de isolamento que hoje não aparecem como suite dedicada no `package.json`.

## Próximas tarefas

Ver `docs/TASKS.md` para o backlog executável e atualizado.
