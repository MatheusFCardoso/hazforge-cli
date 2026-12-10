# Task 0003 — Relatório de implementação do Anvil Manifest

## Resultado

Implementação local concluída na branch `feat/anvil-manifest`, para revisão do proprietário. A implementação foi inicialmente validada com a versão `0.0.1`; após autorização explícita do proprietário, a CLI foi atualizada para `0.0.2`. Os resultados abaixo registram a validação inicial; a revalidação da nova versão consta no adendo ao final. Não houve commit, push, merge, tag, release ou publicação.

Foram implementados `hazforge init`, `init -y`, `init --yes`, `init --help`, a opção **Initialize Anvil** do menu e mecanismos internos de leitura e validação do manifesto. A interface continua em inglês. Skill management, registry, agentes e lockfile continuam fora do escopo.

O arquivo original `docs/tasks/0003-anvil-manifest.md`, inicialmente não rastreado, foi preservado. Os requisitos das tasks anteriores foram lidos; as restrições temporárias da fundação foram removidas do `AGENTS.md`, conforme aprovação do plano. As convenções permanentes foram consolidadas, incluindo distribuição e restrições de publicação.

## Arquitetura e decisões

| Camada         | Responsabilidade criada ou ampliada                                    |
| -------------- | ---------------------------------------------------------------------- |
| Domain         | Tipo do manifesto, versão do schema, defaults e normalização do nome   |
| Schemas        | Zod estrito, nomes/IDs, SemVer e parsing de JSON                       |
| Application    | Caso de uso de inicialização e defaults sugeridos pelo diretório       |
| Infrastructure | Leitura do manifesto e publicação exclusiva no filesystem              |
| Commands       | `init`, flags, modo de execução e coordenação compartilhada com o menu |
| UI             | Prompts Clack com validação e reaproveitamento da política de cores    |

O domínio não importa bibliotecas de terminal, Zod ou filesystem. O caso de uso não conhece prompts ou logs. Não foram criados adaptadores de agentes nem módulos vazios.

Todos os campos são obrigatórios, e campos desconhecidos são rejeitados. O schema aceita exclusivamente `schemaVersion: 1`. Nomes de projetos e IDs de skills seguem o padrão aprovado de letras minúsculas, números e hífens, começando/terminando com alfanuméricos. Versões são SemVer exatas, incluindo prerelease e metadados válidos; intervalos, prefixo `v`, componentes incompletos e zeros iniciais inválidos são recusados.

A normalização usa NFKD, remove marcas diacríticas, converte para minúsculas, substitui sequências incompatíveis por hífen e remove hífens das extremidades. O fallback é `my-project`. CLI, schema, projeto e skills mantêm versões independentes.

A criação usa um temporário exclusivo no diretório atual, com permissão inicial `0600` onde suportada. O conteúdo é escrito, sincronizado e fechado antes da publicação por hard link exclusivo. A pré-verificação usa `lstat`, e a publicação é a proteção definitiva contra concorrência. Não existe sobrescrita, `--force` ou fallback de gravação menos seguro. Temporários pertencentes à operação são removidos; erros de criação/limpeza preservam suas causas.

O logger, seus prefixos, streams, severidades, `--debug` e o tratamento centralizado de erros foram preservados. Banner, paleta e detecção de terminal não foram alterados. A integração com Commander preserva help/version e a rejeição de argumentos inválidos.

## Arquivos

Criados nesta implementação:

- `src/application/initialize-anvil.ts`
- `src/commands/init.ts`
- `src/domain/anvil.ts`
- `src/infrastructure/filesystem/anvil-repository.ts`
- `src/schemas/anvil-schema.ts`
- `tests/integration/init.test.ts`
- `tests/unit/anvil-repository.test.ts`
- `tests/unit/anvil.test.ts`
- `tests/unit/init.test.ts`
- `docs/tasks/0003-implementation-report.md`

Modificados:

