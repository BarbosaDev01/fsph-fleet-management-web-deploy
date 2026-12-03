# Base efetivamente publicada de staging — 03/12/2026

## Resultado

O ambiente indicado pelo usuário permanece no frontend Vercel e backend Render,
com PostgreSQL Neon. A verificação utilizou somente consultas aos deployments,
arquivos publicados e referências Git. Nenhum merge, deploy, login funcional,
comando SQL, migration, alteração de ambiente ou conexão de banco foi executado.

| Componente      | Repositório / branch                                                                                                                             | Deployment ativo                                                                       | Commit ou identificação do código                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Frontend Vercel | Referência de código: `BarbosaDev01/fsph-fleet-management-web-deploy`, `release/staging-frontend-20261125`; o upload CLI não registra branch Git | `dpl_7cdhq1NVZKJ1zc3ZNEWEq5JESpvy`, `READY`, alias `fsph-fleet-web-staging.vercel.app` | Conteúdo equivalente a `e7cf9bfe43be99f8b93e05732ac90d36bb27015a`; SHA não registrado no deployment |
| Backend Render  | `cardosojse/fsph-fleet-management`, branch configurada `perf/staging-deploy-login-20261111`                                                      | `dep-dc3pa6lg1s2s73cajal0`, `live`                                                     | `76781d87c4d0ae589f11ed6517e9a85c80ecda9e`, confirmado pela API Render                              |

A branch de integração atual é **`integration/staging-live-sync-20261203`**,
criada a partir de `e7cf9bf`, referência documentada cujo conteúdo corresponde aos
arquivos publicados. A branch anterior `integration/upstream-sync-20261202` foi
preservada. Nenhuma branch operacional ou `main` foi modificada.

## Vercel: deployment ativo e limite da identificação Git

O alias público foi consultado diretamente, confirmando o deployment acima; ele
também é o deployment mais recente em estado `READY`.

- Projeto: `prj_1rYgCg3ttNkG1cyavfNNqExJ2XrY`, `fsph-fleet-web-staging`.
- Equipe: `team_II16KhaGXDOWMee9ptSCohpL`, `barbosas-projects-5a2b240e`.
- Criado em **25/11/2026, 23:15:10.447** e pronto às **23:15:35.082**, em
  America/Fortaleza.
- O target Vercel é `production` do projeto de staging; isso não identifica um
  ambiente institucional diferente.
- A origem registrada é `source="cli"`, com `meta={}`. Não há SHA/ref Git no
  deployment. O projeto também não aparece entre os projetos vinculados ao Git
  retornados pelo conector; nenhuma production branch foi comprovada.

Para verificar o código, os **214 arquivos enviados ao deployment** foram
comparados com os arquivos versionados. Em `e7cf9bf`, **213 correspondem byte a
byte pelo SHA-1 do conteúdo**. O único restante, `scripts/test-svo-local.ps1`,
corresponde integralmente após normalizar LF/CRLF. Não há divergência de conteúdo
nos arquivos de aplicação, dependências, build e configuração publicados.

`1f546605adf8fdd220f0c027b023f24f01bc2b77` produz a mesma correspondência: ele
adiciona somente documentação e evidências não incluídas no upload. Portanto,
**não é possível distinguir esses dois commits pelo artefato publicado**. O
[registro histórico de publicação](deploy-atualizacao-20261125.md) identifica
`e7cf9bf` como fonte, corroborado pelos arquivos. Esse SHA é a referência por
equivalência de conteúdo; não deve ser apresentado como metadado Git confirmado
pela Vercel.

## Render: branch e SHA efetivamente publicados

Consulta concluída em **03/12/2026, 12:11:09**, America/Fortaleza:

- Serviço `srv-dbn0cg0u01pc73fpooqg`, `fsph-fleet-api-staging`.
- Workspace `tea-dbkhptm7bikc73a946p0`, com identidade do serviço conferida.
- Repositório conectado: `https://github.com/cardosojse/fsph-fleet-management`.
- Branch configurada: `perf/staging-deploy-login-20261111`.
- Deploy automático: desligado (`no` / `off`). Serviço não suspenso.
- `get_deploy` confirmou o SHA `76781d87c4d0ae589f11ed6517e9a85c80ecda9e`
  no único deployment `live`.
- Deploy criado em 25/11/2026, 23:10:34, e concluído às **23:15:10.118812**,
  America/Fortaleza.
- O HEAD remoto da branch configurada continua exatamente nesse SHA.

