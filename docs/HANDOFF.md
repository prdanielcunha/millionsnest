# Hub MillionsNest: guia de continuidade

Retrato documental de 17/12/2026. O [README](../README.md) e os documentos do produto continuam canônicos. Este guia não certifica publicação em produção nem completa lacunas sem fonte.

Para navegar entre os projetos públicos, consulte o [índice de continuidade](PROJECT_CONTINUITY_INDEX.md).

## Produto e limites
Autoridade do ecossistema para identidade, organizações, membros, RBAC, entitlements, cobrança e acesso a produtos. Frontend Vite e servidor Node; não implemente uma segunda fonte de sessão, catálogo ou cobrança em um app satélite.

## Fontes e estado
[Padrão de entrada e autenticação](ECOSYSTEM_APP_ENTRY_AUTH_STANDARD.md) · [Norma do catálogo comercial](ECOSYSTEM_COMMERCIAL_CATALOG_STANDARD.md) · [Pinterest Trial](NESTAFFILIATE_PINTEREST_TRIAL.md). Sandbox Pinterest não equivale a publicação pública aprovada.

## Próximo passo e aceite
Quando alterar um contrato, escolha um app consumidor e prove entrada direta e handoff, organização correta e negação fora do escopo. Para mudanças comerciais, valide paridade entre catálogo, checkout e entitlement; não mexa em preço real para testar.

## Como trabalhar
Leia o AGENTS, confirme a implementação e os testes do módulo e faça a menor alteração necessária. Diferencie planejado, integrado, publicado e validado no ambiente real. Não copie segredos ou dados privados para a documentação. Não altere release, cobrança ou integrações sem escopo explícito.
