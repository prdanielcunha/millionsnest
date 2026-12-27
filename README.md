# MillionsNest

NestAffiliate Pinterest Trial has an authenticated Sandbox-only OAuth broker; see [setup and security contract](docs/NESTAFFILIATE_PINTEREST_TRIAL.md). Public API publishing remains unavailable pending Standard approval.

**MillionsNest** é o hub central do ecossistema e atua como o sistema operacional da plataforma (Auth Central, Tenant Central, Billing Central, RBAC e App Launcher) para os aplicativos parceiros (ex: MusicScale).

## Visão Geral

Este repositório contém a implementação técnica da plataforma MillionsNest, oferecendo:
- Multi-tenancy obrigatório por organização (`organizationId`).
- Gestão centralizada de usuários, assinaturas, organizações e membros de equipe.
- Integração de cobrança via Stripe com webhooks locais.
- Servidor proxy Express para lidar com lógica sensível e APIs internas.
- Interface front-end escalável desenvolvida em React.

**Nota Importante:** Existe um **kit externo de sucessão** deste projeto que contém o contexto estratégico, histórico de decisões de negócio e o roadmap da plataforma. Este repositório foca puramente na autossuficiência técnica e no ambiente de desenvolvimento da plataforma base. O conhecimento de negócios e estratégia que transcende este repositório deverá ser consultado separadamente no kit externo.

## Stack Técnica

- **Framework Front-end:** React 19, React Router DOM, Vite
- **Estilização:** Tailwind CSS v4, Framer Motion, Lucide React
- **Back-end / APIs:** Express (Node.js 24.x), esbuild
- **Linguagem:** TypeScript
- **Integrações de Serviço:** Firebase (Authentication, Firestore), Stripe

## Estrutura do Repositório

- `src/` - Código-fonte do front-end e integrações do lado cliente.
  - `src/components/` - Componentes visuais.
  - `src/contexts/` - Contextos globais (ex: AuthContext, OrganizationContext).
  - `src/lib/` - Helpers e utilitários compartilhados.
  - `src/pages/` - Páginas e telas da aplicação.
  - `src/server/services/` - Serviços back-end e resolvers (ex: `EcosystemAccessResolver.ts`).
- `server.ts` - Ponto de entrada do servidor back-end Express (onde residem Webhooks do Stripe, validações e APIs seguras).
- `scripts/` - Scripts de teste e validação rigorosos da arquitetura e integrações (P0, RC, Contratos).
- `docs/` e `*.md` (Raiz) - Documentação estendida do projeto, incluindo `AGENTS.md` e `DOCUMENTACAO_COMPLETA_MILLIONSNEST_ESTADO_ATUAL.md`.

## Pré-requisitos

- Node.js (Recomendado v24.x, conforme configurado em `package.json` e no runtime da Vercel).

## Instalação

```bash
npm install
```

## Comandos Operacionais

### Desenvolvimento

Para iniciar o ambiente de desenvolvimento local (cliente e servidor):
```bash
npm run dev
```

### Build

Para criar o pacote de produção completo (Gera o build estático do Vite e um bundle do servidor no `dist/server.cjs` via esbuild):
```bash
npm run build
```

### Execução de Produção Local

Após o build concluído:
```bash
npm run start
```

### Typecheck e Lint

Para validação estática de tipos e detecção de erros via TypeScript:
```bash
npm run lint
```

### Testes

Este projeto baseia-se pesadamente em validações em nível de scripts para garantir regras de negócios e segurança rigorosas (P0). Os scripts estão em `scripts/`.
Exemplo de execução de testes manuais disponíveis:
```bash
npx tsx scripts/test_millionsnest_security_governance_p0.ts
```
*(Consulte a pasta `scripts/` para os módulos individuais de validação).*

Os testes que usam Firestore devem ser executados somente no Emulator, com um projeto `demo-*` explícito:
```bash
firebase emulators:exec --config firebase.rules-test.json --only firestore --project demo-millionsnest-invitations-p0 "npx tsx scripts/test_p0_invitation_final_certification.ts"
```

Os registros do NestFinance nos namespaces `finance*` usam leitura e gravação pelo gateway autenticado do produto. O SDK do navegador não acessa esses registros diretamente, inclusive os subdocumentos. A suíte canônica desse contrato é `tests/firestore/nestfinance_gateway_storage.test.ts`, executada no Emulator com `demo-millionsnest-finance-gateway`; ela também faz parte do gate anterior à publicação compartilhada de Rules. Essa política não altera o acesso por Admin SDK nem os namespaces dos demais produtos.

## Variáveis de Ambiente

As variáveis necessárias para rodar este projeto estão mapeadas sem seus valores secretos em `.env.example`.
As variáveis dividem-se logicamente em:

**Firebase (Client-side):**
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
...