O histórico completo, com paginação esgotada, tem 13 registros: um ativo, 11
desativados e um cancelado antigo. Não há deploy posterior, falho, em fila ou em
andamento. O `updatedAt` de 02/12 é atualização de metadados, não uma nova
publicação. O estado `live` é o informado pela plataforma; não foi realizado
teste funcional da aplicação remota nesta etapa.

## Divergências encontradas

| Comparação                                                                                     | Diferença e consequência                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend publicado equivalente `e7cf9bf` → `1f54660`                                           | Dois arquivos de documentação/evidência; sem alteração de código, scripts, dependências ou configuração                                                                                                     |
| `1f54660` → HEAD da release `44baa5e649963ac90df7851df449b37374dabb41`                         | PR #7, origem `9bf766d0ba3c2936f929f17baedee19fd8e62152`: nove arquivos e 1.226 linhas adicionadas para registro/histórico de abastecimentos, menu, rotas e acesso                                          |
| Frontend publicado → release atual                                                             | O módulo de abastecimentos ainda não está no artefato ativo. A release não pode ser tratada integralmente como versão já publicada                                                                          |
| Backend publicado `76781d87` → referência de testes `c28a6931d973c8dec824811dd974c304cae50654` | Somente `docs/deploy-atualizacao-20261125.md`, com 19 linhas; código, migrations e configurações idênticos                                                                                                  |
| Branch padrão do destino                                                                       | `main` permanece em `7294144a71c2f7b2bba9c425442c9099da0d394f`, estrutura inicial; não é referência do código publicado                                                                                     |
| Backend `main`                                                                                 | `b4cfd161f141b2ad22c5fbe0999c764fe709a626`; difere da base operacional e contém numeração de migrations incompatível com a referência de staging; não foi substituída a aplicação publicada por essa árvore |

As referências upstream consultadas na auditoria anterior continuam registradas
nas matrizes [frontend](auditoria-frontend-20261202.md) e
[backend](backend/README-upstream-sync-20261202.md). A verificação atual de HEADs
remotos confirmou os SHAs das branches operacionais acima; não presume que uma
`main` mais recente esteja implantada.

## Integração reapresentada a partir do código publicado

A nova branch parte de `e7cf9bf`, e não da `main` ou do HEAD posterior da release.
As contribuições foram reaplicadas seletivamente, sem merge:

1. Registro documental `1f54660`, sem mudança executável.
2. Abastecimentos `9bf766d`, identificado explicitamente como atualização ainda
   não publicada e já validada na preparação anterior.
3. Importação de frota adaptada, patches de backend, testes e auditoria da branch
   preparada em 02/12.

Após a reaplicação, o commit `fd414435e69fef27217764c3359f9e96ecc1a54d` tinha
**a mesma árvore completa** do commit previamente validado
`c46980b87ffb8fefd97f2982d269dff3437a6660`:
`37223192a60952ff5d300111a3b009a57384c70c`. Assim, os resultados de **303 testes
frontend, 338 backend, build e E2E real local** permanecem aplicáveis ao mesmo
conteúdo. Nesta etapa não houve mudanças funcionais adicionais nem repetição
desnecessária da suíte; as alterações posteriores são documentais.

Os dois patches de backend foram novamente aplicados, em ordem, sobre uma cópia
isolada do **commit efetivamente publicado `76781d87`**. Ambos passaram por
`git apply --check`. A comparação com o backend já testado cobriu 396 arquivos:
391 idênticos byte a byte e cinco diferentes somente em LF/CRLF, sem diferença
de conteúdo de produção, migrations ou testes. Os patches continuam sendo
artefatos de revisão no destino, que contém frontend e não uma aplicação Java
executável. Eles não foram aplicados ao backend remoto.

## Preservação e pendências antes de qualquer publicação

- Nenhuma configuração de Vercel, Render ou Neon foi alterada; não foram
  recuperados valores de variáveis ou credenciais.
- Não houve conexão SQL com o Neon, consulta do histórico Flyway remoto, alteração
  de dados ou execução de migration. A versão efetivamente aplicada no banco
  continua sem verificação independente.
- Os patches preservam as migrations históricas e acrescentam somente V31. A
  ausência histórica de V11 não foi preenchida nem houve renumeração das demais.
- Antes de publicar o backend, é necessário conferir o histórico/checksums reais
  e se V31 está livre; sem isso não se presume que o banco esteja atualizado.
- A liberação conjunta de frontend e backend e qualquer merge, deploy ou
  alteração no banco permanecem dependentes de autorização do usuário.

As limitações de formatação herdadas e os detalhes dos testes anteriores estão
no [relatório de integração de 02/12](auditoria-integracao-20261202.md). Este
documento substitui somente a incerteza anterior sobre os deployments e define
a referência operacional verificada para a preparação atual.
