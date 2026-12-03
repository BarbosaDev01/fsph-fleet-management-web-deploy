# Auditoria e integração seletiva — 02/12/2026

> Atualização de 03/12: os deployments foram verificados e a integração foi
> reapresentada em nova branch a partir do código publicado. Consulte
> [a base de staging confirmada e as divergências](base-staging-verificada-20261203.md).
> As referências e incertezas abaixo registram a situação observada em 02/12.

## Entrega e limites operacionais

A preparação está na branch `integration/upstream-sync-20261202` do repositório
`BarbosaDev01/fsph-fleet-management-web-deploy`. A referência preservada para
rollback de código é `release/staging-frontend-20261125`, commit
`44baa5e649963ac90df7851df449b37374dabb41`.

**A branch usada pelo servidor atual não foi confirmada.** A `main` remota ainda
está em `7294144`, somente com a estrutura inicial. A release foi escolhida como
referência de preparação por preservar as funcionalidades mais completas do
destino; isso não demonstra o código atualmente executado pelo servidor.
Nenhum merge em branch operacional ou deploy foi realizado.

O destino efetivamente contém frontend e patches documentais de backend, sem
aplicação Java executável. A entrega respeita essa estrutura: frontend integrado
na branch e dois patches de backend revisáveis em `docs/backend/`. A aplicação
conjunta foi validada em uma cópia local isolada. **Esses patches ainda precisam
ser incorporados ao backend real compatível antes de liberar a nova tela no
servidor.** Não há alegação de que o backend do servidor já os tenha recebido.

Nenhum arquivo de ambiente, credencial existente, configuração de banco remoto,
Dockerfile, Compose, CORS, proxy, porta, pipeline ou configuração de hospedagem foi
alterado. O arquivo `.env.integration.local` não foi carregado. Os checkouts
originais e suas alterações locais foram preservados; somente referências Git de
leitura foram atualizadas.

## Auditoria das contribuições

As matrizes registram branches, PRs abertos/fechados, SHAs, equivalência por
conteúdo, decisão e justificativa:

- [Frontend: nove referências e 17 PRs](auditoria-frontend-20261202.md).
- [Backend: 13 referências e 16 PRs, mais importação sem PR](backend/README-upstream-sync-20261202.md).
- [Destino: 12 branches, PRs, infraestrutura e modelagem Mermaid](auditoria-infraestrutura-20261202.md).

Relatórios SVO/PDF/Excel, veículos, motoristas, usuários/perfis/lotação,
solicitações/agendamento, viagens, cartões e triagem já tinham implementações
equivalentes na referência. O abastecimento do PR #7 do destino (`9bf766d`) foi
preservado. Recursos exclusivamente backend, como manutenção e equipes/escalas,
são identificados como tal nas matrizes; a existência de endpoints não significa
que uma interface correspondente tenha sido entregue nesta integração.

Protótipos com dados fictícios, a cópia de um segundo frontend no backend,
fornecedores/contratos ainda indefinidos e mudanças de hospedagem não foram
incorporados. As atualizações automáticas amplas de dependências, incluindo
TypeScript 7 e outras versões maiores, precisam de uma validação própria; o
lockfile e as versões já utilizadas foram preservados.

## Importação de frota adaptada

Origem frontend: `cardosojse/fsph-fleet-management-web`, PR #16,
`118663a85d9ff5dd2b1c8635962512113dfde36d`. Origem backend:
`cardosojse/fsph-fleet-management`,
`1da42f44a37827478ed0527c5b8e59e384a1ff0c`.

- `/importacao` utiliza o layout institucional, navegação e sessão JWT existentes,
  com carregamento sob demanda e acesso exclusivo a ADMIN, inclusive por URL.
- Modelo, upload multipart, validação, prévia, inconsistências, relatório,
  confirmação explícita e histórico usam o cliente HTTP compartilhado. O login
  secundário da contribuição original foi removido; o token da sessão é mantido.
- Alterar o arquivo descarta a validação anterior. Recusa ou falha de conexão
  exige nova validação. O sucesso atualiza os caches de frota e histórico.
- O backend reutiliza os services de veículos/motoristas e uma transação única.
  A validação é vinculada ao administrador, aos bytes exatos e à validade de uma
  hora. A confirmação revalida o estado do banco; SHA único impede repetição.
- Arquivos corrompidos, fórmulas, colunas preenchidas fora do modelo e mais de
  2.000 registros por aba são recusados. A aplicação limita o arquivo a 5 MB; o
  limite HTTP existente pode ser inferior e foi preservado.
- Importar motoristas exige usuários MOTORISTA ativos já cadastrados. A carga
  não cria contas, senhas ou alocações permanentes por setor/veículo. As abas de
  locadoras e contratos permanecem bloqueadas enquanto faltarem regras oficiais.

Artefato: [patch de importação](backend/upstream-sync-20261202-fleet-import.patch).

## Correção de alocação dinâmica e autorização de abastecimento

A auditoria identificou duas lacunas anteriores à integração: os contratos
`VehicleAssignmentQuery` e `TripVehicleAuthorization` não tinham implementação,
impedindo a consulta de veículos atribuídos; o registro de abastecimento de um
MOTORISTA não verificava a alocação do veículo enviado no POST.

O segundo patch implementa os contratos existentes a partir de rotas
PLANNED/IN_PROGRESS e viagens OPEN, excluindo veículos, motoristas e usuários
inativos. A consulta acompanha cancelamentos, conclusão e realocação. Setores
diferentes não impedem a operação, sem criar vínculo cadastral permanente. O
service de abastecimento recusa veículo não atribuído ao motorista e preserva o
fluxo dos demais perfis autorizado pelo controller. Não há migration adicional.