**Stripe e Firebase Admin (Server-side & Secrets):**
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_BASE64`
...

**Precificação & Planos Musicais:**
- `STRIPE_PRODUCT_MUSICSCALE_STARTER`
... (e demais identificadores relacionados a preços e produtos).

*Lembre-se: Nunca faça commit de segredos reais, de chaves de API restritas ou de certificados. Nunca altere valores de .env para bypass sem instrução explícita.*

## Segurança e Regras Adicionais

- **Segurança e Isolamento Multi-tenant:** Todo e qualquer acesso ou modificação aos dados deve respeitar a chave hierárquica por `organizationId`. A manipulação das `capabilities` e validação do JWT são estritas; falhas aqui comprometem todo o modelo de segurança.
- Para uma análise aprofundada da estrutura atual, regras de firebase, e arquitetura de banco de dados, consulte o documento `DOCUMENTACAO_COMPLETA_MILLIONSNEST_ESTADO_ATUAL.md` disponibilizado neste repositório.

---
*Gerado por processo de auditoria técnica para continuidade, segurança e manutenção fluida do ecossistema.*

Connect session-context includes separate canonical access projections for MusicScale, NestLocal, NestFinance and NestJourney. Additional app resolver failures remain denied and do not grant access or replace billing/membership authority. Domain apps still independently authorize each data request.

NestJourney first-contact context returns `consentContract=whatsapp_explicit_v1` only for an assigned, actionable follow-up with current WhatsApp consent, no revocation/closure and matching church/congregation/source records. Global SaaS access cannot substitute for church membership/care authority; canonical church ownership remains supported. Connect rechecks this proof immediately before template dispatch. This does not activate paid templates or automatic follow-ups.

Connect agent settings at `organizations/{orgId}/connectAgentProfiles/{product}` are server-owned. Browser SDK reads, queries and writes are denied even for tenant owners and global administrators; the Connect API must revalidate Hub management authority. The canonical Rules deploy certifies this boundary before publication and tests the actual published source inside the same production-authenticated job using synthetic emulator data only. The separate Published Private Storage Rules Gate also reads/tests the actual release on production pushes to its workflow/test and supports manual production rechecks, without recompiling/publishing Rules or expanding WIF trust. This reserves storage safely; it does not activate editable agents or automations.

Subscription evaluations follow [the ecosystem seven-day no-card policy](docs/ECOSYSTEM_SEVEN_DAY_TRIAL_POLICY.md). Stripe checkout creates a paid subscription without a new free trial; existing paid contracts and legacy deadlines are preserved.

NestJourney due events have a default-OFF durable source outbox, independent IAM job and HMAC-only post-queue consent proof. See `docs/CONNECT_NESTJOURNEY_CONSENTED_OPERATOR_EVENT.md`. Neither source code nor synthetic proofs activate pastoral messaging, Push or Meta.

O calendário de aniversários do NestJourney usa o entitlement global canônico somente quando há autoridade local da igreja (proprietário ou gestor autorizado). Um papel global isolado não permite ler datas. Desativação de usuário, organização, membership ou acesso ao aplicativo continua bloqueando o calendário; gravações exigem evidência de autorização e auditoria. O contrato é certificado em `tests/firestore/nestjourney.rules.test.ts`.

## Autoridade comercial do ecossistema (leitura obrigatória)

Antes de alterar qualquer preço, serviço, plano, promoção, orçamento, checkout, vitrine ou atendimento comercial, leia [a norma comercial permanente](docs/ECOSYSTEM_COMMERCIAL_CATALOG_STANDARD.md). A MillionsNest é a autoridade central. Lumévia: editar e publicar na Central Comercial do [Hub](https://www.millionsnest.com/admin/ecosystem), não em JSON, HTML ou seed. MusicScale/NestLocal: catálogo SaaS `src/lib/pricingCatalog.ts` + Stripe efetivo; migração para o painel ainda pendente. Demais apps: confirmar contrato vigente antes de alterar. Preserve pedidos/assinaturas existentes, RBAC, multi-tenancy e release guards; não introduza tabelas paralelas. Verifique a versão publicada e a paridade dos canais após mudanças.

### Biblioteca Viva — autoridade compartilhada
O catálogo global mantém o gate de acesso existente do Hub. A publicação, os vínculos de origem e os pins de revisão das escalas são gravados somente pelos serviços autenticados do MusicScale; histórico, evidência de direitos e procedência não são disponíveis via SDK. A submissão legada exige identidade do remetente e preferência de compartilhamento vigente. O contrato está em `tests/firestore/musicscale_global_curation.rules.test.ts`. Publicar estas Rules somente após disponibilizar o cliente e os endpoints de servidor compatíveis do MusicScale (PR #703); ativação dos pins e migrações exige Rules publicadas, inventário, backup e homologação. Nenhum entitlement, assinatura ou papel global é criado ou alterado por essas regras.