- `.gitignore`
- `AGENTS.md`
- `CHANGELOG.md`
- `CONTRIBUTING.md`
- `README.md`
- `README.pt-BR.md`
- `scripts/test-installation.mjs`
- `src/commands/cli.ts`
- `src/ui/prompts.ts`
- `tests/integration/cli.test.ts`
- `tests/unit/cli.test.ts`
- `tests/unit/prompts.test.ts`

Configurações de build, logger e workflows permanecem sem alterações. Após autorização da versão `0.0.2`, também foram alterados `package.json`, `package-lock.json`, `SECURITY.md`, `docs/releases.md` e `docs/releases.pt-BR.md`. O arquivo original da task continua não rastreado, separado dos arquivos criados pela implementação.

## Dependências

Nenhuma dependência foi adicionada, removida ou atualizada.

| Dependência                             | Versão existente utilizada      |
| --------------------------------------- | ------------------------------- |
| Node.js / npm no ambiente local         | `24.15.0` / `11.12.1`           |
| TypeScript                              | `6.0.3`                         |
| Commander.js                            | `15.1.0`                        |
| @clack/prompts                          | `1.9.0`                         |
| Zod                                     | `4.6.7`                         |
| Chalk / Figlet / gradient-string        | `6.0.1` / `1.13.0` / `3.0.0`    |
| tsdown / tsx                            | `0.23.8` / `4.23.15`            |
| Vitest / @vitest/coverage-v8            | `5.1.2` / `5.1.2`               |
| ESLint / typescript-eslint / @eslint/js | `10.16.0` / `8.75.0` / `10.0.1` |
| Prettier / @types/node                  | `3.10.2` / `24.19.4`            |

A skill `documentation` orientou a atualização dos READMEs equivalentes. Context7 foi consultado para Zod, Commander e Clack; para Clack foi retornada documentação atual sem índice específico de `1.9.0`, complementada pela conferência dos tipos locais e execução real dos prompts.

## Validações executadas

Ambiente local: macOS, Node.js `24.15.0`, npm `11.12.1`, em 9 de dezembro de 2026 (America/Sao_Paulo).

| Verificação                                                                | Resultado                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Baseline anterior à implementação                                          | Build e 92 testes em 8 arquivos aprovados                          |
| `npm ci --cache /private/tmp/hazforge-npm-cache` com rede                  | Aprovado; 180 pacotes instalados, zero vulnerabilidades reportadas |
| `npm run format:check`                                                     | Aprovado                                                           |
| `npm run lint`                                                             | Aprovado                                                           |
| `npm run typecheck`                                                        | Aprovado                                                           |
| `npm run build`                                                            | Aprovado; `dist/index.js` executável com shebang                   |
| `npm test`                                                                 | 215 testes aprovados em 12 arquivos                                |
| `npm run test:coverage`                                                    | Os mesmos 215 testes aprovados                                     |
| Help, versão e help de `init` do compilado                                 | Aprovados; versão exatamente `0.0.1`                               |
| `npm pack --dry-run`                                                       | Aprovado; quatro arquivos esperados                                |
| `npm run pack:release`                                                     | Arquivo real e SHA-256 gerados e inspecionados                     |
| `node scripts/verify-package.mjs artifacts/hazforge-cli-0.0.1.tgz`         | Pacote e checksum aprovados                                        |
| `npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.1.tgz` | Instalação e desinstalação em prefixo temporário aprovadas         |
| Terminal real via PTY                                                      | Cinco cenários aprovados, descritos abaixo                         |
| `git diff --check`                                                         | Aprovado para alterações rastreadas                                |

A validação adicional de whitespace também passou para arquivos não rastreados, usando índice e objetos Git temporários. O hash do índice real permaneceu igual antes e depois. Nenhum `anvil.json` foi criado no repositório real.

A cobertura V8 dos imports de `src/` foi de **100%** em statements (196/196), branches (112/112), funções (39/39) e linhas (181/181), abrangendo 13 arquivos. Subprocessos compilados e scripts de distribuição não contribuem para essa métrica.

