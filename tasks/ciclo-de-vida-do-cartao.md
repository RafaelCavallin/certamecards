# Ciclo de vida do cartão e parâmetros do FSRS

Notas de uma conversa de 2026-11-22 sobre o caminho de um cartão, da criação à consolidação, e sobre os parâmetros do FSRS reservados no baralho. Documento de referência: não entra na esteira de PRD/TechSpec/tasks.

## Estados

O cartão passa por quatro estados do FSRS (biblioteca `ts-fsrs` 5.x, FSRS-6): **Novo → Aprendizado → Revisão**, com um desvio para **Reaprendizado** quando você erra.

"Consolidado" ("firme", no app) não é um estado do FSRS. É uma régua do próprio app: o cartão está em Revisão e tem **estabilidade ≥ 21 dias**.

```
Novo ──(fila: cota diária + vaga de young)──▶ Aprendizado (1 min / 10 min)
                                                │ acertou no último passo
                                                ▼
                    ┌──────────────── Revisão (estabilidade < 21 d = em consolidação)
           errou    │                   │ acertos sucessivos
                    ▼                   ▼
             Reaprendizado (10 min)   Revisão (estabilidade ≥ 21 d = firme, libera vaga)
                    │ acertou            │ errou
                    └──▶ Revisão ◀───────┘ (vai para Reaprendizado)
```

## 1. Criação: estado Novo

`saveNewCard` (`src/app/domain/card-save.ts`) chama `newCardRecord` (`src/app/domain/cards.ts`):

- Os campos FSRS vêm vazios de `createEmptyCard`: `state = New`, `reps = 0`, `lapses = 0`, estabilidade e dificuldade zeradas, `due` igual ao momento da criação.
- O texto passa por `normalizeCardContent`, que descarta lacunas fora da Frente.
- O cartão já nasce com `dirty: 1`, então entra no próximo `sync_push` se houver conta.
- Nenhum log é gravado. O cartão só existe na fila como candidato.

## 2. Entrada na fila: o cartão não aparece no mesmo dia por padrão

`loadQueueContext` (`src/app/domain/queue.ts`) calcula quantos novos cabem hoje. Vale o menor de dois limites:

- **novos por dia** (padrão 20) menos os novos já respondidos hoje (`countIntroducedToday`, contado pelos logs com `stateBefore === New`);
- **teto de não firmados** (`youngLimit`, padrão 50) menos os cartões "young" que já existem (`isYoung` em `src/app/domain/queue-mix.ts`).

Entre os novos, os mais antigos entram primeiro (`createdAt`), e `interleave` os espalha no meio dos vencidos. O efeito é que **um cartão novo só entra na fila conforme os anteriores se consolidam**. Se você tiver 50 cartões em consolidação, nenhum novo entra.

## 3. Primeira resposta: estado Aprendizado

Toda resposta passa por `answer` (`src/app/domain/scheduler.ts`). A interface é binária: **Errei** vira `Again`, **Acertei** vira `Good`. O FSRS calcula o próximo estado, e o cartão e o `ReviewLog` são gravados na mesma transação.

Os passos de aprendizado são os padrões do `ts-fsrs`, **1 min e 10 min**:

- Acertou um cartão Novo: vai para Aprendizado e volta em cerca de 10 min.
- Errou: vai para Aprendizado e volta em cerca de 1 min.
- Acertou no último passo: **gradua** para Revisão, com o primeiro intervalo em dias calculado pela estabilidade.

## 4. Revisão: os intervalos crescem

Cada acerto em Revisão aumenta a estabilidade (os dias em que a chance de lembrar fica acima da retenção alvo, 0,90 por padrão em `deck.requestRetention`). O intervalo seguinte é derivado dela, com *fuzz* para não acumular vencimentos no mesmo dia.

