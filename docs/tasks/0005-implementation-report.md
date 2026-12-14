# Task 0005 — Relatório de implementação

> Registro histórico da entrega em 0.0.3. O proprietário autorizou posteriormente o fechamento em **0.0.4**; consulte o [relatório de fechamento](0005-package-closure.md) para o pacote e as validações atuais.

## Resultado e Git

Gerenciamento local de skills implementado em `feat/skill-manager`, criado a partir de `main` atualizada em `ea4b698c60721fe93d1084dd8867569f327bc6bc`. Esse commit contém as entregas anteriores; sua árvore coincide com a antiga branch `feat/registry-integration`. O fetch foi realizado por HTTPS com configuração temporária, sem alterar o remote SSH. A `main` local avançou somente por fast-forward, sem merge ou commit criado pelo agente.

A versão permanece **0.0.3**. `package.json` e `package-lock.json` estão inalterados. A atualização para 0.0.4, commits, pushes, tags, releases e publicação dependem de autorização separada. O índice real permanece preservado. O documento original não rastreado `docs/tasks/0005-skill-manager.md` não foi editado. O catálogo oficial não foi modificado.

Foram lidos AGENTS, tasks anteriores, Task 0005, relatórios anteriores, arquitetura, schemas, UI, testes e distribuição. A implementação começou após aprovação do plano. As duas premissas aprovadas foram mantidas: `add` sem versão respeita uma declaração existente e cancelamento reverte todo o lote antes do limite final de commit.

## Funcionalidades entregues

| Interface | Resultado |
| --- | --- |
| `hazforge add <skill>` | Instala latest para novas dependências; respeita a versão declarada para instalações presentes/restauração. |
| `hazforge add <skill>@<version>` | Instala exatamente a versão publicada; alteração de dependência existente exige update. |
| `hazforge remove <skill>` | Verifica conteúdo antes de remover; permite remover declaração com diretório ausente offline. |
| `hazforge update [skill]` | Atualização individual/coletiva para latest superior, sem downgrade. |
| `hazforge install` | Restauração exata, incluindo caminhos históricos; verifica instalações existentes e preserva inconsistências. |
| `hazforge list` | Listagem offline com versão declarada, caminho e Present/Missing/Unmanaged/Invalid. |

Todos possuem help. `init`, `search`, `info`, opções globais, debug e códigos de saída foram preservados. O diretório atual é a raiz, sem descoberta ancestral ou inicialização automática. Manifesto ausente orienta `hazforge init`.

Instalações bem-sucedidas acrescentam `codex` sem duplicação e preservam outros identificadores e os demais campos válidos. Remoção mantém `codex`. Schema permanece em 1, e a versão do projeto não muda. Campos desconhecidos continuam rejeitados pelo schema anterior. Sem dependências declaradas, install/update encerram com sucesso sem rede.

O menu Skills oferece Browse available skills, Search skills, View skill information, Install a new skill, Install project skills, List project skills, Update skills, Remove a skill e Back. Instalação permite versão latest/exata; atualização permite uma/todas e mostra versão atual/latest; remoção lista somente declarações. Ações mutáveis do menu exigem confirmação, com default negativo. Comandos explícitos não pedem confirmação adicional. Recusa retorna ao menu, cancelamento retorna 130.

## Arquitetura resultante

- **Commands:** registro Commander, argumentos, coordenação do menu e execução dos mesmos casos de uso públicos.
- **Application:** add/remove/update/install/list, resultados tipados, lotes e resolução compartilhada de releases. O fluxo transacional é compartilhado.
- **Domain:** contrato de conteúdo, árvore, resultados, estados e erros; caminho Codex e limites centralizados. Sem dependências de terminal ou filesystem.
- **Schemas:** árvores remotas, paths portáveis e frontmatter YAML. A leitura de descrição de info continua aceitando seu contrato anterior; a instalação exige também nome correspondente ao ID.
- **Infrastructure:** HTTP binário/texto limitado, árvores por commit, download, hashing, leitura local segura, publicação exclusiva, manifesto e transações.
- **UI:** prompts, indicadores estáticos Clack, mensagens temáticas, logger e sanitização. AggregateError agora mantém diagnósticos de operação e rollback visíveis em debug, com prevenção de ciclos.

Não foram criados adaptadores genéricos, serviços vazios ou suporte funcional a outros agentes.

## Download e contrato publicado

