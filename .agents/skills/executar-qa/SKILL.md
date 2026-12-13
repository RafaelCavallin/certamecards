---
name: executar-qa
description: "QA — valide e estabilize uma funcionalidade implementada contra o PRD, a TechSpec e as tarefas: testes de unidade, de integração e E2E com a skill agent-browser, acessibilidade, responsividade, correção dos bugs encontrados e um relatório final com evidências. Use quando o usuário pedir para executar QA. Não use para implementar novas tarefas nem para revisar o código (executar-review)."
argument-hint: --prd nome-da-funcionalidade
---

O argumento `--prd` identifica o slug da funcionalidade. Sem argumento, localize a pasta em `./tasks/prd-*/`. Leia o `AGENTS.md` do projeto. Em `tasks/prd-[slug]/`, leia `prd.md`, `techspec.md` e `tasks.md`; gere e mantenha o `qa.md` com os defeitos, as correções, os testes de regressão e as evidências. Salve todas as evidências da ferramenta de navegador em `tasks/prd-[slug]/evidences/`.

O QA só estará **APROVADO** quando todos os critérios de aceitação do PRD tiverem sido verificados e estiverem atendidos. Se encontrar bugs, corrija-os na causa raiz, crie testes de regressão e repita a validação.

Para os fluxos de interface, use a skill **`agent-browser`** — é a ferramenta de navegador deste projeto. **Não há Playwright instalado nem pasta `e2e/`**: os casos `E2E-*` da TechSpec são executados à mão pelo navegador, com captura de tela como evidência. Não rode `npx playwright` nem crie `e2e/*.spec.ts` sem alinhar antes com o usuário.

Se o MCP **Chrome DevTools** estiver disponível na sessão (ferramentas `chrome-devtools`), use-o como **complemento** do `agent-browser`, nunca no lugar dele: auditoria Lighthouse no passo 5, análise de desempenho no passo 6 e depuração de rede, CSS e memória quando um bug pedir. Ele abre um Chrome com perfil próprio — o IndexedDB e a conta logada não são os do `agent-browser`, então prepare os dados nele antes de auditar uma tela com conteúdo. Se o MCP não estiver disponível, siga só com o `agent-browser` e registre no `qa.md` que a auditoria automática não rodou; isso não reprova o QA.

O app é offline-first: boa parte dos critérios se valida com `npm start` puro, sem variável de ambiente nenhuma. Só use o Supabase de desenvolvimento (`certamecards-dev`, hospedado, via `.env.local`) quando o critério envolver conta e sincronização. Sem as variáveis, a área de conta mostra que a sincronização não está disponível — isso é comportamento esperado, não bug.

## Fluxo

1. **Analisar** — leia o `AGENTS.md`, todas as rules em `.agents/rules/`, o PRD, a TechSpec e cada arquivo de tarefa; monte um checklist com um item de verificação por critério de aceitação (`CA-*`) e associe os casos de teste correspondentes (`TU-*`, `TI-*` e `E2E-*`).
   **Conclua quando:** houver um item de verificação e pelo menos um caso de teste associado a cada critério de aceitação do PRD.

2. **Preparar o ambiente** — suba **só** os serviços que os critérios exigem, seguindo “Como um agente sobe o app” no `AGENTS.md`: `npm start -- --port <4200–4299>`; para conta e sync, o mesmo app com o `.env.local` apontando para o `certamecards-dev` (não rode `npx supabase start`; se as variáveis do dev faltarem, pare e avise). Verifique a porta antes de subir, registre porta e processo e abra a aplicação com a skill `agent-browser`.
   Para conta e sync, crie um usuário de teste próprio pelo cadastro do app (`qa-<AAAAMMDD-HHMM>@example.com`) — o dev não pede confirmação por e-mail. Nunca use a conta pessoal do Rafael e registre no `qa.md` os usuários criados. O IndexedDB é isolado por origem, então cada porta tem seu próprio banco local.
   **Conclua quando:** os serviços necessários responderem, a página inicial estiver carregada e as URLs e portas usadas estiverem registradas.

3. **Testar cada fluxo (E2E)** — para cada critério de aceitação com fluxo de interface, execute o caso E2E correspondente com a skill `agent-browser` e verifique o resultado esperado no estado da aplicação. Quando houver comportamento inesperado, investigue o estado da interface, o console do navegador (`agent-browser console`), as requisições e respostas (`agent-browser network`) e a saída do `ng serve` antes de registrar ou corrigir o bug. Se precisar do corpo completo de uma chamada ao Supabase (`sync_push`, auth) ou dos estilos computados de um elemento, use o MCP Chrome DevTools (`get_network_request`, `get_css_styles`) quando disponível. Capture uma evidência visual (`agent-browser screenshot`), salve-a em `tasks/prd-[slug]/evidences/`, marque o resultado como PASSOU ou FALHOU e registre cada falha no `qa.md`.
   Este app guarda dados no IndexedDB: para os cenários de estado vazio, limpe o banco do navegador antes do fluxo em vez de assumir que a tela está zerada.

   **Conclua quando:** todo critério de aceitação com fluxo de interface estiver marcado como PASSOU ou FALHOU, com evidência.

