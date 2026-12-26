# Relatório de implementação — Task 0008 · Multi-Agent Skill Installation

- Branch: `feat/multi-agent-skill-installation`, criada a partir de `feat/anvil-lock` (`074c4c7`).
- Versão do pacote: atualizada para `0.0.7` com aprovação do owner, junto com a raiz do `package-lock.json` e a documentação atual.
- Estado: implementado localmente; sem commits, pushes, tags ou releases.
- Preparação: `git fetch` falhou (`Permission denied (publickey)`); a divergência com o remoto não foi verificada.

## 1. Arquitetura

| Camada | Arquivo | Responsabilidade |
| --- | --- | --- |
| domain | `agent.ts` (novo) | IDs, nomes, raízes relativas, ordem canônica e validação de `--agent` |
| domain | `anvil.ts` | Modelo interno único `{ version, agents }`, `withSkill`, `withoutSkill` |
| schemas | `anvil-schema.ts` | Leitura estrita v1/v2 e serialização na forma do arquivo |
| infrastructure | `agents/` (novo) | Adapter e registro dos agentes; resolução segura de destino |
| infrastructure | `filesystem/skill-transaction.ts` | Uma alteração por skill com vários destinos |
| application | `add`, `install`, `update`, `remove`, `list`, `agent-selection` (novo) | Regras por destino |
| commands/ui | `agent-selection.ts`, `ui/agent-selector.ts` (novos), `cli`, menu, `skills-output` | Seletor, flags e saídas |

Proposta da task adaptada: em vez de um arquivo por adapter, há `agent-adapter.ts` e `agent-registry.ts`, porque os dois adapters são apenas dados.

## 2. Seletor e comandos

- Clack `multiselect` no modo normal (`◼`/`◻`); no modo `HAZFORGE_ASCII=1`, render próprio `[x]`/`[ ]` com `@clack/core` 1.6.0, agora dependência direta (já instalada via `@clack/prompts`).
- `add` é aditivo; `remove` pré-seleciona todos os destinos declarados; cancelamento sai com 130 sem alterações.
- Sem terminal: skill nova usa Codex em manifesto v1; em v2 usa o único agente configurado (ou Codex se não houver) e exige `--agent` com vários.

```bash
hazforge add docker-best-practices --agent codex --agent claude
hazforge remove docker-best-practices --agent claude
hazforge init --yes --agent claude
hazforge install --frozen-lockfile
```

## 3. Manifesto e lockfile

- v1 é lida como Codex. Migra para v2 apenas quando uma operação bem-sucedida muda o conteúdo.
- Valores de `agents` sem suporte são preservados e geram aviso nas operações de escrita.
- O schema v2 rejeita chaves duplicadas; a v1 mantém a regra anterior.
- O lockfile continua na versão 1: uma entrada e um digest por skill, um download por operação.
- Gravações sem mudança semântica não reformatam mais `anvil.json` ou `anvil.lock`.

## 4. Segurança e rollback

- Todos os destinos são preparados e verificados antes de mover qualquer diretório. Depois vêm publicação, lock e manifesto; o rollback segue a ordem inversa.
- Recuperação: `change-*/backup` e `stage` (Codex), `backup-claude` e `stage-claude` (Claude).
- Links simbólicos nas raízes não são seguidos.
- Limitações: não há atomicidade entre diretórios e arquivos; uma interrupção abrupta pode deixar destinos diferentes entre si, além do resíduo de `.anvil-operation`. Interrupção por SIGKILL não foi testada.
- `add` de uma skill já presente em projeto sem lockfile continua offline e não verifica integridade.

## 5. Diferenças de comportamento

- O contrato byte a byte (`tests/fixtures/output-contract.json`) passou sem alterações.
- `init` grava `schemaVersion: 2` e `agents: ["codex"]`.
- `add` verifica o conteúdo instalado contra o digest do lock antes de informar "already installed"; uma skill modificada agora falha.
- `list` interativo tem uma coluna por agente; resultados interativos mostram o agente.
- Projetos que envolvem Claude acrescentam `[codex]`/`[claude]` na saída não interativa.
- Skills em `.claude/skills/` passam a ser listadas. Help e About foram atualizados.

## 6. Testes e validação local (macOS, Node.js 24.15.0)

- `npm ci` (0 vulnerabilidades), `format:check`, `lint`, `typecheck`, `build`: OK.
- `npm run test`: 34 arquivos, 818 testes aprovados.
- Cobertura: 94,32% statements, 90,06% branches, 96,24% functions, 95,04% lines.
- Novos: `tests/unit/multi-agent.test.ts` e `agent-selector.test.ts`, além de casos no menu e na CLI compilada.
- Testes anteriores: os projetos de teste passaram a ser declarados como v1, e as expectativas de schema, `init`, saída interativa e verificação em `add` foram atualizadas.
- Help/versão compilados, `npm pack --dry-run`, `pack:release`, `shasum -c` e `test:installation`: OK. O script de instalação falhou na primeira execução (esperava schema 1), foi corrigido e passou.
- `git diff --check`, incluindo não rastreados por índice temporário: OK.
- Seletor exercitado manualmente em pseudo-terminal (normal e ASCII) com `init`.

## 7. Pendências

- Windows e Linux: não executados; dependem da CI.
- Descoberta nativa no Codex e no Claude Code: não testada. No Claude Code, skills pessoais de mesmo nome têm precedência. Os detalhes do Codex vieram de resumo automático da [documentação](https://learn.chatgpt.com/docs/build-skills).
- Revisão do owner e commit.
