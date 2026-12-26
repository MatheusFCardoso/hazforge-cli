# Relatório de implementação — Task 0007 · Anvil Lock

- Branch: `feat/anvil-lock`, criada a partir de `feat/terminal-visual-refinement` (`ba85a84`), por orientação do owner.
- Versão do pacote: `0.0.6`, atualizada com aprovação do owner, junto com a raiz do `package-lock.json` e os exemplos da documentação atual.
- Estado: implementado e aprovado pelo owner; sem commits, pushes, tags ou releases.

## 1. Arquitetura

| Camada | Arquivo | Responsabilidade |
| --- | --- | --- |
| domain | `src/domain/lockfile.ts` (novo) | Tipos `AnvilLock`/`LockEntry`, `lockFilename`, `lockfileVersion = 1`, `compareLock` (missing, changed, obsolete), `pinnedSkill` e operações imutáveis de entradas |
| schemas | `src/schemas/lockfile-schema.ts` (novo) | Zod estrito, `parseLock` (sintaxe e chaves duplicadas), `serializeLock` determinística |
| schemas | `src/schemas/json-keys.ts` (novo) | `checkJsonKeys`, extraído de `registry-json.ts` sem mudança de comportamento |
| infrastructure | `filesystem/metadata-file.ts` (novo) | Gravação genérica de metadados: criação exclusiva por `link`, substituição CAS por temporário + `rename`, remoção CAS e `transitionMetadataFile` |
| infrastructure | `filesystem/lock-repository.ts` (novo) | Leitura validada (UTF-8, 1 MiB, arquivo regular sem links), `writeLock`, `assertLockAbsent` |
| infrastructure | `filesystem/anvil-repository.ts` | Passa a delegar para `metadata-file.ts`, com as mesmas mensagens |
| infrastructure | `filesystem/skill-filesystem.ts` | `verifyLockedSkill` (offline) e `verifiedLocalIntegrity` (contra a árvore publicada) |
| infrastructure | `filesystem/skill-transaction.ts` | O lockfile entra na transação: `ProjectMetadata`, `SkillChange`, `writeMetadata`, recuperação e rollback |
| infrastructure | `skills/skill-integrity.ts` | `computeSkillIntegrity` (algoritmo v1) |
| application | `add`, `remove`, `update`, `install`, `initialize-anvil`, `skill-operation` | Sincronização do lock, migração, modo frozen, `downloadVerifiedSkill` |
| commands/ui | `cli.ts`, `install.ts`, `init.ts`, `skill-operation.ts`, `skills-output.ts`, `operation-progress.ts`, `forge-messages.ts` | Opção `--frozen-lockfile`, novas etapas e mensagens |

O domínio não depende de terminal nem de filesystem. Menu e comando compartilham os mesmos casos de uso: o menu chama `runInstall` no modo padrão.

## 2. Schema

```json
{
  "lockfileVersion": 1,
  "skills": {
    "<id>": {
      "version": "X.Y.Z",
      "commit": "<40 hex>",
      "path": "<slug>",
      "integrity": "sha256-<base64>"
    }
  }
}
```

- `lockfileVersion` é o literal `1`.
- IDs seguem `registrySlugSchema`.
- `version` segue `registryVersionSchema`: estável exata, sem ranges e sem prerelease.
- `commit` e `path` seguem `registryReleaseSchema`. O `path` é um slug de um segmento, igual ao do Registry v1. O exemplo `skills/<id>` da task é ilustrativo e é rejeitado, para que o downloader aceite exatamente as mesmas fontes que já aceita.
- `integrity` segue `^sha256-[A-Za-z0-9+/]{43}=$`.
- Objetos estritos rejeitam campos desconhecidos. Chaves duplicadas são rejeitadas em qualquer profundidade.
- Serialização: IDs ordenados por bytes UTF-8, campos em ordem fixa, dois espaços, LF e newline final.
- O arquivo não guarda timestamps, caminhos, credenciais nem estado de instalação. A origem continua fixa em `MatheusFCardoso/hazforge-skills`.

## 3. Algoritmo de hash (v1)

1. São incluídos todos os arquivos regulares da skill. Links, hardlinks, arquivos especiais, caminhos inseguros e colisões de caixa ou Unicode são rejeitados por `validateSkillPath`, `assertUniquePaths` e `inspectLocalTree`. Caminhos fora da forma NFC são rejeitados como não portáveis.
2. Os caminhos são relativos, com `/`, e ordenados por `Buffer.compare` dos bytes UTF-8.
3. SHA-256 de `hazforge-skill-integrity-v1\0`, seguido, para cada arquivo, de `u64be(len(path))`, `path`, `u64be(len(content))` e `content`.
4. Saída `sha256-` + Base64 padrão com padding.

Os vetores fixos dos testes foram calculados por uma implementação independente em Python. O hash não cobre diretórios, permissões nem timestamps. Como o Git não versiona diretórios vazios, um diretório local sem arquivos é tratado como modificação.

## 4. Comportamento dos comandos

- **`init`**: verifica que nenhum dos dois arquivos existe, publica o lock vazio por `link` exclusivo e depois o manifesto. Se o manifesto falhar, o lock é removido (CAS). O cancelamento não deixa arquivos.
- **`add`**: resolve pelo registry e grava a entrada. Uma versão declarada que já tem entrada fixada é restaurada pela fonte fixada, sem consultar o registry.
- **`remove`**: com entrada correspondente, verifica o conteúdo offline pelo digest e remove a entrada. Sem entrada, mantém a verificação anterior pela árvore remota.
- **`update`**: verifica a versão atual pelo digest (ou pela árvore, sem entrada) e só troca a entrada depois de instalar a nova versão com sucesso.
- **`install`**:
  - **Sincronizado**: sem registry. Skills presentes são verificadas offline; ausentes são baixadas de `commit/path` e conferidas contra o digest.
  - **Legado (sem lock)**: resolve pelo registry e verifica as skills presentes contra a árvore Git antes de derivar o digest. Grava o lock apenas se todos os itens tiverem sucesso.
  - **Stale**: mantém as entradas que batem e resolve as faltantes ou alteradas. Remove entradas obsoletas só se não houver falhas.
  - Uma divergência de integridade é falha do item e nunca regenera o digest.