A estratégia utiliza Git Trees por SHA imutável e arquivos individuais do mesmo commit/caminho histórico. O registry continua em `raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/main/registry.json`; somente o catálogo usa main. As árvores usam `api.github.com/repos/MatheusFCardoso/hazforge-skills/git/trees/<commit>?recursive=1`.

Foram inspecionados os releases reais java-api-logging-standards@0.1.0 (`42dc50b89e266b5348555c856ab0a585eac74576`, 15 arquivos) e docker-best-practices@0.1.0 (`70c8908f5b125d7dd286a6076039bc72053ab4ee`, 19 arquivos). Ambos incluem recursos além de SKILL.md; o segundo inclui arquivos executáveis publicados.

A operação baixa somente os arquivos da skill, preservando bytes binários, estrutura, recursos agents/assets/references/scripts e executabilidade onde suportada. Árvores são reutilizadas em memória por commit; erros não permanecem no cache. Cada operação de gerenciamento utiliza um snapshot do registry, compartilhado com sua revisão interativa. A descoberta read-only mantém o comportamento anterior de sessão. Não há cache persistente.

O transporte nativo mantém TLS, redirects rejeitados, timeout, cancelamento e contagem efetiva de bytes. Defaults: 10 segundos/requisição, cinco minutos/download de skill, quatro workers, árvore de 8 MiB, 1.000 arquivos/2.000 entradas, 8 MiB/arquivo e 32 MiB/skill. Árvores truncadas são recusadas. GitHub sem autenticação limita requisições por IP; 403/429 têm mensagens acionáveis e não há retries automáticos.

Cada arquivo é comparado com tamanho/hash do blob publicado. O hash Git é calculado nativamente sobre o cabeçalho blob e os bytes, sem processos Git. SKILL.md exige UTF-8 e frontmatter YAML limitado a 16 KiB, nome correspondente e descrição válida de até 8.192 caracteres. O parser existente rejeita duplicatas, aliases e tags não suportadas. Nenhum Markdown, script ou comando da skill é executado.

## Segurança e proteção local

Raiz canonicalizada; manifesto e arquivos regulares lidos com limite, identificação de inode/device, verificações de alteração e no-follow onde disponível. `.agents`, `.agents/skills` e destinos rejeitam links e estruturas inseguras. Projeto e armazenamento devem usar o mesmo filesystem.

São recusados path traversal, paths absolutos, separadores incompatíveis, controles, nomes reservados do Windows, links simbólicos, hard links locais ambíguos, submódulos, tipos especiais e colisões por caixa/normalização Unicode. Paths relativos têm limite de 1.024 bytes, componentes de 255 bytes e 32 níveis. Limites podem recusar estruturas locais excessivas com segurança.

Um diretório não declarado é preservado, mesmo com nome publicado no catálogo. Não há adoção nem force. Nomes herdados de Object.prototype não são tratados como declarações.

Antes de remoção/substituição, estrutura completa, tamanhos, hashes e executabilidade POSIX são comparados com a árvore da versão declarada. Arquivos extras, ausentes, modificados, vinculados e diretórios inesperados bloqueiam a operação. Se o registry estiver indisponível, operações destrutivas cuja segurança depende dele são bloqueadas. Remoção de uma declaração cujo diretório esteja ausente continua offline.

Listagem é estrutural: Present não atesta versão real ou integridade. Entradas inseguras ficam Invalid e não são seguidas, incluindo pai inseguro sem declarações. Listagem não escreve e verifica interferência de operação/manifesto durante sua execução.

## Consistência, concorrência e recuperação

`.anvil-operation` é um mutex temporário exclusivo na raiz; contém original-anvil.json e diretórios change-* com previous-anvil.json, staging e backup. Não é anvil.lock, cache ou diretório permanente.

Conteúdo completo é validado em staging privado. O destino é reservado por mkdir exclusivo. Arquivos completos são publicados por hard links sem sobrescrita; SKILL.md é o último. A versão anterior é movida para backup no mesmo filesystem. Atualização do manifesto usa temporário exclusivo, write/sync/close e rename, preservando os valores não relacionados, dois espaços e newline final. A criação exclusiva de init foi preservada, compartilhando somente o helper de escrita/fechamento.

Falhas comuns revertem a skill atual; lotes continuam quando seguro e podem manter sucessos anteriores, com código 1 e resumo. Ctrl+C aborta a rede e reverte as mudanças do lote em ordem inversa antes do limite final de commit, inclusive agentes/manifesto e pais novos vazios. Backups ficam disponíveis até esse limite. Depois dele, a operação está concluída e limpeza com falha é reportada sem desfazer o estado já consistente.

