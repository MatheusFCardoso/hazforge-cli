# Distribuição pré-compilada e procedimento de release

A CLI possui versionamento independente do catálogo. A versão atual do pacote é `0.0.2`; este guia não implica uma release oficial. A publicação no NPM Registry não foi implementada. Nenhuma licença foi escolhida.

## Build e inspeção local

Utilize Node.js 24 atualizado (pelo menos 24.11.0 para desenvolvimento) e npm:

```bash
npm ci
npm run build
npm pack --dry-run
npm run pack:release
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.2.tgz
```

O comando gera `artifacts/hazforge-cli-0.0.2.tgz` e seu `.tgz.sha256`. Ele não compila: um build ausente ou incompleto reprova a inspeção. Um diretório opcional pode ser informado com `npm run pack:release -- <diretório>`. O pacote contém `dist/index.js`, `package.json` e ambos os READMEs. As dependências de runtime permanecem externas e declaradas nos metadados. As declarações de dependências de desenvolvimento continuam nos metadados; seus pacotes não são distribuídos nem instalados pelo smoke test.

O shebang e a versão vêm do build e dos metadados existentes. `private: true` é preservado. Nenhum hook de preparação, empacotamento ou instalação compila a aplicação. A instalação precisa acessar o registry npm para dependências de produção, mas não exige Git, compilador TypeScript ou tsdown. `dist/`, pacotes gerados e o diretório de artefatos são ignorados pelo Git.

## Release autorizada

1. Conclua a revisão e obtenha autorização do proprietário para commits, pushes e tags. O commit revisado deve conter o workflow e os scripts da distribuição pré-compilada. Integre o workflow em `main` pelo processo autorizado; a execução manual exige sua presença na branch padrão.
2. Com autorização separada, crie e envie uma tag de versão, como `v0.0.2`, apontando para o commit revisado. A versão do `package.json` precisa corresponder exatamente. Alterações de versão e criação ou movimentação de tags exigem autorização explícita do proprietário.
3. No GitHub Actions, selecione **Prepare release draft**, escolha a branch `main` e informe a tag existente. Execuções de outras branches são ignoradas. O resolvedor fixa o commit da tag; toda a CI reutilizável utiliza esse commit.
4. As verificações de qualidade executam em Ubuntu, macOS e Windows com Node.js 24. Um job separado compila e empacota a distribuição uma vez. Seis jobs de instalação baixam os mesmos bytes e checksum, utilizando Node.js 24 e 26 nos três sistemas. Eles instalam fora do checkout, em prefixos globais temporários, testam Node e shims (CMD e PowerShell no Windows) e desinstalam. Não executam `npm ci` nem build do checkout.
5. Somente após o sucesso integral, o job final verifica novamente checksum, tag/versão e commit atual da tag remota, criando um rascunho com os dois arquivos. A permissão padrão é `contents: read`; apenas esse job recebe `contents: write`. Execuções da mesma tag são serializadas. Releases existentes, inclusive rascunhos, são rejeitadas; os assets nunca são sobrescritos.
6. Revise o rascunho, assets, SHA-256 e resultados completos da CI. A publicação pública é uma ação separada do proprietário. Atualize a documentação para indicar disponibilidade somente após a publicação.

Uma validação reprovada impede a criação do rascunho. Se o upload falhar depois da criação, inspecione o rascunho e seus assets; uma nova execução rejeitará a release existente. Não a exclua nem substitua sem autorização. Não há limpeza automática que destrua registros de release.

A CI comum de pull requests e `main` apenas armazena artefatos do workflow, sem criar releases. SHA-256 compara o pacote baixado com seu arquivo de checksum; não é uma assinatura nem um lock das dependências transitivas de runtime. O lock das dependências de desenvolvimento não garante reprodução idêntica da resolução futura de dependências de runtime.

## Verificar e instalar um pacote publicado

Após a publicação, baixe os dois assets da mesma release confiável. No diretório de download, utilize uma opção:

```bash
# Linux
sha256sum --check hazforge-cli-0.0.2.tgz.sha256
# macOS
shasum -a 256 --check hazforge-cli-0.0.2.tgz.sha256
```

```powershell
# Windows PowerShell
$expected = ((Get-Content ./hazforge-cli-0.0.2.tgz.sha256 -Raw) -split '\s+')[0]
$actual = (Get-FileHash ./hazforge-cli-0.0.2.tgz -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw 'SHA-256 mismatch' }
```

Somente após a verificação bem-sucedida:

```bash
npm install -g ./hazforge-cli-0.0.2.tgz
hazforge --version
hazforge --help
npm uninstall -g hazforge-cli
```

A instalação e a remoção utilizam o prefixo global configurado pelo usuário. Os testes automatizados usam um prefixo descartável e não modificam a instalação global do proprietário.

## Constatações e limitações

O pacote anterior possuía `prepare: npm run build`, com as ferramentas de build em dependências de desenvolvimento. Os logs fornecidos mostram tsdown indisponível durante a preparação Git do npm. A distribuição por release remove esse ciclo de compilação; a causa exata da falha upstream permanece sem confirmação. A instalação direta pelo Git não é mais suportada porque o código versionado não contém o executável compilado.

`TAR_ENTRY_ERROR`, `EPERM` e `git dep preparation failed` são diagnósticos do npm, não mensagens do Hazforge. Não há evidência de uma causa única para todos os relatos. Preserve a saída completa durante a investigação; não utilize `--force`, `--silent`, `--ignore-scripts` nem mudanças na segurança do sistema para ocultar problemas.

O lockfile identifica `esbuild@0.28.2` como dependência apenas de desenvolvimento, utilizada por tsx e ferramentas de build. Seu `postinstall` seleciona e verifica o executável da plataforma; o fallback pode baixar um binário ausente. Ele não é necessário no runtime instalado do Hazforge. Essa revisão não concede aprovação geral a scripts nem altera as políticas do npm. Revise atualizações de dependências separadamente. Um aviso de aprovação de scripts não comprova falha na instalação do runtime do Hazforge.

O sucesso em cada plataforma exige resultados reais da CI. Um teste local no macOS não valida Windows ou Linux, e configurar a matriz não comprova sua aprovação.
