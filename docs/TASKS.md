# Mesa do Mestre 6.1

- [x] Consultar Escape the Slop. O catálogo lista Kibo UI e shadcn, que o projeto já usa.
- [x] Preparar preview v6.0.1 isolado em loopback com SQLite temporário.
- [ ] Homologar arraste e teclado nos modos Leitura e Edição e confirmar persistência após recarregar.
- [x] Classificar as operações legadas por escopo e definir o contrato inicial de autorização.
- [x] Criar base aditiva para cadastro e listagem de campanhas pertencentes à conta autenticada.
- [ ] Migrar dados antigos em cópia isolada e verificar integridade e reversão.
- [ ] Implementar convites, revogação, projeção do jogador e painel.
- [ ] Ampliar a cobertura de isolamento às operações de conteúdo e publicar após autorização.

## Contrato inicial

| Recurso | Escopo | Permissão |
| --- | --- | --- |
| Preferências e leitura de novidades | Conta | Própria conta |
| Cadastro e listagem de campanhas novas | Conta | Criador autenticado, identidade obtida da sessão |
| Fichas, NPCs, notas, sessões, mundo, combate, calendário, log, handouts e relações | Campanha | Owner e GM para edição. Jogador e espectador recebem apenas campos explícitos após vínculo confirmado |
| Regras, templates e configuração | Sistema | Catálogo base somente leitura. Conteúdo editável em cópia por campanha |
| Biblioteca e pacotes | Global legado | Proprietário legado até definição de propriedade |
| Busca, recentes, versões, snapshots, undo, importação, exportação e recuperação | Escopo dos dados afetados | Owner e GM do escopo, com projeção explícita para busca de jogadores |
| Criação, duplicação, exclusão de mesas e alteração de sistema | Campanha e sistema | Autorizar cada origem e destino. Excluir e transferir propriedade exigem owner |
| Convites e revogação | Campanha | Owner administra. Convite de jogador com hash, expiração e uso único |

A tabela nova separa os metadados da 6.1 do workspace legado. O vínculo com fichas e a migração de rpg_tables são etapas futuras. A API legada continua restrita ao proprietário legado.

Validação da fundação 6.1 em 24/11: TypeScript passou. HTTP local confirmou criação e listagem com dois mestres, contas isoladas e bloqueio da API legada. SQLite descartável confirmou integridade e chave estrangeira para o proprietário. Os testes cobrem metadados, e a migração e as permissões de conteúdo seguem pendentes.

Kanban no Chromium: o clique em Quadro de sessões no modo Leitura falhou. A causa encontrada foi a regra CSS que desabilita eventos de ponteiro em botões secundários. A cópia de desenvolvimento recebeu uma exceção para esse controle de navegação. Revalidar no navegador junto de arraste, teclado e persistência antes de publicar. O smoke de autenticação da imagem publicada passou em container isolado.

## 6.1 e 6.2 — incremento em 24/11/2026

- [x] Painel de campanhas novas, mestre proprietário e jogador convidado.
- [x] Convite de uso único com expiração, substituição e revogação. Remoção de jogadores pelo mestre.
- [x] Medidores de recursos compartilhados e sincronização por eventos, com verificação de vínculo ativa.
- [ ] Associar fichas e outros módulos ao modelo novo e ensaiar migração/rollback do legado em cópia isolada.
- [ ] Homologar o painel em navegador e medir conexões simultâneas e comportamento atrás do proxy.
- [ ] Concluir homologação do Kanban e revisar antes de publicar.

Código em /home/mooniserver/dev/mesa61.moOpdr. Recursos do painel têm armazenamento próprio e não refletem automaticamente fichas ou combate legados. A 6.2 consulta SQLite por conexão uma vez por segundo e renova a conexão em 30 segundos. Limites de capacidade ainda precisam ser medidos.

## Início das versões 6.3–6.5 · 24/11/2026

Na cópia isolada mesa61.moOpdr, o mestre pode exportar um recurso compartilhado como JSON. A extensão Owlbear SDK 3.1.0 aplica o recurso ao token de personagem selecionado e mostra um medidor no painel. A atualização entre os dois aplicativos é manual. O teste de importação cobre atualização, limites e conflito entre campanhas. O arquivo exportado é uma cópia compartilhável; revogar acesso na campanha não apaga cópias exportadas.

- [ ] Homologar instalação pelo manifesto /owlbear/manifest.json em sala descartável, testar mestre e jogador e a troca de cena.
- [ ] Definir autorização e revogação do vínculo online antes da sincronização automática.
- [ ] Validar rastreadores no próprio tabuleiro com vários tokens.

## 24/11/2026 — Homologação Owlbear em sala de teste

- [x] Ativar extensão, selecionar token e importar recurso fictício por colagem de JSON. Medidor de PV iniciou em 6/10.
- [x] Alterar para 3/10 como mestre e confirmar o mesmo valor em uma sessão independente de jogador. O painel do jogador exibiu apenas leitura.
- [x] Corrigir carregamento dos arquivos da extensão na prévia e testar a alternativa de colagem. Teste unitário passou.
- [ ] Reabrir a cena e conferir persistência, desvincular o recurso e conferir o resultado nas duas sessões.
- [ ] Validar importação pelo seletor de arquivos com exportação real de campanha fictícia.
- [ ] Conferir autorização de escrita e isolamento de campanhas em testes internos antes de liberar a versão. A interface foi verificada com dois perfis. A importação testada é manual.
