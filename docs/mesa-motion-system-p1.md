# Mesa Motion System — P1 (26/11/2026)

Branch: feat/ui-motion-foundation; base: a8652a6.

## Implementação
- `components/motion/presets.ts`: presets centralizados de mola e duração.
- `motion-provider.tsx`: MotionConfig na raiz; `use-reduced-motion.ts` acompanha alterações da preferência do dispositivo com useSyncExternalStore.
- `animated-tabs.tsx`: controle segmentado com LayoutGroup, layoutId, botões nativos e aria-pressed; usado em Fichas (Players/NPCs) e Sessões (Sessões/Notas). Não altera seleção, autosave ou regras de negócio.
- `animated-number.tsx`: contador visual para PV, sem alterar valores reais; leitores de tela recebem o valor exato.
- `animated-progress.tsx`: barra de PV e rastro decorativo com transições CSS, sem duplicar a fonte de estado do combate.
- `skeleton.tsx`: shimmer CSS em carregamentos existentes, desativado com movimento reduzido.

Referências visuais: https://motion.dev/examples ; implementação independente baseada em APIs públicas de Motion e CSS. Nenhuma dependência nova, nenhuma licença Motion+, nenhuma alteração em banco, API ou permissões.

## Validação
- TypeScript: aprovado.
- ESLint de components/motion, skeleton.tsx e app/layout.tsx: aprovado.
- ESLint das telas integradas: uma falha preexistente (setState em useEffect em SheetsView) e cinco avisos; verificados contra a base, não introduzidos pelos componentes novos.
- Build Next.js: aprovado após a correção da preferência de movimento em tempo real.
- Smoke de autenticação e autorização: aprovado em SQLite novo, isolado.
- Chromium/Playwright em container temporário: seleção Players/NPCs e Sessões/Notas com mouse e teclado; teste de combate 100 -> 95 -> 100 PV, valor acessível, rastro/transform, contador, movimento reduzido, shimmer e ausência de exceções de JavaScript no cenário. A duração global de movimento reduzido de 0,01ms dos tokens existentes foi considerada no teste.
- O Chromium nativo não abriu por ausência de libatk; o teste foi executado com a imagem Playwright já existente, sem instalar bibliotecas no host.
- Não foram realizados testes manuais de toque/mobile ou medição de performance com muitos participantes. Não houve implantação em produção.

## Próximos passos
1. P2: expandable cards, command palette e notificações empilhadas, em alterações separadas.
2. Preferências de intensidade por usuário (off/light/balanced/immersive) em etapa própria; hoje apenas a preferência do dispositivo é aplicada.
3. Homologar visualmente em telas pequenas e avaliar desempenho em combates grandes antes de publicar.