Rollback verifica identidade e conteúdo antes de remover publicações próprias, preservando alterações externas. Falhas de restauração/limpeza não são ocultadas: caminhos e instruções são exibidos, causas ficam disponíveis em debug e os recursos de recuperação são mantidos quando necessário. Resíduos bloqueiam operações futuras e não há desbloqueio automático.

Não existe atomicidade global entre manifesto e diretórios, nem defesa absoluta contra outro processo mudando paths durante as verificações. SIGKILL, falhas de sistema/energia e filesystems incompatíveis podem deixar recursos em transição. A recuperação exige preservar os arquivos atuais, revisar manifestos/backups e restaurar pares coerentes sem sobrescrever trabalho externo. Os READMEs detalham o procedimento. Sistemas sem hard links ou com armazenamento em filesystem diferente falham com segurança. Windows ignora a comparação POSIX de executabilidade.

## Dependências e ambiente

Nenhuma dependência adicionada, removida ou atualizada; nenhum hook de instalação/build introduzido. Não houve mudança de licença, configuração de segurança, thresholds, workflows ou estratégia de distribuição.

| Componente | Versão |
| --- | --- |
| Node.js / npm locais | 24.15.0 / 11.12.1 |
| Commander / Clack | 15.1.0 / 1.9.0 |
| Chalk / Figlet / gradient-string | 6.0.1 / 1.13.0 / 3.0.0 |
| Zod / yaml | 4.6.7 / 2.9.1 |
| TypeScript / tsdown / tsx | 6.0.3 / 0.23.8 / 4.23.15 |
| Vitest / V8 coverage | 5.1.2 / 5.1.2 |
| ESLint / typescript-eslint / Prettier | 10.16.0 / 8.75.0 / 3.10.2 |

npm ci instalou 181 pacotes e auditou 182, com zero vulnerabilidades reportadas. Nenhum aviso de depreciação surgiu nessa execução. O aviso de atualização do npm na instalação isolada foi preservado, sem atualização automática.

## Validações executadas

| Verificação | Resultado local |
| --- | --- |
| Baseline antes da implementação | Build/typecheck e 413 testes em 20 arquivos aprovados. |
| npm ci --cache /private/tmp/hazforge-npm-cache | Aprovado; zero vulnerabilidades reportadas. |
| npm run typecheck | Aprovado. |
| npm run build | Aprovado; ESM Node 24, shebang e executabilidade preservados, aproximadamente 80,50 kB. |
| npm run test | **546 testes aprovados em 24 arquivos**. |
| npm run test:coverage | Os mesmos 546 testes aprovados; métricas abaixo. |
| npm run format:check | Falha preexistente exclusivamente no hook local fora do Git. |
| npm run lint | 18 erros preexistentes exclusivamente no mesmo hook. |
| npx eslint src tests scripts | Aprovado, sem alterar regras. |
| Prettier explícito em src/tests/scripts | Aprovado para arquivos da entrega. Markdown continua ignorado pela regra anterior. |
| Helps/version compilados | Aprovados; versão exatamente 0.0.3. Os helps dos cinco comandos também foram exercitados nos testes e no pacote instalado. |
| npm pack --dry-run | Aprovado; quatro arquivos de distribuição. |
| pack:release e verify-package | Pacote real, conteúdo e SHA-256 aprovados. |
| test:installation --artifact | Instalação/desinstalação em prefixo temporário aprovadas, fora do checkout, sem ferramentas de desenvolvimento. |
| Smoke do catálogo oficial | Instalação, listagem, verificação de updates/restauração e remoção aprovadas. |
| PTY Hazforge | Instalação/retorno em 80 colunas com código 0; cancelamento da confirmação em 30 colunas com código 130 e sem instalação. |
| Codex real | Descoberta e seleção explícita aprovadas, sem envio de prompt. |
| Whitespace e índice Git temporário | Aprovado para rastreados e novos arquivos, com índice/objetos temporários; índice real preservado. |

A suíte usa fixtures/mocks para registry, árvores, binários e falhas de filesystem/rede. O compilado não acessa serviços externos nos testes automatizados; um teste existente usa servidor HTTP em loopback e exige permissão do sandbox. Foram acrescentados 133 testes comportamentais; os existentes permanecem, com expectativas de menu/help/About atualizadas pelo comportamento autorizado. Cobertura do fonte não inclui subprocessos compilados.