4. **Executar casos de teste da TechSpec** — rode `npm run lint`, `npm run check:type-scale`, `npm run test:coverage` e `npm run build`, e associe os casos `TU-*`/`TI-*` aos critérios de aceitação. Registre a cobertura no `qa.md`: o piso de 80% mede só `src/app/domain/**`; `src/app/pages/`, `src/app/ui/` e `src/app/state/` estão fora do gate por decisão do projeto e são validados pelos passos 3, 5 e 6 — não registre isso como falha de cobertura.
   **Conclua quando:** os quatro comandos tiverem rodado e todos os casos `TU-*`/`TI-*` associados aos critérios tiverem sido executados ou estiverem explicitamente bloqueados.

5. **Verificar acessibilidade** — em cada tela, use `agent-browser` para testar a navegação por teclado e verificar rótulos e semântica:
   - [ ] Navegação por teclado (Tab, Enter, Esc)
   - [ ] Elementos interativos com rótulos descritivos
   - [ ] Imagens com texto alternativo (`alt`) apropriado
   - [ ] Contraste de cores adequado
   - [ ] Formulários com rótulos associados aos campos
   - [ ] Mensagens de erro claras e acessíveis
   - [ ] Fontes com tamanho apropriado

   Com o MCP Chrome DevTools disponível, rode também `lighthouse_audit` em cada tela, nas duas larguras do passo 6, e nos dois temas quando o PRD mexer em cores. Salve o relatório em `tasks/prd-[slug]/evidences/`, registre no `qa.md` a nota de acessibilidade e cada auditoria que falhou com os elementos apontados, e trate as falhas como bugs do passo 7. O Lighthouse não substitui o checklist acima: navegação por teclado e clareza das mensagens continuam sendo verificadas à mão.

   **Conclua quando:** cada item tiver sido verificado em cada tela.

6. **Verificar visual e responsividade** — capture as telas principais, salve-as em `tasks/prd-[slug]/evidences/`, cubra os estados (vazio, com dados e erro) e documente as inconsistências. O CertameCards é um PWA instalável e mobile-first: valide sempre em uma largura de celular (≈390px) **e** em desktop (≈1280px), e confira a escala tipográfica do `AGENTS.md` (nada abaixo de 13 px). Para questões de design visual além do funcional, use a skill `impeccable`. Quando o PRD tiver critério de desempenho, ou a entrega mexer na Home, na revisão ou na lista de cartões, grave um trace com o MCP Chrome DevTools (`performance_start_trace`/`performance_stop_trace`, analisado com `performance_analyze_insight`) e registre LCP, INP e CLS no `qa.md`.
   **Conclua quando:** os principais estados estiverem capturados nas duas larguras e as inconsistências, documentadas.

7. **Corrigir os bugs encontrados** — para cada bug registrado no `qa.md`:
   - localize e corrija a causa raiz, sem mascarar o sintoma;
   - crie um teste de regressão que falhe sem a correção;
   - registre no `qa.md` o status, a correção aplicada e o teste criado;
   - se a correção exigir alteração do PRD, da TechSpec ou do escopo, pare e solicite uma decisão ao usuário.

   **Conclua quando:** cada bug registrado no `qa.md` tiver uma correção e um teste de regressão, ou estiver explicitamente bloqueado por uma decisão do usuário.

8. **Revalidar** — repita os fluxos que falharam, execute os testes de regressão e verifique novamente os critérios de aceitação afetados. Se alguma validação falhar, volte ao passo 7.
   **Conclua quando:** todos os critérios de aceitação estiverem marcados como PASSOU, sem bugs não resolvidos.

9. **Reportar** — gere o `qa.md` seguindo `./references/TEMPLATE.md` desta skill, incluindo os bugs corrigidos, os testes de regressão e as evidências finais.
   **Conclua quando:** o `qa.md` estiver gerado conforme o template e atualizado com os resultados finais.

10. **Encerrar o ambiente** — desligue todos os serviços iniciados por esta execução, feche o navegador (`agent-browser close`) e as abas que abriu no MCP Chrome DevTools (`close_page`), encerre os processos de forma graciosa e confirme que as portas foram liberadas. O `certamecards-dev` é hospedado e compartilhado: não há nada dele para desligar. Não encerre processos do usuário ou de outra sessão. Faça essa limpeza também se o QA for interrompido, bloqueado ou reprovado.
