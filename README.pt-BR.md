# Hazforge CLI

[English](README.md)

Forge your development workflow.

O Hazforge CLI é a fundação da interface de linha de comando do ecossistema Hazforge, destinada ao gerenciamento de skills reutilizáveis para agentes de IA. A CLI e o [catálogo oficial](https://github.com/MatheusFCardoso/hazforge-skills) possuem versionamento independente.

## Status e escopo

O CLI já oferece o Anvil Manifest, busca e consulta no registry oficial e gerenciamento de skills no projeto para OpenAI Codex: instalação, restauração, atualização, remoção e listagem.

Suporte a outros agentes, instalação global de skills e `anvil.lock` permanecem planejados.

A versão atual do pacote é `0.0.5`. Ainda não há release oficial publicada.

## Stack e requisitos

- Node.js 24 LTS e NPM. Utilize uma instalação atualizada do Node.js 24: as ferramentas de build exigem pelo menos 24.11.0. O desenvolvimento foi validado com Node.js 24.15.0 e NPM 11.12.1.
- TypeScript estrito e ESM; tsdown para build de produção e tsx para desenvolvimento.
- Commander, Clack, Chalk, Figlet, gradient-string, Zod e interpretação de YAML com `yaml`.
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
npm install -g ./artifacts/hazforge-cli-0.0.5.tgz
hazforge --version
```

O arquivo inclui o executável compilado. Sua instalação requer dependências de runtime, mas não exige compilador TypeScript ou tsdown. A instalação global altera seu prefixo npm; os testes automatizados utilizam um prefixo temporário.

A distribuição suportada utiliza um pacote pré-compilado do GitHub Releases. Ainda não existe release oficial. Depois que o proprietário publicar `v0.0.5`, o comando previsto será:

```bash
npm install -g https://github.com/MatheusFCardoso/hazforge-cli/releases/download/v0.0.5/hazforge-cli-0.0.5.tgz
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

| Execução                                          | Comportamento                                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `hazforge`                                        | Abre o menu inicial em terminal interativo; caso contrário, imprime ajuda e encerra          |
| `hazforge --help`                                 | Imprime as opções disponíveis                                                                |
| `hazforge --version`                              | Imprime a versão do `package.json`                                                           |
| `hazforge init`                                   | Cria `anvil.json` interativamente no diretório atual                                         |
| `hazforge init -y` / `hazforge init --yes`        | Cria o manifesto com defaults, sem prompts                                                   |
| `hazforge init --help`                            | Imprime a ajuda da inicialização                                                             |
| `hazforge search [term]`                          | Lista skills ou filtra identificadores por correspondência parcial sem distinguir maiúsculas |
| `hazforge info <skill[@version]>`                 | Consulta a versão mais recente ou uma versão estável exata publicada                         |
| `hazforge search --help` / `hazforge info --help` | Exibe o uso dos comandos do registry                                                         |
| `hazforge add <skill[@version]>` | Instala uma skill nova ou restaura sua versão declarada |
| `hazforge remove <skill>` | Remove uma skill declarada após verificar alterações locais |
| `hazforge update [skill]` | Atualiza uma ou todas as skills, sem downgrade |
| `hazforge install` | Restaura as versões exatas declaradas no projeto |
| `hazforge list` | Lista offline as skills e seus estados locais |
| `hazforge --debug`                                | Executa a CLI com detalhes de diagnóstico em stderr                                          |

O menu em inglês oferece Initialize Anvil, Skills, Help, About e Exit. A inicialização bem-sucedida retorna ao menu. Help e About retornam ao menu. Exit exibe `The forge rests. Your next legend awaits.` e encerra com código 0; o cancelamento do prompt encerra com código 130. Argumentos inválidos e erros inesperados utilizam código diferente de zero e stderr, sem stack trace por padrão. `--debug` habilita mensagens de diagnóstico e stacks com as causas encadeadas de falhas inesperadas; as saídas de ajuda e versão permanecem iguais. Os detalhes podem incluir caminhos locais: revise-os antes de compartilhar. Mensagens normais utilizam stdout; avisos, erros e debug utilizam stderr.

### Identidade de forja no terminal

O banner inicial interativo utiliza a fonte FIGlet **The Edge** incluída na dependência, uma borda em bronze e runas decorativas do Elder Futhark. As runas são ornamentos, não uma tradução. A paleta laranja original permanece, complementada por dourado `#FFCA79`, bronze `#BD783B` e aço `#A8A29E`. Não é necessário instalar fontes do sistema nem realizar downloads em runtime. ANSI Shadow permanece como alternativa interna de renderização.

A composição completa ocupa 57 colunas. Terminais menores recebem um título compacto com borda quando houver espaço e, depois, texto simples com quebra de linhas. A largura é consultada antes de cada prompt do menu; o cabeçalho é redesenhado quando ela muda. Clack gerencia o redimensionamento durante um prompt ativo. As cores respeitam `NO_COLOR`, inclusive quando `FORCE_COLOR` está definido. Sem stdin/stdout interativos, em CI ou com `TERM=dumb`, não há menu nem banner decorativo. As saídas de ajuda e versão continuam sem decoração.

A cobertura de glifos Unicode e suas larguras dependem do terminal e da fonte utilizada. Se blocos, runas ou bordas aparecerem incorretamente, defina `HAZFORGE_ASCII=1` para substituir o lettering do banner, as runas, as decorações dos menus e os quadros de carregamento por ASCII. Clack mantém seus próprios símbolos de prompt. `NO_COLOR` desativa cores de forma independente e não desativa Unicode. Os ambientes contemplados incluem Windows Terminal/PowerShell, macOS Terminal, terminais Linux e o terminal integrado do VS Code; a renderização dos glifos ainda requer verificação visual em cada ambiente.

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

A inicialização interativa começa com **ᛞ Awaken your anvil**, preservando os prompts de nome, versão e descrição do projeto. Após a persistência bem-sucedida:

```text
Success: anvil.json successfully forged.

ᛞ A new forge has awakened.
ᛞ Every legend begins with a single strike.
```

A frase final varia somente em terminais interativos. Mensagens temáticas usam negrito e estilos contextuais, sem prefixos de logging técnico. CI e saída redirecionada recebem exatamente a confirmação técnica, sem frases aleatórias. Operações que falharam ou foram canceladas nunca emitem mensagem de sucesso. Sequências de controle do cursor em prompts interativos são distintas de cores.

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
║                        v0.0.5                         ║
╚═══════════════════════════════════════════════════════╝
```

### Apresentação das operações

As runas dos comandos permanecem fixas durante a animação: `init` ᛞ, `search` ᚱ, `info` ᚨ, `add` ᚷ, `update` ᚲ, `remove` ᚺ, `install` ᛃ e `list` ᛗ. São associações artísticas inspiradas no Elder Futhark. Sucesso genérico usa ᚹ; erros usam ᚾ, avisos ᚦ e cancelamentos ᛁ. O modo ASCII substitui as runas por nomes de comandos e marcadores de estado.

O tema preserva as cores originais e acrescenta brasa `#DF792E`, brasa escura `#8C3018`, cinza `#78716C`, sucesso `#86C99A`, erro `#F87171`, aviso `#EAB308` e cancelamento `#93C5FD`. Rótulos e símbolos comunicam estados independentemente das cores. Mensagens temáticas complementam o logger técnico centralizado; diagnósticos e causas permanecem disponíveis com `--debug`.

As mensagens de carregamento acompanham etapas reais de registry, resolução de versão, download, validação, verificação local, publicação, persistência do manifesto e recuperação. A runa permanece fixa ao lado de um quadro atualizado a cada 100 ms; não há atrasos artificiais nem percentuais. Contadores de arquivos incluem apenas arquivos baixados e verificados pelo hash. Contadores de lote identificam a skill atual/processada em relação ao total real; alterações processadas continuam reversíveis até o limite de commit do lote. Confirmações finais aparecem somente após a conclusão da transação. Falhas parciais preservam os sucessos existentes e o código não zero, sem sucesso temático global. A confirmação do manifesto aparece somente quando uma escrita foi concluída e mantida.

```text
ᚷ ⠋ docker-best-practices: Downloading skill files... (4/19 files)
ᚷ ⠙ docker-best-practices: Engraving the Anvil Manifest...

  ✓ docker-best-practices  0.1.0  installed

  1 installed · Anvil Manifest updated.

ᚷ A new rune has been engraved into your anvil.
```

As duas primeiras linhas ilustram estados sucessivos de uma única linha de carregamento. Cancelamento interrompe a animação imediatamente; mensagens de recuperação informam apenas restaurações confirmadas. Timers/listeners são liberados e o cursor é restaurado na conclusão ou falha. A inicialização pode ser cancelada antes da publicação do manifesto; um manifesto já publicado representa uma criação concluída e é preservado. Listagens usam cabeçalhos alinhados, IDs/versões destacados e cores para estados estruturais, com registros quebrados em linhas em terminais estreitos. Execução não interativa não emite animação, reescrita do cursor ou decoração temática.

### Saída interativa

Em terminal interativo, `search`, `info` e `list` começam com um único cabeçalho no formato `<runa> <Título> · <mensagem temática>`. Tabelas, resumos e recomendações usam recuo de dois espaços. Linhas quebradas preservam a indentação, e a largura é medida em células do terminal, ignorando códigos de cor. Quando uma tabela não cabe, ela passa a registros verticais, sem truncar IDs, versões ou caminhos.

- `list` complementa cada estado textual com um símbolo: `●` Present, `○` Missing, `◇` Unmanaged e `✗` Invalid. Mostra um resumo de uma linha sem contadores zerados e a localização padrão relativa ao projeto (`Location: .agents/skills`). Uma skill fora da localização padrão aparece individualmente. Recomendações aparecem apenas quando se aplicam: `install` para skills ausentes e `search` para projeto vazio.
- `info` mostra `skill · vX.Y.Z (latest)` ou `(latest is vA.B.C)`, a descrição recuada, os metadados `Versions`/`Commit`/`Path` alinhados e uma recomendação de `add` para a versão selecionada. O commit interativo é abreviado para 12 caracteres apenas na exibição; a resolução e os downloads sempre usam a referência completa.
- `add`, `install`, `update` e `remove` mostram primeiro os resultados, depois um resumo técnico e por fim a mensagem temática. Linhas como `✓ skill  0.1.0 → 0.2.0  updated` são seguidas por um resumo como `1 updated · 1 unchanged · Anvil Manifest updated.` Contadores zerados são omitidos. O manifesto só é mencionado após uma escrita concluída e mantida. Falhas permanecem no stderr e são contadas no resumo, sem sucesso temático. A linha de carregamento é removida antes dos resultados.
- Os rótulos do logger usam cores semânticas: Info em destaque, Success verde, Warning amarelo, Error vermelho e Debug cinza.

`HAZFORGE_ASCII=1` substitui os símbolos por `[+]`, `[ ]`, `[?]`, `[!]`, `->` e `-`. `NO_COLOR` remove todas as cores.

```text
ᛗ Installed Skills · Behold the runes of your forge.

  SKILL                       VERSION  STATUS
  ──────────────────────────────────────────────
  docker-best-practices       0.1.0    ● Present
  java-api-logging-standards  0.1.0    ○ Missing

  2 declared · 1 present · 1 missing
  Location: .agents/skills

  → Run hazforge install to restore missing skills.
```

A execução não interativa mantém exatamente a saída técnica anterior, byte a byte: streams redirecionados, pipes, CI, `TERM=dumb` ou entrada que não é terminal. Caminhos absolutos, commits completos, prefixos, ordem das linhas e códigos de saída não mudam. Um teste de contrato automatizado compara a CLI compilada com a saída capturada.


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
| `agents`        | Array obrigatório de strings; instalações acrescentam `codex` e preservam outros identificadores     |
| `skills`        | Objeto obrigatório que associa IDs de skills a versões SemVer exatas, vazio por padrão |

IDs de skills seguem o mesmo formato dos nomes de projetos; por exemplo, `"java-api-logging-standards": "0.1.0"`. Intervalos de versão são rejeitados. Pré-lançamentos e metadados de build válidos são aceitos. Campos desconhecidos, campos ausentes, tipos incorretos e JSON inválido são rejeitados pelo leitor/validador interno. Não existe comando público de validação.

A inicialização interativa solicita nome, versão e descrição. O nome sugerido vem do diretório atual: acentos são removidos, letras são convertidas para minúsculas, sequências incompatíveis viram hífens e hífens das extremidades são retirados. Um nome inutilizável resulta em `my-project`. `--yes` aceita esses defaults sem interação. Sem stdin/stdout interativos, em CI ou com `TERM=dumb`, a inicialização exige `--yes`; caso contrário, falha com código 1. Cancelamento encerra com código 130 e não cria arquivos.

A criação é restrita ao diretório atual e recusa qualquer entrada `anvil.json` existente, incluindo JSON inválido, diretórios e links simbólicos. Não existe `--force`. O JSON utiliza UTF-8, indentação de dois espaços e newline final. Um temporário completo e fechado é publicado por hard link exclusivo, protegendo contra criação concorrente e destinos parcialmente escritos. Filesystems sem suporte a hard links falham de forma segura. Temporários são removidos nas falhas tratadas; encerramento abrupto pode deixar um arquivo `.anvil-*.tmp`. Falhas de limpeza são reportadas, inclusive quando o manifesto já foi criado. Não há varredura automática de limpeza.

A inicialização não faz requisições de rede nem instala skills. O gerenciamento descrito abaixo utiliza o manifesto existente. Lockfiles, dependências transitivas, intervalos de versão e migrações permanecem fora do escopo.

## Registry oficial de skills

```bash
hazforge search
hazforge search java
hazforge search logging
hazforge info java-api-logging-standards
hazforge info java-api-logging-standards@0.1.0
```

A descoberta não exige projeto nem `anvil.json`. Nunca modifica o manifesto ou grava arquivos de cache. `search` lista identificadores e versões mais recentes, ordenados pelo identificador. Uma busca sem resultados termina com código 0. `info` exibe identificador, descrição, versões mais recente e selecionada, versões disponíveis em ordem numérica decrescente, SHA completo do commit e caminho da versão no repositório. Versões exatas nunca são substituídas pela mais recente.

O endpoint público é o [JSON do registry oficial](https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/main/registry.json). É necessária conexão HTTPS com `raw.githubusercontent.com`. As requisições usam fetch nativo do Node.js, timeout de 10 segundos incluindo cabeçalhos e corpo, limite de resposta de 1 MiB e nenhuma repetição automática. Redirecionamentos inesperados são rejeitados. A primeira resposta validada com sucesso é reutilizada em memória até o processo encerrar; reinicie a CLI para atualizar. Falhas não são armazenadas, e outra operação no menu pode tentar novamente. Não há endpoint customizado, autenticação, cache persistente ou sincronização offline.

O schema v1 do registry é independente do Anvil. Aceita estritamente `schemaVersion` e `skills`; cada skill contém `id`, `path`, `latest` e um mapa `versions` não vazio, cujas entradas contêm `commit` e `path`. Campos desconhecidos e chaves JSON duplicadas são rejeitados, com limite de 64 níveis de aninhamento. IDs são slugs únicos com letras minúsculas, números e hífens simples entre segmentos. Caminhos atuais equivalem aos IDs; históricos podem diferir. Todos os caminhos representam diretórios da raiz. As versões publicadas usam somente `X.Y.Z` estável, sem sufixos de prerelease/build nem zeros iniciais. `latest` deve ser a maior versão listada. Commits contêm 40 caracteres hexadecimais minúsculos. O próprio registry não contém descrições, autores ou tags. Somente `info` consulta a descrição publicada no cabeçalho YAML de `SKILL.md`, usando o commit imutável e o caminho histórico selecionados.

O validador do catálogo verifica objetos Git, ancestralidade, arquivos das skills e imutabilidade do histórico publicado. A CLI valida o contrato recebido e exibe suas referências; não verifica o histórico Git independentemente. `search` e `info` são somente de leitura; `info` lê `SKILL.md` como texto para obter a descrição. Os comandos de gerenciamento abaixo baixam e instalam os arquivos completos.

A consulta da descrição acrescenta uma requisição HTTPS na primeira inspeção de uma versão. Cada requisição mantém timeout de 10 segundos, limite de 1 MiB, validação TLS, rejeição de redirecionamentos e cancelamento; registry e metadados têm timeouts próprios. Descrições obtidas com sucesso ficam somente em memória, por commit e caminho histórico; falhas permitem nova tentativa. O cabeçalho YAML é limitado a 16 KiB, e descrições a 8.192 caracteres. Chaves duplicadas, aliases, tags não suportadas e descrições inválidas/vazias são rejeitados. A dependência de runtime `yaml` interpreta valores entre aspas, folded e literais; Zod valida a descrição. Nenhum Markdown é renderizado ou executado. A descrição é sanitizada e quebrada em linhas para o terminal. Se os metadados estiverem indisponíveis, o comando apresenta `Description: Unavailable`, emite aviso em stderr e retorna as informações do registry com código 0. `--debug` inclui a causa. Cancelamento continua retornando 130, sem saída parcial de informações. Search nunca consulta arquivos das skills.

No menu principal, **Skills** oferece **Browse available skills**, **Search skills**, **View skill information**, **Install a new skill**, **Install project skills**, **List project skills**, **Update skills**, **Remove a skill** e **Back**. Back retorna ao menu principal. Erros operacionais mantêm o submenu disponível para outra escolha. Cancelamento encerra com código 130, inclusive durante requisições HTTP. Requisições interativas usam um indicador nativo compartilhado com runas contextuais. Ele não ativa o bloqueador de entrada animado do Clack, que encerra com código 0 no Ctrl+C na versão instalada. O Hazforge mantém o controle de cancelamento e rollback com código 130; Clack continua fornecendo os prompts. Comandos e rótulos técnicos mantêm Skills; Runes pertence somente à apresentação. As demais equivalências temáticas são Agents / Master Smiths, Manifest / Anvil, Project / Forge e Developer / Master of the Forge. Tipografia, bordas, runas, paleta, layout responsivo, fallback ASCII e política de cores existentes permanecem preservados.

CI e saída redirecionada recebem resultados técnicos sem prompts ou decoração. Falhas de rede/DNS, timeout, HTTP 403/404/429/5xx, respostas excessivas, JSON/schema inválido, skills desconhecidas e versões indisponíveis geram erros acionáveis em stderr e código não zero. `--debug` preserva causas para diagnóstico; a execução normal omite stacks. Sequências de controle do terminal são removidas da entrada interpolada e dos diagnósticos. Resultados normais usam stdout.

Exemplo de saída técnica (as versões dependem do catálogo atual):

```text
Skills

  java-api-logging-standards    v0.1.0

1 skill found.
```

O gerenciamento local está descrito a seguir. Ranges de versão, configuração de agentes e lockfiles permanecem fora do escopo.

## Gerenciamento local de skills

Execute os comandos no diretório que contém `anvil.json`; não há busca em diretórios ancestrais nem inicialização automática. Todos os comandos oferecem `--help`. O suporte exclusivo ao Codex consiste em disponibilizar arquivos em `.agents/skills/<id>/`; não exige autenticação, instalação do Codex, API, SDK ou execução de agente.

```bash
hazforge init --yes
hazforge add java-api-logging-standards
hazforge add docker-best-practices@0.1.0
hazforge list
hazforge update java-api-logging-standards
hazforge update
hazforge install
hazforge remove docker-best-practices
```

`add` instala `latest` para dependências novas. Para uma skill já declarada, `add <skill>` respeita a versão fixada: informa se presente ou restaura se o diretório estiver ausente. Uma versão explícita diferente exige `update`, que aceita somente versões superiores disponíveis como `latest`. `install` restaura versões exatas e verifica o conteúdo das presentes, sem substituí-lo. Uma instalação ausente em `update` exige `install`. Manifestos sem dependências encerram `install` e `update` com sucesso, sem rede.

Instalações acrescentam `codex` a `agents` sem duplicação, preservando outros agentes e os demais campos. Remoção não retira `codex`. As versões do projeto, schema e CLI não são alteradas pelo gerenciamento. O schema Anvil permanece em 1: continua aceitando SemVer exato, enquanto o Registry v1 publica apenas versões estáveis `X.Y.Z`. Uma dependência sem versão publicada não é substituída silenciosamente.

`list` exibe identificador, versão declarada, caminho e `Present`, `Missing`, `Unmanaged` ou `Invalid`. `Present` confirma a presença estrutural do diretório e de `SKILL.md`; não comprova a versão real ou integridade criptográfica. Entradas inseguras são `Invalid` e não são seguidas. A listagem não consulta a rede nem modifica o manifesto.

### Download e proteção de arquivos

Uma operação utiliza um snapshot do registry em memória. Cada ação de gerenciamento do menu obtém um snapshot novo e o reutiliza na revisão e execução; a descoberta mantém o snapshot da sessão descrito acima. As árvores Git são consultadas em `api.github.com` pelo commit imutável publicado; os arquivos usam `raw.githubusercontent.com/<repositório>/<commit>/<caminho-histórico>/...`. Apenas os arquivos da skill são baixados. Binários, subdiretórios, `agents/openai.yaml` e permissões executáveis publicadas onde suportadas são preservados. Scripts e instruções nunca são executados.

Não há autenticação, Git externo, extrator de arquivos ou novas dependências. A API pública do GitHub tem limite sem autenticação por IP; erros 403/429 orientam nova tentativa posterior. HTTPS mantém TLS e rejeita redirects. Os limites internos são 10 segundos por requisição, cinco minutos por download de skill, quatro downloads simultâneos, árvore de 8 MiB, 1.000 arquivos/2.000 entradas, 8 MiB por arquivo e 32 MiB por skill. Árvores truncadas, links, submódulos, entradas especiais, paths inseguros, colisões por caixa/Unicode e nomes incompatíveis com Windows são rejeitados.

O manifesto é a fonte das dependências gerenciadas. Um diretório existente sem declaração causa conflito, sem adoção automática. Antes de remover ou substituir uma instalação, Hazforge compara estrutura, tamanhos, hashes dos blobs Git e executabilidade onde suportada com a árvore do commit declarado. Arquivos modificados, adicionais, ausentes ou vinculados e diretórios inesperados bloqueiam a operação. Não há `--force`. Remoção com diretório presente precisa de rede para verificar segurança; se o diretório estiver ausente, a declaração pode ser removida offline.

### Consistência, cancelamento e recuperação

O diretório temporário `.anvil-operation` impede mutações simultâneas do Hazforge e contém staging, backups e manifestos de recuperação. Não é `anvil.lock` nem cache. O projeto e o destino devem usar o mesmo filesystem e permitir hard links. Arquivos completos são publicados exclusivamente, com `SKILL.md` por último; o manifesto utiliza substituição atômica de um temporário completo. JSON atualizado usa dois espaços e newline final. Alterações externas no manifesto ou destinos são verificadas antes da aplicação.

Falhas comuns revertem a skill em andamento; sucessos anteriores em lote podem permanecer, com resumo e código 1 se houver falhas. Ctrl+C reverte todas as mudanças do lote antes do limite final de commit, limpa os recursos próprios e retorna 130. Depois desse limite, o lote já está concluído. Prompts e confirmação existem apenas no menu; comandos explícitos não pedem confirmação. Sucessos são apresentados após a conclusão; em CI e pipes, a saída contém somente informação técnica. Falhas de rollback são reportadas com código não zero e instruções de recuperação.

Não existe atomicidade global entre diretórios e manifesto nem proteção absoluta contra outro programa modificando os caminhos durante a operação. SIGKILL, falhas do sistema e quedas de energia podem deixar backups, manifesto temporário ou arquivos em transição. Resíduos bloqueiam novas operações e não são removidos automaticamente. Para recuperar: confirme que nenhuma operação está ativa; preserve uma cópia dos arquivos atuais e de `.anvil-operation`; revise `original-anvil.json`, `change-*/previous-anvil.json` e `change-*/backup`; restaure os pares de conteúdo/versão necessários sem sobrescrever alterações externas; remova o resíduo somente após conferir a consistência e execute `hazforge list`. Não apague backups desconhecidos para contornar o bloqueio.

Abra uma nova sessão do Codex no projeto após instalar e confira a descoberta e seleção explícita da skill, por exemplo `$java-api-logging-standards`. Hazforge não executa Codex nem concede permissões adicionais. Instalação global de skills, outros agentes, `.hazforge`, cache persistente, adoção, downgrades explícitos e `anvil.lock` não são implementados.

## Arquitetura

- `src/index.ts`: entrada do executável e tratamento final de erros.
- `src/commands`: argumentos e orquestração da interação da CLI.
- `src/ui`: identidade centralizada, banner, detecção de capacidades, prompts e logging por severidade.
- `src/metadata.ts` e `src/schemas`: metadados do pacote e validação estrita de manifesto, registry, caminhos de skills, árvores e frontmatter.
- `src/domain`: contratos de manifesto, registry e skills, defaults, normalização do nome do projeto, comparação de versões estáveis, estados de skills e erros identificáveis.
- `src/application`: inicialização do manifesto, descoberta no registry e casos de uso compartilhados de add/install/update/remove/list.
- `src/infrastructure/filesystem`: persistência do manifesto, inspeção local segura de skills e transações de filesystem.
- `src/infrastructure/registry`: configuração HTTP centralizada, consulta limitada e reutilização na sessão.
- `src/infrastructure/skills`: consulta de árvores Git imutáveis, download completo de skills e verificação de conteúdo.
- `tests/unit` e `tests/integration`: testes unitários focados e testes do executável compilado.

Aplicação e domínio contêm as regras do manifesto, descoberta e gerenciamento; infraestrutura contém HTTP, download, inspeção local e transações de filesystem. Adaptadores de agentes serão adicionados somente quando uma funcionalidade autorizada exigir. Não existem módulos de preenchimento. O domínio deve permanecer independente de bibliotecas de terminal. Não há telemetria nem coleta de credenciais. Descoberta e gerenciamento consultam a rede quando necessário; `list` funciona offline. O destino Codex é centralizado, sem adaptadores genéricos de agentes.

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
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.5.tgz
```

Os scripts de teste compilam primeiro para que a integração execute um artefato atualizado. Os testes cobrem saída, consistência de versão, argumentos inválidos, interatividade, cancelamento, política de cores e banners estreitos, sem serviços externos. A cobertura mede imports do código-fonte no processo de testes; os testes do compilado em subprocessos não contribuem para a cobertura do fonte.

Antes da entrega, gere um pacote local e instale-o em prefixo temporário isolado, nunca no prefixo global do proprietário. Consulte todas as verificações em [CONTRIBUTING.md](CONTRIBUTING.md). A CI executa as verificações de qualidade em Ubuntu, macOS e Windows para pull requests e pushes em `main`, gera um único pacote e testa o mesmo arquivo com Node.js 24 e 26. A CI comum armazena artefatos do workflow sem criar releases. Os smoke tests exigem acesso ao registry, executam fora do checkout, verificam o checksum quando recebem `--artifact`, exercitam os shims instalados (PowerShell e CMD no Windows) e validam a desinstalação. Eles não compilam a aplicação. Execute `npm run build` antes de testar um pacote local.

## Roadmap

Versões previstas e estado da implementação são informações independentes; esta tabela não representa releases publicadas. As versões futuras podem mudar.

| Referência de versão | Etapa                | Estado local                         |
| -------------------- | -------------------- | ------------------------------------ |
| `0.0.1`              | Foundation           | Implementado                         |
| `0.0.2`              | Anvil Manifest       | Implementado                         |
| `0.0.3`              | Registry Integration | Implementado                         |
| `0.0.4`              | Skill Manager        | Implementado                        |
| `0.0.5`              | Terminal Visual Refinement | Implementado; versão atual do pacote |
| `0.1.0` (prevista)   | First Public Release | Planejado                            |

## Contribuição

Leia [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) e [SECURITY.md](SECURITY.md). As alterações ficam locais para revisão; commits, pushes, merges, tags, releases e publicação exigem autorização explícita.
