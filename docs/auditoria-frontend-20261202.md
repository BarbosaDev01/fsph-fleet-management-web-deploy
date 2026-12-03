# Auditoria do frontend original — 02/12/2026

## Base e método

Destino: `BarbosaDev01/fsph-fleet-management-web-deploy`, referência preservada
`release/staging-frontend-20261125`, commit
`44baa5e649963ac90df7851df449b37374dabb41`. A branch usada pelo servidor atual não
foi confirmada. As alterações ficam em `integration/upstream-sync-20261202`, sem
merge, publicação ou deploy.

Origem: `cardosojse/fsph-fleet-management-web`. Referências atualizadas com
`git fetch origin --prune`; PRs abertos, mesclados e fechados consultados pela API
do GitHub. A comparação usou conteúdo dos arquivos, contratos e histórico de
ancestralidade. A ausência de um SHA no histórico do destino não foi tratada como
ausência da funcionalidade: relatórios e identidade visual têm adaptações próprias.
O checkout original com alterações locais foi somente lido; não foi trocada sua
branch e nenhum arquivo de trabalho original foi alterado.

## Todas as branches remotas atuais da origem

`origin/HEAD` aponta para `main`; não representa uma contribuição adicional.

| Branch                                        | SHA consultado                             | Classificação e justificativa                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`                                        | `45ea830e4941e0acd3925cdf5701b0094da9fdb8` | **Necessita adaptação.** Agrega relatórios e a importação. Não pode substituir o destino: seu router contém somente início, login e relatórios, enquanto o destino possui os módulos reais já entregues.                                                                                                                                                                                                                               |
| `fix/router`                                  | `118663a85d9ff5dd2b1c8635962512113dfde36d` | **Necessita adaptação.** Acrescenta `FleetImportPage`, teste de login e link `/importacao`, mas não registra essa rota. O formulário autentica novamente e troca o JWT global; usa `fetch` e endereço montado separadamente. A contribuição relevante foi adaptada ao transporte, sessão, layout e controle de acesso existentes.                                                                                                      |
| `feat/frontend-relatorios-pr`                 | `5236fd3e1e9babcdae50f7c31ca81360447f289b` | **Já integrada.** Equivalente ao cherry-pick `f33d3c1` e às correções `48d711a`/`e7cf9bf`. A implementação de relatórios é real. Apenas quatro arquivos do diretório diferem: testes, integração do filtro de setores e remoção do shell de autenticação duplicado.                                                                                                                                                                    |
| `feat/frontend-motoristas-veiculos`           | `c9e65481040baf5102540d3a3f54c524f65cc9ee` | **Já integrada.** SHA ancestral da base. O protótipo mantém veículos/motoristas em contexto React; as rotas operacionais do destino usam `features/registry` e endpoints reais de usuários, motoristas, CNHs, veículos e documentos. Reintroduzir o provider de demonstração nas rotas reais seria regressão.                                                                                                                          |
| `feat/cartoes-combustiveltela`                | `c670688e1d61b2ae43296bd4de38e10ec8f3e22c` | **Já integrada.** SHA ancestral da base. O original entrega interfaces e repository demonstrativo, sem adaptador real de produção. O destino acrescenta o adaptador API (`ba795e7`), paginação, filtros, vínculos, status e tema institucional (`34e0886`).                                                                                                                                                                            |
| `feat/novas-telas-usuarios`                   | `cd05622512ac244f6d40ed1ab852fa58f3369998` | **Já integrada por equivalência.** As telas originais de `5f49524` são ancestrais. O merge recente incorpora o redesign `c1898ba`, cujo tema e padrões visuais já possuem equivalente adaptado no destino (`ae576ad`/`db21d41`). Login, recuperação, diretório, cadastro e auditoria demonstrativos não substituem autenticação JWT nem administração real em `registry`.                                                              |
| `feature/tela-atendimento-svo`                | `31ede137c4f49e223965c2f10ee30122a3cc1656` | **Já integrada por equivalência funcional.** O protótipo anterior `83129bb` é ancestral. A revisão `31ede13` usa API real, mas trata SVO como solicitações genéricas `/trip-requests`, cria `use-api-session`/feedback paralelos e shell próprio. O destino já separa solicitações de viagem, triagem de óbito em `/svo/requests`, coletas e indicadores SVO com sessão e componentes compartilhados. Não se aplica a revisão literal. |
| `khyori06-patch-1`                            | `56d91ae7fcbfe1ef1d23753b5af5eacdf94202f9` | **Não apta.** Nove arquivos HTML/CSS/JS isolados em `svo.equipe.de.coleta`, `svo.gestao.frota` e `svo.painel.atendente`; não são componentes React, não entram no router autenticado e usam dados fictícios/estado local. Coletas e indicadores equivalentes reais já estão em `features/svo-orders`.                                                                                                                                  |
| `dependabot/npm_and_yarn/frontend-3ff94426c5` | `d33a7b06b2fd9e6cf583cdb409c5152866bd15d3` | **Necessita adaptação.** Altera 22 dependências, incluindo TypeScript 5→7, resolvers 6→7, jest-dom 7→8 e jsdom 30→31. O manifesto da origem não contém Inter, ícones MUI nem scripts de validação específicos do destino; copiá-lo removeria dependências e comandos entregues. Nenhuma atualização agrupada foi aplicada sem validar os majors e o conjunto usado pelo destino.                                                       |

## Todos os PRs da origem

Os estados abaixo correspondem à consulta de 02/12/2026. PR fechado sem merge não
foi presumido integrado; a decisão considera também seus arquivos e a base atual.

| PR                                                                     | Estado                                  | SHA da contribuição | Decisão                                                                                                                                                                                         |
| ---------------------------------------------------------------------- | --------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#17](https://github.com/cardosojse/fsph-fleet-management-web/pull/17) | Aberto                                  | `d33a7b0`           | **Necessita adaptação:** atualização ampla de ferramentas e dependências; manter fora desta integração funcional.                                                                               |
| [#16](https://github.com/cardosojse/fsph-fleet-management-web/pull/16) | Mesclado                                | `118663a`           | **Necessita adaptação:** importação real com rota ausente, login próprio e transporte duplicado; adaptação realizada nesta branch, condicionada ao backend correspondente.                      |
| [#15](https://github.com/cardosojse/fsph-fleet-management-web/pull/15) | Fechado                                 | `ee1fc52`           | **Não apta neste lote:** proposta antiga de 19 dependências, superada pela #17 e sem correção funcional isolada que justifique copiar seu lockfile.                                             |
| [#14](https://github.com/cardosojse/fsph-fleet-management-web/pull/14) | Mesclado                                | `5236fd3`           | **Já integrada:** relatórios, impressão, exportações e permissão adaptados em `f33d3c1`, `48d711a`, `e7cf9bf`.                                                                                  |
| [#13](https://github.com/cardosojse/fsph-fleet-management-web/pull/13) | Aberto                                  | `56d91ae`           | **Não apta:** protótipos SVO sem API, sessão ou router React.                                                                                                                                   |
| [#12](https://github.com/cardosojse/fsph-fleet-management-web/pull/12) | Fechado                                 | `ed27584`           | **Não apta neste lote:** atualização anterior de 17 dependências, superada; não contém módulos ou contratos novos.                                                                              |
| [#11](https://github.com/cardosojse/fsph-fleet-management-web/pull/11) | Mesclado em `feat/novas-telas-usuarios` | `c1898ba`           | **Já integrada por equivalência:** identidade visual incorporada pela adaptação institucional do destino; preservar shell único e telas com API.                                                |
| [#10](https://github.com/cardosojse/fsph-fleet-management-web/pull/10) | Aberto                                  | `c670688`           | **Já integrada:** telas de cartões, posteriormente conectadas à API no destino.                                                                                                                 |
| [#9](https://github.com/cardosojse/fsph-fleet-management-web/pull/9)   | Aberto                                  | `0e87780`           | **Já integrada por equivalência:** preview e módulos reais históricos já presentes em commits posteriores do destino. Não copiar novamente configurações de Vercel ou snapshots antigos de API. |
| [#8](https://github.com/cardosojse/fsph-fleet-management-web/pull/8)   | Fechado                                 | `18710d7`           | **Não apta neste lote:** 13 atualizações antigas de dependências; proposta superada.                                                                                                            |
| [#7](https://github.com/cardosojse/fsph-fleet-management-web/pull/7)   | Aberto                                  | `1b23451`           | **Já integrada:** SHA ancestral; configuração histórica Vercel, JWT e testes básicos. Arquivos legados preservados, sem executar deploy nem reconfigurar hospedagem.                            |
| [#6](https://github.com/cardosojse/fsph-fleet-management-web/pull/6)   | Fechado                                 | `e2dd5a5`           | **Não apta neste lote:** cinco atualizações antigas de dependências; proposta superada.                                                                                                         |
| [#5](https://github.com/cardosojse/fsph-fleet-management-web/pull/5)   | Aberto                                  | `c9e6548`           | **Já integrada:** telas de motoristas e veículos; produção já usa cadastros API e não o estado demonstrativo original.                                                                          |
| [#4](https://github.com/cardosojse/fsph-fleet-management-web/pull/4)   | Fechado                                 | `f69bb57`           | **Necessita adaptação:** TypeScript 5.9.3→7.0.2 reaparece na #17; exige validação do build e tipos do destino. Não aplicado.                                                                    |
| [#3](https://github.com/cardosojse/fsph-fleet-management-web/pull/3)   | Fechado                                 | `e045e0d`           | **Não apta neste lote:** somente major de `actions/checkout` no pipeline. A infraestrutura existente deve ser preservada; não há correção funcional a portar.                                   |
| [#2](https://github.com/cardosojse/fsph-fleet-management-web/pull/2)   | Fechado                                 | `63e6dc8`           | **Não apta neste lote:** somente major de `actions/setup-node` no pipeline, fora da alteração funcional autorizada de infraestrutura.                                                           |
| [#1](https://github.com/cardosojse/fsph-fleet-management-web/pull/1)   | Fechado                                 | `232f6a8`           | **Não apta neste lote:** somente major de `pnpm/action-setup` no pipeline; não aplicado.                                                                                                        |

## Funcionalidades preservadas e contratos

| Módulo                         | Evidência no destino                                                 | Compatibilidade avaliada                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Veículos, motoristas e setores | `features/registry`, documentos/CNHs, usuário vinculado ao motorista | API tipada compartilhada; mantém alocação por viagem e setor, sem vínculo permanente novo entre motorista e veículo.                                                                                                                                                                                                                                                                    |
| Usuários, perfis e permissões  | `features/registry`, `features/permissions`, `features/auth`         | Sessão JWT compartilhada, catálogo real de permissões, lotação e ações protegidas. Diretórios e resets demonstrativos não foram promovidos.                                                                                                                                                                                                                                             |
| Solicitações e viagens         | `features/requests`, `features/travel`                               | Contratos reais de análise, agendamento, transportes, rotas e viagens preservados.                                                                                                                                                                                                                                                                                                      |
| Triagem e coleta SVO           | `features/atendimento-svo`, `features/svo-orders`                    | Triagem em `/api/v1/svo/requests`; coletas e indicadores separados. Evita reconectar SVO aos endpoints de viagens genéricas da revisão original.                                                                                                                                                                                                                                        |
| Cartões                        | `features/fuel-cards/data/api-repository.ts`                         | CRUD, status e vínculo/desvínculo com veículo usam API real, paginação e filtros. Nenhum repository demonstrativo foi ativado em produção.                                                                                                                                                                                                                                              |
| Abastecimentos                 | `9bf766d` já mesclado em `44baa5e`                                   | `FuelingResponse` e `FuelingController` conferidos no backend `c28a693` e na `main` original: contratos e permissões usados pela tela coincidem. Lista retorna array; `/mine` serve ao perfil que registra; POST usa veículo, posto, data, hodômetro, litros, valor e combustível. O frontend ainda usa validação Zod porque esses endpoints não constavam no snapshot OpenAPI da base. |
| Painéis e relatórios           | `features/overview`, `features/reports`                              | Mantidos indicadores e exportações API. Os relatórios de manutenção existentes foram preservados; não foi encontrada contribuição de frontend com cadastro de manutenção completo e real para acrescentar.                                                                                                                                                                              |

Essa conferência é sobre o código versionado. Não confirma versão, migrations ou
disponibilidade de endpoints no servidor atual.

## Adaptação selecionada: importação de frota

Origem rastreável: frontend `fix/router` / PR #16 /
`118663a85d9ff5dd2b1c8635962512113dfde36d`, com o backend de importação auditado
separadamente. Arquivos novos ficam em `src/features/fleet-import`; a rota
`/importacao` é carregada sob demanda no `AppLayout`, e seu item de navegação e
todas as subrotas são reservados ao perfil `ADMIN`, coerente com `ROLE_ADMIN` no
backend. Não há segundo formulário de login nem troca de JWT pela funcionalidade.

Usa `apiRequest`, prefixo de API existente, tratamento de 401 e `ApiError` já
entregues. Tipos locais validados com Zod refletem o contrato auditado sem criar
outro cliente HTTP. Endpoints:

| Operação   | Contrato                                                                                                                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Modelo     | `GET /api/v1/fleet-imports/template`, download `.xlsx`.                                                                                                                                                                                          |
| Validação  | `POST /api/v1/fleet-imports/validate`, multipart `file`; prévia, linhas, inconsistências e `validationToken` associado ao administrador.                                                                                                         |
| Relatório  | `POST /api/v1/fleet-imports/report`, multipart `file`, download `.xlsx`.                                                                                                                                                                         |
| Efetivação | `POST /api/v1/fleet-imports/confirm`, multipart `file` e `validationToken`; exige revisão sem erros e confirmação explícita. HTTP 409 com `ImportOutcome.imported=false` é mostrado como recusa; ProblemDetail continua como erro compartilhado. |
| Histórico  | `GET /api/v1/fleet-imports`, array de até 100 cargas mais recentes, sem paginação.                                                                                                                                                               |

Selecionar outra planilha elimina a prévia e o token anteriores. Toda tentativa de
confirmação retira o token da interface; uma recusa ou falha de conexão exige nova
validação. Uma efetivação bem-sucedida limpa a seleção e invalida os caches de
dados, incluindo frota e histórico. Não há gravação durante a prévia. As abas de
locadoras e contratos continuam bloqueadas até a definição institucional dos
identificadores; não foram inventados cadastros redundantes.

O módulo depende da instalação coordenada do backend adaptado e de sua migration
incremental em ambiente adequado. A UI não demonstra que o servidor atual já
oferece esses endpoints. A validação completa, artefato backend e limitações
operacionais estão no relatório principal desta integração.

## Validação focada

Os testes do módulo exercitam acesso direto sem perfil administrador, autenticação
compartilhada, revisão e confirmação separadas, token e bytes multipart,
invalidação dos caches, inconsistências impeditivas, troca de arquivo, recusa 409,
ProblemDetail e expiração de sessão. Os testes API executam com `File`, `FormData`
e `Request` nativos no mesmo runtime Node; os testes React usam jsdom. As
verificações globais de lint, tipos, build, regressão e fluxo real pertencem à
validação consolidada da branch, e não são substituídas pelos mocks de unidade.