A suíte cobre validação, defaults, nomes/versões, coleções, JSON inválido, schema incompatível, prompts, cancelamento, erros de filesystem, falhas simultâneas de escrita/fechamento, limpeza e concorrência. Quatro processos compilados concorrentes também confirmam apenas um vencedor. Os testes anteriores foram preservados; expectativas que tratavam `init` como inexistente foram atualizadas para o comportamento autorizado.

Os cinco testes locais de PTY exercitaram: cancelamento no nome, na versão e na descrição, todos com código 130 e diretório vazio; inicialização interativa com defaults e código 0; inicialização pelo menu em 30 colunas, retorno ao menu e cancelamento posterior. `NO_COLOR` prevaleceu sobre `FORCE_COLOR=3` nos cenários sem cor. O cancelamento posterior no menu preservou o manifesto já criado pela operação concluída.

A instalação isolada verificou o artefato instalado diretamente pelo Node e pelo shim Unix, comandos existentes, help de `init`, geração do manifesto, recusa de sobrescrita, diagnóstico, streams e desinstalação. Instalou/removeu 17 pacotes de runtime. Nenhuma instalação global do usuário foi alterada. A instalação não compilou Hazforge nem dependeu das ferramentas de desenvolvimento do checkout.

## Build e pacote

- Executável compilado: `dist/index.js`, aproximadamente 12,70 kB.
- Arquivo: `artifacts/hazforge-cli-0.0.1.tgz`, 13.632 bytes.
- Sidecar: `artifacts/hazforge-cli-0.0.1.tgz.sha256`.
- SHA-256: `8912a76f6864287359c7afc5a5c735773499ce56b73dd5839ff7fcc4e59e0010`.
- Conteúdo: `dist/index.js`, `package.json`, `README.md`, `README.pt-BR.md`.

Artefatos continuam ignorados pelo Git. Distribuição por GitHub Releases, build explícito, checksum e dependências externas de runtime foram preservados, sem hooks de instalação ou publicação.

## Exemplo do manifesto

```json
{
  "schemaVersion": 1,
  "name": "my-project",
  "version": "0.0.1",
  "description": "",
  "agents": [],
  "skills": {}
}
```

## Prévia do terminal

Fluxo interativo, em representação textual:

```text
Choose an action
  Initialize Anvil
  Help
  About
  Exit

Project name              my-project
Initial project version   0.0.1
Project description

Success: anvil.json created successfully.
Info: Your anvil is ready.

Choose an action
```

Em automação:

```text
$ hazforge init --yes
Success: anvil.json created successfully.
Info: Your anvil is ready.
```

Em caso de destino existente:

```text
Error: An anvil.json file already exists in this directory. Use another directory or review the existing file.
```

## Problemas corrigidos durante a implementação

- A criação da branch exigiu acesso de escrita aos metadados Git, concedido pela execução com permissão ampliada.
- A primeira tentativa restrita de `npm ci` encontrou erros DNS `ENOTFOUND` e foi interrompida. A repetição com rede concluiu normalmente.
- O lint identificou lançamento de erros dentro de `finally` no tratamento inicial de escrita/fechamento. O fluxo foi corrigido para fechar explicitamente e preservar falhas combinadas; o lint final passou.
- O aviso externo de atualização do npm durante a instalação foi preservado. Não houve atualização do npm nem supressão de avisos.

## Limitações e pendências

- Windows, Linux e Node.js 26 dependem da execução e verificação da matriz remota; nenhum resultado remoto foi declarado aprovado.
- Filesystems sem suporte a hard links recusam a criação com erro acionável. Não há fallback menos seguro.
- Encerramento abrupto pode deixar temporários `.anvil-*.tmp`. Falhas de limpeza são reportadas, inclusive após publicação completa. Não há varredura automática de temporários.
- A instalação do pacote continua dependendo do registry para dependências de runtime; o comando `init` não faz requisições de rede.
- A atualização da versão para `0.0.2` foi autorizada e concluída. O proprietário confirmou seu teste local e autorizou o encerramento do pacote. Ações Git e publicação permanecem sujeitas a autorização explícita.