| Métrica | Cobertura | Contagem |
| --- | --- | --- |
| Statements | 94.65% | 1187/1254 |
| Branches | 90% | 747/830 |
| Funções | 93.8% | 212/226 |
| Linhas | 94.9% | 1118/1178 |

Não há requisito numérico novo nem redução de critérios/configuração. Os trechos não cobertos incluem rotas de comandos medidas somente em subprocessos, falhas defensivas adicionais de filesystem e ramos de apresentação. Nenhum teste foi escrito para espelhar implementação apenas por cobertura.

O hook `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` já falhava no baseline. Os checks globais continuam analisando esse arquivo; ele não foi modificado, excluído adicionalmente nem desabilitado. Apenas os checks direcionados passaram. Windows, Linux e Node.js 26 permanecem dependentes da matriz remota existente; nenhum resultado de GitHub Actions é declarado aprovado nesta entrega.

## Pacote e instalação isolada

- Arquivo: `artifacts/skill-manager/hazforge-cli-0.0.3.tgz` — **39.394 bytes**.
- Sidecar: `artifacts/skill-manager/hazforge-cli-0.0.3.tgz.sha256`.
- SHA-256: `e83d9ade17315785c22bfca440c288a1fc223a8f3cc2e837958fed311ef2d9da`.
- Conteúdo: dist/index.js, package.json, README.md e README.pt-BR.md.
- Os bytes do executável empacotado foram comparados com o dist final e coincidem.

A instalação isolada adicionou e removeu 18 pacotes de runtime. Exercitou artefato instalado via Node, shim Unix, versões/helps, init, list/install/update vazios, erros/diagnósticos e ciclo completo add/update/install/list/remove. As fixtures HTTP foram copiadas para diretório temporário e usam somente APIs nativas, sem node_modules do checkout. Nenhuma instalação global do proprietário foi alterada. Artefatos anteriores foram preservados em seus diretórios.

## Smoke oficial, terminal e Codex

Projeto temporário: `/private/tmp/hazforge-task-0005-smoke-Qy0e7S`. Foram executados init --yes, add das duas skills oficiais em 0.1.0, list, update, install e remove de docker-best-practices. Todas as invocações concluíram com 0. Não existia versão superior publicada nesse snapshot; atualização real entre versões foi validada pelas fixtures 0.1.0/0.2.0. A skill Java permaneceu no projeto temporário para a verificação Codex. Nenhum script foi executado.

O Codex CLI **0.177.3** retornou a skill como habilitada, scope repo, caminho `.agents/skills/java-api-logging-standards/SKILL.md`, sem erros de descoberta. A consulta skills/list foi apenas uma ferramenta temporária de validação e não integra o produto ou seus testes. Na TUI, aberta em sandbox somente leitura, `$java-api` apresentou a opção Java API Logging Standards; Enter inseriu `$java-api-logging-standards` no compositor. A sessão foi encerrada com Ctrl+C sem enviar o prompt. Isso valida descoberta e seleção, não a execução funcional das instruções da skill.

Os dois cenários de PTY do Hazforge usaram NO_COLOR e HAZFORGE_ASCII. A instalação selecionou a versão histórica 0.1.0, confirmou, voltou ao menu principal e saiu normalmente. Cancelamento no prompt de confirmação deixou somente o anvil.json anterior. O cabeçalho, mensagens e opções funcionaram em larguras de 80/30 colunas.

Prévias observadas:

```text
Skills
  Browse available skills
  Search skills
  View skill information
  Install a new skill
  Install project skills
  List project skills
  Update skills
  Remove a skill
  Back

Success: rune-one@0.1.0 installed.
Info: A new rune has been engraved into your anvil.
```

```text
$ hazforge add java-api-logging-standards@0.1.0
Success: java-api-logging-standards@0.1.0 installed.

$ hazforge list
Skills

java-api-logging-standards  0.1.0  Present
  /private/tmp/hazforge-task-0005-smoke-Qy0e7S/.agents/skills/java-api-logging-standards

1 declared skills.
1 present.
0 missing.
0 unmanaged.
0 invalid.
```

Evidências locais auxiliares em `/private/tmp`: hazforge-task-0005-smoke.log, hazforge-task-0005-codex-discovery.json, hazforge-task-0005-codex-selection.json e hazforge-task-0005-pty-{install,cancel}.log. São recursos temporários de validação, sem garantia de persistência. O resumo acima contém os resultados necessários para revisão.