Na fila (`assembleQueue`), um cartão em Revisão aparece desde o início do dia de estudo em que vence (o dia vira às 4h, em `src/app/domain/study-day.ts`), com os mais atrasados primeiro. Cartões em Aprendizado e Reaprendizado esperam a hora exata do vencimento. O `scheduler` entrega os horários ao FSRS no relógio do dia de estudo, porque o `ts-fsrs` conta os dias pela data em UTC, que no Brasil vira às 21h.

## 5. Erro em Revisão: Reaprendizado (lapso)

- `Again` em Revisão: o cartão vai para **Reaprendizado**, `lapses + 1`, a estabilidade cai e ele volta em cerca de 10 min (passo padrão de reaprendizado).
- `Good` depois disso: volta para Revisão, com intervalo menor que o anterior.

Os lapsos alimentam a tela **Difíceis** (`src/app/domain/difficulty.ts`). A pontuação é `2 × lapsos + erros dos últimos 30 dias`, e o cartão aparece com 3 pontos ou mais. Ele sai da lista depois de **3 acertos seguidos em Revisão** desde o último erro (`src/app/domain/difficulty-streak.ts`).

## 6. Consolidação

A mesma régua dos 21 dias aparece em dois lugares:

- `isYoung` (`src/app/domain/queue-mix.ts`): Aprendizado, Reaprendizado ou Revisão com estabilidade abaixo de 21 dias contam como "young" e ocupam vaga no teto de não firmados.
- `MATURE_STABILITY_DAYS = 21` (`src/app/domain/stats.ts`): separa os cartões em **novos**, **em consolidação** e **firmes** no gráfico de maturidade (`src/app/domain/maturity-segments.ts`).

Quando a estabilidade passa de 21 dias, o cartão **libera uma vaga** para um novo entrar na fila e passa a contar como "firme" nas estatísticas. Ele continua sendo revisado, com intervalos cada vez maiores, até o máximo do `ts-fsrs` (36.500 dias). Se você errar um cartão firme, ele cai em Reaprendizado e volta a ser "young".

## O que não mexe no ciclo

- **Editar o texto** (`saveCardEdit` / `updateCardContent`) não reagenda nem grava log. Os campos FSRS são escritos só pelo `scheduler`.
- **Reforço** (`src/app/domain/reinforce.ts`) é um estado só em memória: não toca agenda, log nem estatística.
- **Excluir** é *soft delete*: grava `deletedAt` e manda as imagens para o tombstone. O cartão some de `liveCards` e de todas as consultas.
- **Desativar o baralho** (`src/app/domain/deck-suspension.ts`) esvazia a fila e a previsão sem reescrever a agenda. Ao reativar, o que venceu durante a pausa volta de uma vez, com os mais atrasados primeiro, e o FSRS calcula o próximo intervalo com o atraso real. Os novos voltam no ritmo da cota diária, que não acumula. Difíceis e Reforço continuam disponíveis.

## Parâmetros do FSRS no baralho (`fsrsParams`)

### Situação atual

`Deck.fsrsParams` e `Deck.paramsOptimizedAt` existem e são sincronizados, mas `schedulerFor` (`src/app/domain/scheduler.ts`) só usa `requestRetention`. Todo baralho é agendado com os pesos padrão do FSRS-6 que vêm no `ts-fsrs`.

Não é um bug, é uma decisão de escopo:

- **O otimizador está fora do escopo.** O PRD (`tasks/produto/prd.md`, "Fora do escopo") lista "Otimizador de parâmetros do FSRS (o schema já reserva as colunas)". A techspec (`tasks/produto/techspec.md`) também manda não portar o `optimizer` e o worker do Lingo.
- **As colunas são só uma reserva.** `fsrs_params` e `params_optimized_at` existem na migration inicial e passam pela RPC `sync_push` desde o começo. Quando o otimizador vier, não vai ser preciso reemitir a `sync_push`.
- **Nada escreve nesses campos.** O único código que toca neles é `src/app/domain/sync-rows-deck.ts`, que só repassa o valor entre o Dexie e o Supabase. Não há escrita no backup, no import do Anki nem na tela de baralhos.
- **A retenção alvo também não muda.** `updateDeckRhythm` (`src/app/domain/decks.ts`) só altera `newCardsPerDay` e `youngLimit`. Então `requestRetention` é sempre 0,90, e o cache por retenção de `schedulerFor` sempre tem uma entrada só.

