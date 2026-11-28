

## 2026-11-24 — Próxima etapa multiusuário 6.1

- [ ] P0 — Fazer homologação visual do Kanban em ambiente de preview isolado: modo leitura, modo edição, arrastar/soltar, teclado, salvar e persistir após recarregar.
- [ ] P0 — Mapear cada operação de `app/api/rulebook/route.ts` às tabelas e escopo: usuário, campanha (`tableId`), sistema (`systemId`) ou global.
- [ ] P0 — Decidir escopo e propriedade de sistemas, regras, configurações e templates antes de compartilhar campanhas.
- [ ] P0 — Escrever matriz de autorização por papel (owner/gm/player/spectator) e endpoint, incluindo busca, exportação, versões, backup, undo, importação e restore.
- [ ] P1 — Projetar migração aditiva/repetível de owner de campanha e convites de uso único com hash e expiração; simular com banco temporário.
- [ ] P1 — Criar testes de isolamento entre dois mestres/campanhas, IDs forjados, acesso direto às rotas e projeção de jogador.
- [ ] P1 — Implementar autorização server-side centralizada e rotas de campanha/convite somente depois dos contratos e testes definidos.
- [ ] P2 — Implementar painel de campanhas e interfaces mestre/jogador após APIs estarem estabilizadas.
- [ ] P2 — Revisar recuperação de acesso, verificação de e-mail, backup/rollback e manter Cloudflare Access ativo até homologação.

**Bloqueio atual:** nenhuma alteração de código foi iniciada para 6.1. A API principal ainda depende do gate legado do proprietário, e os domínios de sistema/campanha não foram totalmente separados. Não abrir acesso nem publicar mudança de autorização com base somente na tabela `campaign_members`.