- **`install --frozen-lockfile`**: valida existência, schema e sincronia antes de criar `.anvil-operation` e confere de novo sob o mutex. Não consulta o registry e não grava `anvil.json` (inclusive a adição de `codex` em `agents`) nem `anvil.lock`. Restaura apenas conteúdo verificado.
- **`list`, `search`, `info`**: inalterados.

## 5. Transação e recuperação

- O `begin()` valida o lock antes e depois de criar o mutex e guarda `original-anvil.lock`. Cada `change-*/` guarda `previous-anvil.lock`.
- Ordem de cada alteração: staging, verificação pela árvore, verificação pelo digest, publicação, **lock**, **manifesto**.
- Rollback: diretórios, manifesto e lock, nessa ordem, sempre por CAS. Um lock criado pela operação é removido. Alterações externas interrompem o rollback com erro `rollback` e preservam o resíduo.
- O `finish()` confere que os dois arquivos não mudaram por fora.
- Interrupção entre os dois `rename`: não há atomicidade global. O par fica dessincronizado (o frozen rejeita e o `install` reconcilia) e o resíduo de `.anvil-operation` bloqueia novas operações. A mensagem de recuperação cita os arquivos `.lock`.
- Falha na gravação final do lock da migração legada reverte o lote inteiro, para não publicar um estado parcial.

## 6. Segurança e limitações

- O checksum detecta alterações em relação a um lockfile confiável. Não é assinatura nem prova de autenticidade do publicador.
- A migração legada confia na verificação por SHA-1 dos blobs Git publicados no commit fixado.
- Mudanças apenas no bit de execução não são detectadas pela verificação por digest. A árvore remota continua conferindo esse bit no staging e no download.
- Nenhuma dependência nova: apenas `node:crypto`. `npm ci` não reportou vulnerabilidades.

## 7. Diferenças de saída (documentadas e testadas)

| Caso | Antes | Depois |
| --- | --- | --- |
| `init --yes` | `Success: anvil.json successfully forged.` | `Success: anvil.json and anvil.lock successfully forged.` |
| Gravação retida do lock (não interativo) | — | `Success: Anvil Lock updated.` após a linha do manifesto |
| Resumo interativo | `… · Anvil Manifest updated.` | `… · Anvil Manifest updated. · Anvil Lock updated.` |
| Modificação local com entrada no lock | `Local skill contains additional or missing files/directories. …` | `Local skill differs from the integrity recorded in anvil.lock. …` |
| `install` interativo só com lock gravado, ou frozen sem restauração | `Your runes stand at their finest.` | `ᛃ The knowledge of the forge is sealed.` (ASCII: `[install]`) |
| Help do `init` | `Create an anvil.json manifest …` | `Create anvil.json and anvil.lock …` |

O `tests/fixtures/output-contract.json` recebeu apenas essas alterações; as demais saídas permanecem byte a byte. As mensagens de progresso novas são: "Validating the Anvil Lock...", "Verifying skill integrity..." e "Sealing the Anvil Lock...".

## 8. Testes e validação local (macOS, Node.js 24.15.0)

- `npm ci`: OK, 0 vulnerabilidades.
- `npm run format:check`, `lint`, `typecheck` e `build`: OK.
- `npm run test`: 32 arquivos, 765 testes aprovados.
- `npm run test:coverage`: 94,89% statements, 90,98% branches, 95,44% functions, 95,44% lines; os thresholds existentes foram mantidos.
- Novos arquivos de teste:
  - `tests/unit/lockfile.test.ts`: schema, serialização, vetores, colisões, symlink, hardlink e FIFO.
  - `tests/unit/anvil-lock.test.ts`: casos de uso, migração, stale, frozen, integridade, rollback e concorrência.
  - `tests/unit/lock-output.test.ts`: apresentação.
  - `tests/integration/lockfile.test.ts`: artefato compilado, registry offline, frozen e saídas plain.
- Executados: help e version compilados, `npm pack --dry-run`, `npm run pack:release`, `shasum -a 256 -c` (OK) e `npm run test:installation --artifact` em prefixo temporário (OK). O script de instalação agora também confere o `anvil.lock` criado e um `install --frozen-lockfile`.
- `git diff --check` e verificação dos arquivos não rastreados por índice temporário: OK; o índice real não foi alterado.

- Após a mudança para `0.0.6`: `npm ci`, verificações estáticas, 765 testes, cobertura, `pack:release` (`hazforge-cli-0.0.6.tgz`, checksum OK) e instalação em prefixo temporário revalidados.
- `tests/unit/init.test.ts` passou a simular `assertLockAbsent`, para não depender de um `anvil.lock` no diretório de trabalho. `anvil.lock` foi incluído no `.gitignore` do repositório da CLI, igual a `anvil.json` e `.agents/`, porque esses arquivos na raiz são artefatos de testes manuais.

## 9. Validação multiplataforma

- Executada somente no macOS (darwin).
- Windows e Linux não foram executados localmente e ficam pendentes na matriz do GitHub Actions, que não foi disparada.
- O teste de FIFO roda apenas fora do Windows.

## 10. Pendências

- Execução remota da CI (Ubuntu, Windows e macOS).
- Revisão do owner e commit.

**The knowledge of the forge is sealed.**