## Estado final do Git

Branch: `feat/anvil-manifest`. Alterações permanecem locais, sem staging no índice real. São 17 arquivos rastreados modificados, dez arquivos criados pela implementação e o arquivo original da task não rastreado. Após o teste do proprietário, há também um `anvil.json` local na raiz, preservado sem alterações e ignorado pelo Git conforme solicitação do proprietário. Build, cobertura e pacote permanecem ignorados.

## Adendo — Versão 0.0.2 autorizada

Após a implementação, o proprietário autorizou explicitamente a atualização da CLI para `0.0.2`. Foram sincronizados `package.json` e os dois metadados raiz do lockfile, sem mudanças nas dependências. READMEs, guias de distribuição, CONTRIBUTING, SECURITY e CHANGELOG foram atualizados. Os exemplos locais de instalação agora apontam para `artifacts/`, diretório efetivamente produzido pelo script de empacotamento.

A versão do schema continua `1`; a versão padrão dos projetos Anvil continua `0.0.1`. `node dist/index.js --version` retorna exatamente `0.0.2`.

A revalidação da versão `0.0.2` passou em `npm ci`, lint, typecheck, build, `npm test` (215 testes), cobertura (100% nas quatro métricas de imports de `src/`), help/version compilados e `npm pack --dry-run`. O pacote e seu checksum foram gerados e verificados; a instalação e desinstalação isoladas também passaram, incluindo criação do manifesto e proteção contra sobrescrita pelo executável instalado e shim Unix. Formatação e whitespace dos arquivos rastreados/não rastreados foram verificados, preservando o índice real.

- Arquivo atual: `artifacts/hazforge-cli-0.0.2.tgz`, 13.596 bytes.
- Sidecar: `artifacts/hazforge-cli-0.0.2.tgz.sha256`.
- SHA-256: `36f5368dbd5eb6d0dcf4d63aa4039a6dcfc2627d50aba95373e86cba30508c90`.

A atualização permanece local na branch `feat/anvil-manifest`. Não foram criados commits, tags ou releases, nem realizados pushes ou publicação. A matriz remota continua pendente.

## Encerramento — Teste local confirmado pelo proprietário

O proprietário informou que testou a implementação localmente e autorizou o encerramento do pacote `0.0.2`. O arquivo `.tgz` existente e seu SHA-256 foram novamente verificados com sucesso. O conteúdo distribuído continua restrito ao executável, metadados e READMEs.

O `anvil.json` não rastreado encontrado na raiz após esse teste foi preservado; ele não faz parte do pacote e não foi incluído no índice real. O arquivo original da task também permanece preservado. O relatório foi atualizado sem alterar o código ou regenerar o artefato já validado.

Os resultados de 215 testes, cobertura, build e instalação isolada continuam sendo os da revalidação de `0.0.2` descrita acima; não foi necessária nova execução funcional neste encerramento. A implementação e o pacote estão concluídos localmente, na branch `feat/anvil-manifest`, sem commits, pushes, tags, releases ou publicação. A matriz remota permanece pendente.

## Preparação para commit

Por solicitação do proprietário, `anvil.json` foi adicionado ao `.gitignore`. O manifesto usado no teste local permanece no disco, ignorado, fora do conjunto de alterações para commit e fora do arquivo distribuído. `dist/`, `coverage/`, `node_modules/`, arquivos `.tgz` e `artifacts/` também permanecem ignorados.

A versão está sincronizada em `0.0.2`, e o pacote/checksum existentes foram novamente verificados. As únicas alterações posteriores à suíte funcional validada foram a regra de ignore e o relatório. Não houve nova execução funcional desnecessária; formatação e whitespace, incluindo arquivos não rastreados por índice temporário, foram verificados para o fechamento.

O conjunto está pronto para commit na branch `feat/anvil-manifest`. O índice real foi preservado; nenhum commit ou push foi executado. A matriz remota segue pendente.

Mensagem sugerida:

```text
feat(manifest): implement Anvil Manifest initialization for v0.0.2
```
