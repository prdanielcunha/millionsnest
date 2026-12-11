# Central Comercial MillionsNest — arquitetura e migração

A autoridade comercial pertence ao Hub MillionsNest, com catálogos separados por appId. O Hub atual já mantém planos de MusicScale e NestLocal em src/lib/pricingCatalog.ts, vinculados ao Stripe. Não migrar nem alterar assinaturas, checkout ou entitlements nesta etapa.

## Fundação
- O arquivo public/commercial/lumevia.json foi a proposta inicial (substituída pelo bootstrap em src/lib/commercialCatalog.ts) da Lumévia, importado dos preços aprovados na revisão d669abde378951437dc73f03367fce7d0c77b8f3. Não contém credenciais, custos internos, dados de clientes ou preços futuros. Serviços são orçados, não assinaturas Stripe.
- Valores inteiros em centavos, IDs permanentes, versão de catálogo, produtos e adicionais ativos, condições e indicação de preço anterior real. Não exibir descontos entre escopos diferentes sem informar a diferença.
- A transição de Lumévia e Connect foi validada em produção; consulte a norma vigente vinculada abaixo.

## Arquitetura final
- Hub: interface administrativa com permissões por aplicativo e função comercial; Firestore no domínio do Hub, coleção commercialCatalogs/{appId}, versões imutáveis e ponteiro de publicação. Somente backend autorizado pode alterar; transação compare-and-set, auditoria do autor, rollback por nova versão e validação de IDs e centavos.
- Endpoint público somente de leitura /api/v1/public/commercial/catalogs/:appId: projeção allowlist de produtos/adicionais ativos, versão e política; sem custos ou dados de clientes. ETag, cache curto e rejeição de respostas inválidas.
- Consumidores: vitrine e Studio da Lumévia, Connect, demais apps. Renderizar catálogo e seleção de formato dinamicamente, preservar labels e deep links; menus WhatsApp paginados conforme limites do provedor, IDs estáveis, tratar produtos inativos e menus antigos sem cobrar valor incorreto.
- Em falha de atualização: não oferecer preço possivelmente vencido; encaminhar à equipe. Orçamentos aceitos preservam snapshot, preço, versão e condições, independentemente de edição ou desativação posterior.
- Cobranças recorrentes: integração de preços com Stripe e verificação do checkout continuam obrigatórias; nenhuma alteração de catálogo deve reprecificar assinaturas existentes automaticamente.

## Ordem de entrega
1. Contrato inicial e validação isolada (este PR).
2. Serviço de catálogo e painel autenticado, testes de RBAC, Firestore, edição concorrente e histórico.
3. Integrar Lumévia e Connect ao endpoint; validar inclusão, alteração, desativação, fallback e orçamento preservado.
4. Publicação coordenada com canário e confirmação de versão de ponta a ponta; só então aposentar espelhos manuais.
5. Migrar outros aplicativos individualmente, sem modificar preços ou assinaturas sem autorização.

## Implementação candidata
O bootstrap versionado passou para `src/lib/commercialCatalog.ts`. O Hub oferece leitura pública e edição restrita a roles globais canônicos, com validação, controle de concorrência por revisão, histórico em Firestore e desativação sem exclusão. Painel em Administração do Ecossistema → Central Comercial. A autoridade de planos Stripe permanece intacta. A ativação da Lumévia e Connect e a paridade pública em produção foram confirmadas; os demais apps ainda exigem migração individual. Não divulgar o arquivo de seed como catálogo vigente.


## Norma vigente e operação diária

Leia [ECOSYSTEM_COMMERCIAL_CATALOG_STANDARD.md](ECOSYSTEM_COMMERCIAL_CATALOG_STANDARD.md). Para preços vigentes da Lumévia, use o painel do Hub, não o bootstrap. Os itens de arquitetura final acima são objetivos de evolução quando ainda não certificados, não garantias de implementação.
