# Task 0006 — Correção da ordem de diretório no teste de instalação

## Diagnóstico e correção

O log de CI fornecido pelo proprietário contém 571 testes aprovados e uma falha em `tests/unit/skill-manager.test.ts:75`. Os cinco nomes esperados estavam presentes, mas SKILL.md apareceu por último. O teste comparava diretamente a sequência devolvida por fs.readdir com uma sequência fixa.

A asserção agora ordena o resultado com sort() antes da comparação exata. Os nomes esperados e a quantidade de entradas permanecem iguais; arquivos extras ou ausentes continuam causando falha. A verificação de recursos binários, manifesto, agentes e executabilidade também permanece.

A sequência recebida no log foi reproduzida em uma verificação isolada: a comparação anterior falha, e a comparação normalizada passa. A inspeção das outras comparações diretas com readdir nos testes encontrou apenas resultados vazios ou com uma entrada, sem a mesma dependência de ordenação.

Nenhum código de produção, contrato, dependência ou versão foi alterado. A CLI permanece em 0.0.5. O CHANGELOG registra a correção em Unreleased. READMEs não exigem atualização porque o comportamento público não mudou.

## Validação local

- npm ci: 181 pacotes instalados, 182 auditados, zero vulnerabilidades reportadas. Nenhuma dependência foi alterada.
- npm run format:check: falha em dois arquivos locais preexistentes fora do Git, .github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs e .ui5-tools/api.json.
- npm run lint: os mesmos 18 erros preexistentes no hook local de modernização.
- ESLint e Prettier direcionados a src/tests/scripts e package.json: aprovados. Nenhuma regra ou ignore foi alterado para esconder as falhas globais.
- npm run typecheck e npm run build: aprovados.
- npm run test e npm run test:coverage: 572 testes aprovados em 26 arquivos, com permissão de loopback para o teste HTTP existente.
- Helps do compilado, versão e os oito comandos: aprovados; versão exatamente 0.0.5.
- npm pack --dry-run, geração real, verify-package.mjs e instalação/desinstalação em prefixo temporário: aprovados; ciclo de skills instalado verificado com fixtures, sem alterar a instalação global do proprietário.
- Statements: 95.02% (1413/1487).
- Branches: 90.31% (886/981).
- Funções: 94.44% (255/270).
- Linhas: 95.41% (1333/1397).

Artefato de validação: artifacts/ci-directory-order-fix/hazforge-cli-0.0.5.tgz, 46720 bytes. SHA-256: `d38ba18a2bfbce90c73852f201cc8cea0fb2054ec2a57315215f4025bb676113`. O pacote coincide byte a byte com o artefato 0.0.5 anterior e seus arquivos coincidem com o checkout. Os artefatos anteriores foram preservados. A correção afeta somente testes/documentação, sem mudança da arquitetura ou da saída do terminal.

A cobertura é local em macOS/Node.js 24.15.0; subprocessos compilados não contribuem para a métrica do fonte. Não foi executado Windows nativamente nesta correção. O log remoto não informa explicitamente seu sistema operacional, portanto não se atribui o erro a uma plataforma específica.

`git diff --check` e a verificação dos arquivos rastreados/não rastreados com índice e objetos temporários passaram. O índice real permaneceu intacto. Arquivos alterados: tests/unit/skill-manager.test.ts, CHANGELOG.md e este relatório.


## Git e limites

Branch: feat/terminal-visual-refinement. Após a validação, o proprietário autorizou o commit local desta correção, com a mensagem `fix(tests): make skill directory assertion independent of entry order`. O push permanece a cargo do proprietário. O log fornecido demonstra a falha remota original; a correção remota ainda depende de envio e nova execução do GitHub Actions.