Os pesos padrão foram ajustados a partir de milhões de revisões de usuários do Anki. Funcionam bem. Só não são personalizados.

### O único risco hoje

Se algum dia aparecer um valor em `fsrs_params` (outro cliente, edição manual no banco, uma versão futura), o pull guarda o valor no Dexie e o `scheduler` o ignora sem avisar. Hoje isso não acontece. Mas pode pegar de surpresa quem implementar o otimizador e esquecer de ligar o `scheduler`.

### O que ligar o `scheduler` exige

Mudanças em `src/app/domain/scheduler.ts`:

- `schedulerFor` passa a receber o baralho e monta `generatorParameters({ request_retention, w: deck.fsrsParams, enable_fuzz: true })`, com o `w` só quando os parâmetros existem e são válidos.
- O cache passa a usar retenção + parâmetros como chave, em vez de só a retenção.
- Antes de usar, os parâmetros passam por `checkParameters` ou `migrateParameters` do `ts-fsrs`. Um vetor no formato do FSRS-5 (19 pesos) é migrado, e um inválido cai no padrão em vez de quebrar a revisão.
- Teste: um baralho com `fsrsParams` agenda diferente de um sem.

### O otimizador em si

Seria portar o otimizador e o worker do Lingo: treinar os pesos com os `ReviewLog`s do baralho, gravar `fsrsParams` e `paramsOptimizedAt`, e oferecer isso na tela do baralho. Dois pontos pesam:

- O otimizador só ajuda com um histórico razoável, da ordem de centenas a milhares de revisões por baralho. Antes disso, os pesos padrão são tão bons quanto, ou melhores.
- A avaliação binária (Errei/Acertei) tira informação do treino, mas o FSRS treina bem assim.

### Vale ligar o `scheduler` agora?

Quase nada muda para quem usa o app hoje. A mudança só altera o agendamento quando `fsrsParams` tem um valor, e nada no app grava esse campo.

Os ganhos são pequenos e só valem para depois:

- **Tira o risco silencioso.** Mas hoje não existe outro caminho que grave o campo.
- **Adianta uma tarefa da futura entrega do otimizador.** É pouca coisa (cerca de 10 linhas mais testes), e economizar isso agora não muda o tamanho da entrega.

Os custos também são pequenos, mas reais:

- Sobra código e teste para um caminho que nenhum dado real percorre. Ele só é testado com dados montados no teste.
- O formato dos pesos muda entre versões do FSRS (19 pesos no FSRS-5, 21 no FSRS-6). Uma validação escrita hoje pode precisar ser refeita quando o otimizador definir de onde vêm os pesos.

### O cenário que justificaria: pesos do Anki

O Anki 23.10 ou mais novo guarda os pesos FSRS de cada predefinição de baralho, otimizados com o histórico real da pessoa. Hoje a importação não lê essa configuração (nenhum `domain/anki-*.ts` toca em FSRS ou na configuração de baralho), e o RF64a de `tasks/prd-importacao-anki/prd.md` diz que o agendamento recomeça do zero.

Importar só os pesos, sem o histórico, daria um agendamento personalizado desde o primeiro dia sem precisar de otimizador. Os pesos descrevem como a memória da pessoa se comporta, não o estado de cada cartão, então continuam valendo para cartões que entram como novos. Para isso o `scheduler` precisaria estar ligado. Mas é uma decisão de produto e mexe numa entrega já fechada. Só faz sentido se boa parte dos usuários vier do Anki com o FSRS ligado.

### Decisão

Não ligar agora. Quando o otimizador (ou a importação dos pesos do Anki) entrar na pauta, abrir um PRD próprio com `/criar-prd`, e ligar o `scheduler` vira a primeira tarefa dessa entrega.