## Problemas encontrados e correções

- O sandbox bloqueou o teste existente de listen em 127.0.0.1; a execução com permissão para loopback passou.
- As primeiras injeções de rename nos testes comparavam paths não canonicalizados no macOS; o fixture passou a usar a raiz real. As falhas verificam agora os destinos efetivamente usados.
- Mocks de prompt mantinham respostas pendentes entre cenários; o reset foi corrigido. Uma expectativa antiga do help proibia install/update/remove e foi atualizada pela interface autorizada.
- O lint dos novos fixtures exigiu imports explícitos de APIs nativas; as correções foram aplicadas sem mudar regras.
- O harness temporário de PTY inicialmente aguardava saída sem drenar o terminal; a sincronização foi corrigida. Ambos os cenários passaram.
- O probe temporário de descoberta Codex inicialmente não enviava initialize; o handshake foi corrigido. TERM=dumb foi recusado sem continuar; a conferência TUI utilizou um PTY xterm-256color, mantendo sandbox somente leitura.

Essas ocorrências estão separadas das falhas preexistentes do hook externo. Nenhum mecanismo de segurança foi removido para ocultar problemas.

## Arquivos modificados

- `CHANGELOG.md`.
- `README.md`.
- `README.pt-BR.md`.
- `scripts/test-installation.mjs`.
- `src/application/get-skill-info.ts`.
- `src/commands/cli.ts`.
- `src/commands/skills-menu.ts`.
- `src/domain/anvil.ts`.
- `src/infrastructure/filesystem/anvil-repository.ts`.
- `src/infrastructure/registry/http-text-client.ts`.
- `src/schemas/skill-description.ts`.
- `src/ui/forge-messages.ts`.
- `src/ui/logger.ts`.
- `src/ui/skills-menu.ts`.
- `tests/integration/cli.test.ts`.
- `tests/unit/cli.test.ts`.
- `tests/unit/logger.test.ts`.
- `tests/unit/registry-ui.test.ts`.

## Arquivos criados

- `docs/tasks/0005-implementation-report.md`.
- `src/application/add-skill.ts`.
- `src/application/install-skills.ts`.
- `src/application/list-skills.ts`.
- `src/application/remove-skill.ts`.
- `src/application/resolve-skill-release.ts`.
- `src/application/skill-operation.ts`.
- `src/application/update-skills.ts`.
- `src/commands/add.ts`.
- `src/commands/install.ts`.
- `src/commands/list.ts`.
- `src/commands/manage-skills-menu.ts`.
- `src/commands/remove.ts`.
- `src/commands/update.ts`.
- `src/domain/skill.ts`.
- `src/infrastructure/filesystem/skill-filesystem.ts`.
- `src/infrastructure/filesystem/skill-transaction.ts`.
- `src/infrastructure/skills/skill-downloader.ts`.
- `src/infrastructure/skills/skill-integrity.ts`.
- `src/schemas/skill-path.ts`.
- `src/schemas/skill-tree.ts`.
- `src/ui/skill-operation.ts`.
- `tests/fixtures/skill-fixture.ts`.
- `tests/fixtures/skills-preload.mjs`.
- `tests/fixtures/skills.json`.
- `tests/integration/skills.test.ts`.
- `tests/unit/skill-content.test.ts`.
- `tests/unit/skill-manager.test.ts`.
- `tests/unit/skills-ui.test.ts`.

O documento de requisitos 0005-skill-manager.md é trabalho preexistente, preservado. AGENTS, package.json, lockfile e workflows não foram alterados. Build, cobertura e pacotes continuam ignorados pelo Git.

## Pendências e conclusão para revisão

Implementação e verificações locais concluídas. Permanecem: revisão do proprietário; execução/verificação remota em Windows/Linux/macOS e Node 24/26; eventual atualização autorizada para 0.0.4 e publicação separada. A execução de instruções da skill por um modelo não foi realizada e não é responsabilidade do gerenciador.

Estado final: branch feat/skill-manager, HEAD ea4b698, 18 arquivos rastreados modificados e 30 não rastreados (29 da entrega, incluindo este relatório, e o documento original da task), sem staging. A conferência temporária validou 48 entradas; o índice real manteve SHA-256 5eb06aac39199767ac63c8749def711594dc53e0976fd2dfe82401cc4e2a2d03. Nenhum commit, push, merge, tag, release ou publicação pelo agente. A entrega aguarda revisão do proprietário.
