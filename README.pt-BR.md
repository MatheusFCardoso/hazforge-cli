# Hazforge CLI

[English](README.md)

Forge your development workflow.

O Hazforge CLI é a fundação da interface de linha de comando do ecossistema Hazforge, destinada ao gerenciamento de skills reutilizáveis para agentes de IA. A CLI e o [catálogo oficial](https://github.com/MatheusFCardoso/hazforge-skills) possuem versionamento independente.

## Status e escopo

A versão `0.0.2` implementa o Anvil Manifest sobre a fundação existente. A interface de terminal, ajuda, versão e inicialização do manifesto estão disponíveis localmente, sem release oficial publicada. Gerenciamento de skills, acesso ao registry, integrações com agentes e `anvil.lock` continuam planejados.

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

A instalação de dependências não compila a CLI; execute o build explicitamente. `npm link` é uma etapa opcional executada pelo proprietário que modifica os links globais de executáveis. Sem criar o link, utilize `npm start -- --help` ou `node dist/index.js --help`.

## Instalação do pacote compilado

Gere um pacote a partir de um clone local e instale o arquivo resultante:

```bash
git clone https://github.com/MatheusFCardoso/hazforge-cli.git
cd hazforge-cli
npm ci
npm run build
npm run pack:release
npm install -g ./artifacts/hazforge-cli-0.0.2.tgz
hazforge --version
```

O arquivo inclui o executável compilado. Sua instalação requer dependências de runtime, mas não exige compilador TypeScript ou tsdown. A instalação global altera seu prefixo npm; os testes automatizados utilizam um prefixo temporário.

A distribuição suportada utiliza um pacote pré-compilado do GitHub Releases. Ainda não existe release oficial. Depois que o proprietário publicar `v0.0.2`, o comando previsto será:

```bash
npm install -g https://github.com/MatheusFCardoso/hazforge-cli/releases/download/v0.0.2/hazforge-cli-0.0.2.tgz
```

Até a publicação, utilize o pacote local descrito acima. Baixe o arquivo e seu `.sha256` para verificar a integridade antes de instalar; consulte o [guia de releases](docs/releases.pt-BR.md) para exemplos em Linux, macOS e PowerShell. Para desinstalar:

```bash
npm uninstall -g hazforge-cli
```

A instalação direta pelo Git não é mais suportada: o controle de versão exclui `dist/`, e a instalação não executa mais `prepare`. A falha anterior de preparação Git com tsdown indisponível permanece uma limitação externa do npm cuja causa exata no projeto upstream não foi confirmada. Mensagens repetidas `TAR_ENTRY_ERROR` e de limpeza `EPERM` são diagnósticos do npm, não logs da CLI; não as suprima nem desative programas de segurança. O pacote continua privado e não deve ser publicado no NPM. Nenhuma licença foi escolhida para o projeto.

## Distribuição e releases

O GitHub Actions compila com tsdown e gera um `.tgz` versionado e um arquivo SHA-256. O mesmo pacote é testado em Ubuntu, Windows e macOS com Node.js 24 e 26. O runtime exige Node.js 24+; a matriz valida essas duas versões principais. O npm instala as dependências de runtime e ainda precisa acessar o registry; o pacote não permite instalação offline. O checksum cobre o arquivo, não os downloads das dependências.

O workflow manual **Prepare release draft** valida uma tag existente `vX.Y.Z` contra `package.json`, testa seu commit exato e cria um rascunho somente após o sucesso de todos os jobs obrigatórios. Releases existentes não são sobrescritas. A publicação do rascunho é uma ação separada do proprietário. Consulte o [guia de releases](docs/releases.pt-BR.md) para o procedimento da primeira release autorizada. A distribuição pelo NPM Registry permanece uma possibilidade futura e não foi implementada.

## Comandos disponíveis

| Execução                                   | Comportamento                                                                       |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `hazforge`                                 | Abre o menu inicial em terminal interativo; caso contrário, imprime ajuda e encerra |
| `hazforge --help`                          | Imprime as opções disponíveis                                                       |
| `hazforge --version`                       | Imprime a versão do `package.json`                                                  |
| `hazforge init`                            | Cria `anvil.json` interativamente no diretório atual                                |
| `hazforge init -y` / `hazforge init --yes` | Cria o manifesto com defaults, sem prompts                                          |
| `hazforge init --help`                     | Imprime a ajuda da inicialização                                                    |
| `hazforge --debug`                         | Executa a CLI com detalhes de diagnóstico em stderr                                 |

O menu em inglês oferece Initialize Anvil, Help, About e Exit. A inicialização bem-sucedida retorna ao menu. Help e About retornam ao menu. Exit encerra com código 0; o cancelamento do prompt encerra com código 130. Argumentos inválidos e erros inesperados utilizam código diferente de zero e stderr, sem stack trace por padrão. `--debug` habilita mensagens de diagnóstico e stacks com as causas encadeadas de falhas inesperadas; as saídas de ajuda e versão permanecem iguais. Os detalhes podem incluir caminhos locais: revise-os antes de compartilhar. Mensagens normais utilizam stdout; avisos, erros e debug utilizam stderr.

### Identidade de forja no terminal

O banner inicial interativo utiliza a fonte FIGlet **The Edge** incluída na dependência, uma borda em bronze e runas decorativas do Elder Futhark. As runas são ornamentos, não uma tradução. A paleta laranja original permanece, complementada por dourado `#FFCA79`, bronze `#BD783B` e aço `#A8A29E`. Não é necessário instalar fontes do sistema nem realizar downloads em runtime. ANSI Shadow permanece como alternativa interna de renderização.

A composição completa ocupa 57 colunas. Terminais menores recebem um título compacto com borda quando houver espaço e, depois, texto simples com quebra de linhas. A largura é consultada antes de cada prompt do menu; o cabeçalho é redesenhado quando ela muda. Clack gerencia o redimensionamento durante um prompt ativo. As cores respeitam `NO_COLOR`, inclusive quando `FORCE_COLOR` está definido. Sem stdin/stdout interativos, em CI ou com `TERM=dumb`, não há menu nem banner decorativo. As saídas de ajuda e versão continuam sem decoração.

A cobertura de glifos Unicode e suas larguras dependem do terminal e da fonte utilizada. Se blocos, runas ou bordas aparecerem incorretamente, defina `HAZFORGE_ASCII=1` para substituir o lettering e os ornamentos do banner por ASCII. Esse controle afeta a decoração do banner; Clack mantém seus próprios símbolos de prompt. `NO_COLOR` desativa cores de forma independente e não desativa Unicode. Os ambientes contemplados incluem Windows Terminal/PowerShell, macOS Terminal, terminais Linux e o terminal integrado do VS Code; a renderização dos glifos ainda requer verificação visual em cada ambiente.

```bash
# macOS / Linux
HAZFORGE_ASCII=1 hazforge
NO_COLOR=1 hazforge
```

```powershell
# PowerShell
$env:HAZFORGE_ASCII = '1'
hazforge
```

A inicialização interativa começa com `Info: Awaken your anvil`, preservando os prompts de nome, versão e descrição do projeto. Após a persistência bem-sucedida:

```text
Success: anvil.json successfully forged.
Info: Every legend begins with a single strike.
```

A segunda linha varia entre frases curtas de forja somente em terminais interativos. CI e saída redirecionada recebem exatamente a confirmação técnica, sem frases aleatórias. Operações que falharam ou foram canceladas nunca emitem mensagem de sucesso. Sequências de controle do cursor em prompts interativos são distintas de cores.

Prévia monocromática da inicialização:

```text
╔═══════════════════════════════════════════════════════╗
║                       ᚠ · ᚲ · ᚨ                       ║
║                                                       ║
║  ▄  █ ██   ▄▄▄▄▄▄   ▄████  ████▄ █▄▄▄▄   ▄▀  ▄███▄    ║
║ █   █ █ █ ▀   ▄▄▀   █▀   ▀ █   █ █  ▄▀ ▄▀    █▀   ▀   ║
║ ██▀▀█ █▄▄█ ▄▀▀   ▄▀ █▀▀    █   █ █▀▀▌  █ ▀▄  ██▄▄     ║
║ █   █ █  █ ▀▀▀▀▀▀   █      ▀████ █  █  █   █ █▄   ▄▀  ║
║    █     █           █             █    ███  ▀███▀    ║
║   ▀     █             ▀           ▀                   ║
║        ▀                                              ║
║                                                       ║
║           Forge your development workflow.            ║
║                        v0.0.2                         ║
╚═══════════════════════════════════════════════════════╝
```

## Anvil Manifest

O `anvil.json` descreve um projeto Hazforge. A versão do schema, a versão do projeto, a versão da CLI e as versões individuais das skills são independentes.

```bash
# Execute no diretório do projeto:
hazforge init
# Use defaults em scripts ou CI:
hazforge init --yes
```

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

| Campo           | Contrato                                                                               |
| --------------- | -------------------------------------------------------------------------------------- |
| `schemaVersion` | Inteiro obrigatório `1`; versões incompatíveis geram orientação                        |
| `name`          | Letras minúsculas, números e hífens; início/fim alfanuméricos; obrigatório             |
| `version`       | Versão SemVer exata do projeto; obrigatória; default `0.0.1`                           |
| `description`   | String obrigatória, vazia por padrão                                                   |
| `agents`        | Array obrigatório de strings, vazio por padrão; reservado para integrações futuras     |
| `skills`        | Objeto obrigatório que associa IDs de skills a versões SemVer exatas, vazio por padrão |

IDs de skills seguem o mesmo formato dos nomes de projetos; por exemplo, `"java-api-logging-standards": "0.1.0"`. Intervalos de versão são rejeitados. Pré-lançamentos e metadados de build válidos são aceitos. Campos desconhecidos, campos ausentes, tipos incorretos e JSON inválido são rejeitados pelo leitor/validador interno. Não existe comando público de validação.

A inicialização interativa solicita nome, versão e descrição. O nome sugerido vem do diretório atual: acentos são removidos, letras são convertidas para minúsculas, sequências incompatíveis viram hífens e hífens das extremidades são retirados. Um nome inutilizável resulta em `my-project`. `--yes` aceita esses defaults sem interação. Sem stdin/stdout interativos, em CI ou com `TERM=dumb`, a inicialização exige `--yes`; caso contrário, falha com código 1. Cancelamento encerra com código 130 e não cria arquivos.

A criação é restrita ao diretório atual e recusa qualquer entrada `anvil.json` existente, incluindo JSON inválido, diretórios e links simbólicos. Não existe `--force`. O JSON utiliza UTF-8, indentação de dois espaços e newline final. Um temporário completo e fechado é publicado por hard link exclusivo, protegendo contra criação concorrente e destinos parcialmente escritos. Filesystems sem suporte a hard links falham de forma segura. Temporários são removidos nas falhas tratadas; encerramento abrupto pode deixar um arquivo `.anvil-*.tmp`. Falhas de limpeza são reportadas, inclusive quando o manifesto já foi criado. Não há varredura automática de limpeza.

A funcionalidade não faz requisições de rede, não descobre agentes e não instala skills. Lockfiles, resolução de dependências, intervalos de versão, acesso ao registry e migrações permanecem fora desta implementação.

## Arquitetura

- `src/index.ts`: entrada do executável e tratamento final de erros.
- `src/commands`: argumentos e orquestração da interação da CLI.
- `src/ui`: identidade centralizada, banner, detecção de capacidades, prompts e logging por severidade.
- `src/metadata.ts` e `src/schemas`: metadados do pacote e validação estrita do Anvil.
- `src/domain`: contrato do manifesto, defaults e normalização do nome.
- `src/application`: caso de uso de inicialização do manifesto.
- `src/infrastructure/filesystem`: leitura e criação exclusiva do manifesto.
- `tests/unit` e `tests/integration`: testes unitários focados e testes do executável compilado.

Aplicação e domínio contêm as regras do manifesto; infraestrutura contém a integração com o filesystem. Adaptadores de agentes serão adicionados somente quando uma funcionalidade autorizada exigir. Não existem módulos de preenchimento. O domínio deve permanecer independente de bibliotecas de terminal. Não há telemetria, coleta de credenciais ou requisições de rede durante a execução.

## Desenvolvimento

```bash
npm ci
npm run build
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
npm run pack:release
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.2.tgz
```

Os scripts de teste compilam primeiro para que a integração execute um artefato atualizado. Os testes cobrem saída, consistência de versão, argumentos inválidos, interatividade, cancelamento, política de cores e banners estreitos, sem serviços externos. A cobertura mede imports do código-fonte no processo de testes; os testes do compilado em subprocessos não contribuem para a cobertura do fonte.

Antes da entrega, gere um pacote local e instale-o em prefixo temporário isolado, nunca no prefixo global do proprietário. Consulte todas as verificações em [CONTRIBUTING.md](CONTRIBUTING.md). A CI executa as verificações de qualidade em Ubuntu, macOS e Windows para pull requests e pushes em `main`, gera um único pacote e testa o mesmo arquivo com Node.js 24 e 26. A CI comum armazena artefatos do workflow sem criar releases. Os smoke tests exigem acesso ao registry, executam fora do checkout, verificam o checksum quando recebem `--artifact`, exercitam os shims instalados (PowerShell e CMD no Windows) e validam a desinstalação. Eles não compilam a aplicação. Execute `npm run build` antes de testar um pacote local.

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