Artefato: [patch de alocações e autorização](backend/upstream-sync-20261202-dynamic-assignments.patch).

## Banco e aplicação dos patches

A base backend isolada é `c28a6931d973c8dec824811dd974c304cae50654`, referência
histórica compatível com o frontend. Os patches devem ser revisados e aplicados
nessa ordem: importação, alocações. Os detalhes de aplicação e compatibilidade
estão no [relatório backend](backend/README-upstream-sync-20261202.md).

As migrations V1–V30 foram preservadas. A V25 da origem já está ocupada na base
compatível; a tabela de histórico da importação usa a nova V31. Ela somente
acrescenta uma tabela com FK para usuário e unicidade de SHA; não remove ou
reescreve dados existentes nem muda permissões.

Não foi consultado o histórico Flyway do servidor. Antes da aplicação
operacional, é necessário identificar a branch/commit real de frontend e
backend, conferir as versões/checksums aplicados e verificar que V31 está livre.
Um `git apply --check` aprovado não prova compatibilidade do banco do servidor.
Rollback de código não desfaz migrations; a tabela adicional não deve ser
apagada como parte de um retorno de versão.

## Validação da preparação

Resultados desta execução, com Node **24.23.0**, JDK **21**, Maven **3.9.16** e
PostgreSQL **18** isolado:

| Verificação                             | Resultado                                                                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Regressão frontend completa             | 293 testes em 40 arquivos aprovados                                                                                          |
| Novo módulo de importação               | 10 testes em dois arquivos aprovados; coletados separadamente da regressão                                                   |
| Lint e tipos                            | Aprovados, incluindo checagem explícita dos novos arquivos E2E                                                               |
| Build frontend                          | Aprovado, incluindo bundle separado da nova tela                                                                             |
| Backend                                 | 338 testes em 69 classes aprovados, sem erros ou ignorados, considerados os resultados finais por classe                     |
| Maven/package                           | JAR gerado; `verify` do teste de migration corrigido aprovado                                                                |
| Migration e patches                     | Banco vazio e evolução V30→V31; dados/checksums anteriores preservados; patches reaplicados sequencialmente sobre base limpa |
| Configurações e migrations antigas      | Zero alterações nos arquivos operacionais ou V1–V30 nos patches; somente V31 adicionada                                      |
| Formatação dos arquivos novos/alterados | Aprovada                                                                                                                     |
| Formatação global da base               | 12 arquivos herdados já fora do padrão; preservados                                                                          |

O navegador com API/PostgreSQL reais aprovou um cenário em **18,1 s** (26,7 s
incluindo inicialização), sem interceptação de API. A responsividade foi
verificada em 390/768/1440 px, sem overflow da página, com rolagem própria das
tabelas e layout institucional preservado.

A primeira execução completa do Maven teve 337 aprovações e uma falha em uma
asserção nova do teste de migration: a consulta omitira o marcador de criação
de schema do Flyway, cuja versão é nula. A asserção foi corrigida para comparar
o histórico completo e o teste foi reexecutado com `verify`, sem alterar código
de produção. O total final acima consolida os relatórios de cada classe; não
representa uma única execução completa posterior à correção.

Os 12 arquivos com divergências de formatação herdadas são
`.github/dependabot.yml`, `.github/workflows/ci.yml`, `.prettierrc.json`,
`.vscode/extensions.json`, `.vscode/settings.json`, `pnpm-workspace.yaml`,
`src/app/App.tsx`, `src/app/providers/AppProviders.tsx`,
`src/shared/api/problem-detail.ts`, `tsconfig.app.json`, `tsconfig.json` e
`tsconfig.node.json`. Eles não foram modificados. Portanto, o gate global
`pnpm format:check` continua apontando essa pendência anterior à integração.

As evidências locais usam somente dados sintéticos e ficam na pasta ignorada
`.deploy-validation/upstream-sync/`; credenciais efêmeras não são versionadas.
O navegador verificou login real, download do modelo, recusa de planilha com
fórmula/coluna desconhecida, download das inconsistências, prévia e confirmação
de um veículo e um motorista, consulta dos registros pela API, histórico após
reload e bloqueio da repetição com 409. O JWT administrativo permaneceu o mesmo
durante a operação. Histórico sem autenticação recebeu 401; MOTORISTA recebeu
403 e acesso restrito na interface. `/vehicles/me` respondeu 200 com lista vazia,
confirmando que importar o cadastro não cria alocação permanente. Leituras de
abastecimentos, postos, veículos, motoristas, rotas e coletas SVO retornaram 200.
Não houve erro JavaScript no cenário.

Evidências visuais com dados sintéticos:
[390 px](evidencias/upstream-sync-20261202/importacao-390.png),
[768 px](evidencias/upstream-sync-20261202/importacao-768.png) e
[1440 px](evidencias/upstream-sync-20261202/importacao-1440.png).

A API e o PostgreSQL de teste foram encerrados após a validação, preservando os
arquivos locais e sem excluir dados. Nenhum serviço operacional foi tocado.

O cenário real pode ser executado com Node 24, API Spring Boot e PostgreSQL
isolados já preparados, usando:

```powershell
pnpm exec playwright test -c e2e/upstream-sync-local.config.ts
```

Essa configuração exige `local-runtime.json` e uma planilha sintética nessa
pasta ignorada; aceita apenas API HTTP em loopback. A suíte comum não carrega
credenciais nem executa esse cenário automaticamente. Nenhum teste deve apontar
para o banco ou servidor operacional.
