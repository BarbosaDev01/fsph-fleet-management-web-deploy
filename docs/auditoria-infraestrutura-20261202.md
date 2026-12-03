# Auditoria operacional da base de integração — 02/12/2026

> Atualização de 03/12: o usuário confirmou Vercel/Render/Neon, e os deployments
> foram consultados diretamente. Veja [a verificação operacional atual](base-staging-verificada-20261203.md).
> Este documento mantém o histórico da análise anterior à confirmação.

## Conclusão e limite da base

A branch usada pelo **servidor atual não foi confirmada**. As evidências disponíveis no repositório e nos PRs descrevem a homologação anterior em Vercel/Render. Elas não demonstram a configuração do servidor para o qual o sistema foi transferido. Nenhum serviço de hospedagem, configuração de servidor ou banco remoto foi alterado nesta auditoria.

A referência de preparação é `release/staging-frontend-20261125`, commit **`44baa5e649963ac90df7851df449b37374dabb41`**, do repositório `BarbosaDev01/fsph-fleet-management-web-deploy`. Ela preserva a versão mais completa disponível no destino e o merge de abastecimentos do PR #7. Isso é uma escolha de base para revisão, não uma declaração sobre produção. A integração deve permanecer em `integration/upstream-sync-20261202`; o merge em uma branch operacional depende da identificação dessa branch.

O rollback de código da preparação pode usar o SHA acima. Rollback de código não reverte migrations nem garante compatibilidade com o catálogo de permissões persistido.

## Evidências Git e PRs

A branch padrão informada pela API GitHub continua sendo `main`, em `7294144a71c2f7b2bba9c425442c9099da0d394f` (`inicializa infra front`). Ela tem 46 arquivos rastreados; a referência de preparação tem 334 e está 57 commits à frente. Portanto, a branch padrão não comprova a versão operacional.

Todas as 12 branches remotas do destino foram inspecionadas por árvore e histórico:

| Branch                                      | SHA curto | Relação com a referência                                                                         |
| ------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| `main`                                      | `7294144` | Ancestral; infraestrutura/frontend inicial                                                       |
| `chore/deploy-vercel`                       | `1b23451` | Ancestral; documentação/configuração legada                                                      |
| `chore/preview-integracao-telas`            | `0e87780` | Somente merge de PR #1 fora da ancestralidade; nenhum conteúdo exclusivo no diff de contribuição |
| `perf/staging-deploy-login-20261111`        | `05f0258` | Somente merge de PR #3 fora da ancestralidade; nenhum conteúdo exclusivo no diff de contribuição |
| `staging/integracao-tres-branches-20261111` | `a469962` | Ancestral                                                                                        |
| `staging/integracao-frontend-consolidada`   | `2a593ef` | Ancestral                                                                                        |
| `fix/unificacao-visual-integracao-20261116` | `9c0f8c6` | Ancestral                                                                                        |
| `integration/colega-godev28-20261118`       | `ee62b80` | Ancestral                                                                                        |
| `feat/perfis-cadastro-acessos-20261118`     | `029dd68` | Ancestral                                                                                        |
| `release/staging-frontend-20261119`         | `143a2f2` | Ancestral                                                                                        |
| `feat/api-fuel-cards-svo-20261119`          | `534defd` | Ancestral                                                                                        |
| `release/staging-frontend-20261125`         | `44baa5e` | Referência de preparação                                                                         |

A coleção REST de PRs foi consultada pelo plugin GitHub, além da busca e da consulta direta do PR #7. A busca indexada omitia esse último PR, por isso não foi usada isoladamente. Resultado:

- [PR #1](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/1): integrado em `chore/preview-integracao-telas`.
- [PR #2](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/2): aberto; documentação histórica de deploy.
- [PR #3](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/3): integrado em `perf/staging-deploy-login-20261111`.
- [PR #4](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/4): rascunho aberto contra `main`; sua branch já é ancestral da referência.
- [PR #5](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/5): integrado em `staging/integracao-frontend-consolidada`.
- [PR #6](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/6): aberto contra `main`; sua branch já é ancestral da referência.
- [PR #7](https://github.com/BarbosaDev01/fsph-fleet-management-web-deploy/pull/7): abastecimentos, integrado em `release/staging-frontend-20261125` em 27/11/2026, merge `44baa5e`; origem `GoDev28:feat/abastecimento-registro-historico`, `9bf766d0ba3c2936f929f17baedee19fd8e62152`.

O [registro de 25/11](deploy-atualizacao-20261125.md) identifica frontend `e7cf9bf` na Vercel e backend `76781d87` no Render. O backend estava em `cardosojse/fsph-fleet-management`, branch `integracao-staging-backend-20261125`, com a antiga fonte `perf/staging-deploy-login-20261111` avançada para o mesmo código. Esse documento é evidência histórica, não confirmação do novo servidor.

## Estrutura e funcionalidades preservadas

**O destino inspecionado ainda é um repositório de frontend.** Nenhuma de suas 12 branches contém arquivos Java, `pom.xml` ou migrations SQL/Flyway. A pasta `docs/backend/` contém dois patches documentais de atribuição/lotação; ela não constitui um backend executável. O README se refere a um backend externo em `../gestao-frotas`.

- `src/app`: providers, roteador, tema e composição; `src/shared`: cliente HTTP, contratos, componentes e utilitários; `src/features`: módulos por domínio.
- `openapi/gestao-frotas.json` e `src/shared/api/generated/schema.d.ts`: contrato versionado e tipos; os scripts também permitem geração por snapshot local ou OpenAPI publicado.
- `e2e/` e `src/**/*.test.*`: cenários de navegador e testes; `scripts/`: geração de contratos, verificações e runners de integração.
- Módulos reais existentes: autenticação JWT/conta, setores, usuários/perfil/lotação, motoristas/CNH, veículos/documentos/quilometragem, solicitações, transportes/viagens, permissões, cartões de combustível, triagem e coletas SVO, indicadores, relatórios/exportações e abastecimentos.
- Há também componentes, mocks e rotas demonstrativas herdados. A presença do diretório não significa integração real; manter a distinção de rotas e o bloqueio de demonstrações fora do ambiente apropriado.

## Build, inicialização e arquivos operacionais

| Arquivo ou comando            | Comportamento observado na referência                                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `package.json`                | Node `24.x`, pnpm `11.25.0`; React/TypeScript/Vite                                                        |
| `pnpm dev`                    | Vite em 5173; proxy `/api` por `VITE_API_PROXY_TARGET`, padrão `http://localhost:8081`                    |
| `pnpm build`                  | `tsc -b && vite build`; saída `dist`                                                                      |
| `pnpm preview`                | Preview em 4173                                                                                           |
| `Dockerfile`                  | Build Node 24 Alpine; frontend servido por Nginx 1.29; healthcheck `/healthz`                             |
| `compose.yaml`                | Serviço frontend; porta padrão 8082; proxy padrão para `host.docker.internal:8081`                        |
| `nginx/default.conf.template` | SPA fallback; `/api/` encaminhado a `BACKEND_UPSTREAM`; assets com cache; cabeçalhos de segurança         |
| `.github/workflows/ci.yml`    | Formatação, lint, typecheck, testes, build e Playwright em Node 24; nenhum deploy no arquivo inspecionado |
| `src/shared/config/env.ts`    | `VITE_API_URL` tem precedência sobre `VITE_API_BASE_URL`, padrão `/api`                                   |

O Dockerfile isolado usa upstream padrão na porta 8080, enquanto o Compose configura 8081. Isso já existe na base e deve ser preservado até conhecer a forma de execução do servidor. O comando de build comum não chama o verificador exclusivo da Vercel.

### Configurações possivelmente legadas

`vercel.json`, `.vercelignore`, `scripts/check-deploy-env.mjs`, documentos e evidências de Vercel/Render foram identificados e preservados. `vercel.json` declara `git.deploymentEnabled=false`, instala pnpm e exige uma origem HTTPS em `VITE_API_URL` antes do build pela plataforma. Isso não confirma a situação do novo servidor e não autoriza deploy. Não há `render.yaml` no destino inspecionado. As referências Render estão nos documentos de publicação e contratos históricos.

Arquivos de ambiente existentes, credenciais, CORS, portas, proxy, Docker/Compose e pipeline não devem ser alterados com base na infraestrutura antiga.

## Banco e referência de modelagem

Não é possível enumerar migrations já aplicadas ao servidor pelo conteúdo do destino: ele não contém migrations nem um histórico remoto de Flyway acessível nesta auditoria. O registro histórico de 25/11 relata V30 de coletas, mas isso não demonstra o schema atual. Não foi consultado banco remoto. Qualquer integração de backend deve preservar os arquivos originais, detectar colisões de versão e validar migrations em PostgreSQL isolado antes de propor aplicação operacional.

A [modelagem Mermaid fornecida](https://mermaid.ai/view/74e0ce55-ef7a-4eda-aaa1-58e5fce666c7) foi obtida por HTTP somente de leitura. O HTML identifica **Transport Management**; o recurso público `.../__data.json` expõe o código do diagrama, com atualização em `2026-11-01T18:50:05.936Z`.

O modelo contém `SECTORS`, `USERS`, `DRIVER_PROFILES`, `VEHICLES`, `VALUE_CARDS`, `TRANSPORTS`, `ROUTES`, `ROUTE_STOPS`, `OCCURRENCES`, `MAINTENANCES` e `ODOMETER_LOGS`. Usuários e veículos têm vínculo setorial; cada rota associa motorista e veículo, e suas paradas associam os transportes. O perfil de motorista não contém vínculo setorial próprio. Isso apoia alocação por atendimento, sem exigir exclusividade permanente de motorista/veículo por setor. O diagrama é uma referência histórica e não substitui a verificação das entidades e migrations mais recentes; seus três perfis e cartões `VALUE_CARDS` não devem ser usados para apagar os contratos já ampliados no sistema.

## Ferramentas locais verificadas

- JDK **21.0.12.1** disponível em `C:\Program Files\Java\jdk-21.0.12.1`; o Java padrão do PATH é 25. Definir `JAVA_HOME` apenas no processo de validação evita alteração global.
- Maven **3.9.16** disponível no cache `.m2/wrapper/dists`, confirmado com JDK 21 por `mvn.cmd --version`; `mvn` não está no PATH.
- PostgreSQL **18.4**: `psql.exe` e `initdb.exe` disponíveis em `C:\Program Files\PostgreSQL\18\bin`; não estão no PATH. A instalação permite criar uma instância de teste independente sem consultar produção.
- Docker CLI **29.8.2** instalado; daemon Linux indisponível na inspeção. Nenhum daemon/serviço foi iniciado.
- O projeto exige Node 24; o PATH local fornecido ao processo de integração usa Node 22. Não foi encontrado Node 24 nas caches comuns de fnm/nvm/Volta/pnpm ou no workspace durante esta inspeção. Validar com runtime 24 isolado.

Esta auditoria confirma disponibilidade de ferramentas e limites da base. Os resultados dos testes da integração devem ser registrados no relatório funcional correspondente; os números dos documentos antigos não são resultados da execução atual.
