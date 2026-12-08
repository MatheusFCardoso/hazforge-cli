# Hazforge CLI

[English](README.md)

Forge your development workflow.

O Hazforge CLI é a fundação da interface de linha de comando do ecossistema Hazforge, destinada ao gerenciamento de skills reutilizáveis para agentes de IA. A CLI e o [catálogo oficial](https://github.com/MatheusFCardoso/hazforge-skills) possuem versionamento independente.

## Status e escopo

A versão `0.0.1` é uma fundação local em revisão, sem release oficial. Estão disponíveis apenas a interface inicial de terminal, ajuda e versão. Gerenciamento de skills, acesso ao registry, integrações com agentes, `anvil.json` e `anvil.lock` estão planejados e não foram implementados.

## Stack e requisitos

- Node.js 24 LTS e NPM. Utilize uma instalação atualizada do Node.js 24: as ferramentas de build exigem pelo menos 24.11.0. O desenvolvimento foi validado com Node.js 24.15.0 e NPM 11.12.1.
- TypeScript estrito e ESM; tsdown para build de produção e tsx para desenvolvimento.
- Commander, Clack, Chalk, Figlet, gradient-string e Zod.
- Vitest com cobertura V8, ESLint com typescript-eslint, Prettier, EditorConfig e GitHub Actions.

O proprietário autorizou tsdown no lugar de tsup porque [tsup não possui mais manutenção ativa](https://github.com/egoist/tsup#readme). As versões exatas das dependências estão em `package.json` e `package-lock.json`.

## Instalação local

No diretório deste repositório, execute:

```bash
npm install
npm run build
npm link
hazforge --help
```

`npm install` também compila por meio de `prepare`. `npm link` é uma etapa opcional executada pelo proprietário que modifica os links globais de executáveis. Sem criar o link, utilize `npm start -- --help` ou `node dist/index.js --help`.

## Instalação do pacote compilado

Gere um pacote a partir de um clone local e instale o arquivo resultante:

```bash
git clone https://github.com/MatheusFCardoso/hazforge-cli.git
cd hazforge-cli
npm ci
npm pack
npm install -g ./hazforge-cli-0.0.1.tgz
hazforge --version
```

O arquivo inclui o executável compilado. Sua instalação requer dependências de runtime, mas não exige compilador TypeScript ou tsdown. A instalação global altera seu prefixo npm; os testes automatizados utilizam um prefixo temporário.

A instalação direta pelo Git continua disponível por meio de `prepare`:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli
```

Algumas versões do npm falham ao preparar dependências Git globais, deixando as ferramentas de build indisponíveis mesmo com `--include=dev` ([npm/cli#8440](https://github.com/npm/cli/issues/8440)). Nesse caso, utilize o fluxo do pacote compilado. Mensagens repetidas `TAR_ENTRY_ERROR` e de limpeza `EPERM` são diagnósticos do npm, não logs da CLI; não as suprima nem desative programas de segurança. O pacote continua privado e não deve ser publicado no NPM. Nenhuma licença foi escolhida para o projeto.

## Comandos disponíveis

| Execução             | Comportamento                                                                       |
| -------------------- | ----------------------------------------------------------------------------------- |
| `hazforge`           | Abre o menu inicial em terminal interativo; caso contrário, imprime ajuda e encerra |
| `hazforge --help`    | Imprime as opções disponíveis                                                       |
| `hazforge --version` | Imprime a versão do `package.json`                                                  |
| `hazforge --debug`   | Executa a CLI com detalhes de diagnóstico em stderr                                 |

O menu em inglês oferece Help, About e Exit. Help e About retornam ao menu. Exit encerra com código 0; o cancelamento do prompt encerra com código 130. Argumentos inválidos e erros inesperados utilizam código diferente de zero e stderr, sem stack trace por padrão. `--debug` habilita mensagens de diagnóstico e stacks com as causas encadeadas de falhas inesperadas; as saídas de ajuda e versão permanecem iguais. Os detalhes podem incluir caminhos locais: revise-os antes de compartilhar. Mensagens normais utilizam stdout; avisos, erros e debug utilizam stderr.

O banner utiliza ANSI Shadow e a paleta da forja: primary `#FF4500`, secondary `#FF8C00`, accent `#FFB347`, dark `#141414`. Terminais estreitos exibem o nome compacto. A largura é consultada a cada renderização do banner; Clack gerencia o redimensionamento do prompt. As cores respeitam `NO_COLOR` e a capacidade do terminal. Sem stdin e stdout interativos, em CI ou com `TERM=dumb`, nenhum menu ou banner é exibido. Sequências de controle do cursor em prompts interativos são distintas de cores.

## Arquitetura

- `src/index.ts`: entrada do executável e tratamento final de erros.
- `src/commands`: argumentos e orquestração da interação da CLI.
- `src/ui`: identidade centralizada, banner, detecção de capacidades, prompts e logging por severidade.
- `src/metadata.ts` e `src/schemas`: leitura e validação dos metadados do pacote.
- `tests/unit` e `tests/integration`: testes unitários focados e testes do executável compilado.

Aplicação e domínio receberão as futuras regras de negócio; infraestrutura e adaptadores específicos receberão integrações externas. Não existem módulos de preenchimento nessas camadas. O domínio deve permanecer independente de bibliotecas de terminal. Não há telemetria, coleta de credenciais ou requisições de rede durante a execução.

## Desenvolvimento

```bash
npm ci
npm run dev -- --help
npm run start -- --version
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Utilize `npm run format` e `npm run lint:fix` para aplicar correções suportadas. O build fica em `dist/`, ignorado pelo Git. O pacote contém o build, os metadados e os READMEs incluídos automaticamente pelo NPM.

## Testes e validação do pacote

```bash
npm run test
npm run test:watch
npm run test:coverage
node dist/index.js --help
node dist/index.js --version
npm pack --dry-run
npm run test:installation
npm run test:installation -- --git
```

Os scripts de teste compilam primeiro para que a integração execute um artefato atualizado. Os testes cobrem saída, consistência de versão, argumentos inválidos, interatividade, cancelamento, política de cores e banners estreitos, sem serviços externos. A cobertura mede imports do código-fonte no processo de testes; os testes do compilado em subprocessos não contribuem para a cobertura do fonte.

Antes da entrega, gere também um pacote local e instale-o em prefixo temporário isolado, nunca no prefixo global do proprietário. Consulte todas as verificações em [CONTRIBUTING.md](CONTRIBUTING.md). A CI executa em Ubuntu, macOS e Windows para pull requests e pushes em `main`, sem publicação. Os smoke tests de instalação exigem acesso ao registry, validam o arquivo em um prefixo global isolado e exercitam os shims instalados (PowerShell e CMD no Windows). O teste Git utiliza a revisão commitada do checkout, informa explicitamente a limitação conhecida de preparação do npm 11 e falha para outros erros. Alterações sem commit são cobertas pelo teste do pacote.

## Roadmap

As versões são referências de planejamento e podem mudar:

| Versão prevista | Etapa planejada      |
| --------------- | -------------------- |
| `0.0.1`         | Foundation           |
| `0.0.2`         | Anvil Manifest       |
| `0.0.3`         | Registry Integration |
| `0.0.4`         | Skill Manager        |
| `0.1.0`         | First Public Release |

## Contribuição

Leia [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) e [SECURITY.md](SECURITY.md). As alterações ficam locais para revisão; commits, pushes, merges, tags, releases e publicação exigem autorização explícita.
