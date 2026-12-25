# Evolução comercial da página institucional

Protótipo aprovado: https://www.figma.com/design/1k6av6FvwdxCU6fHtOYItQ (hero A).

## Diagnóstico

- A página anterior abria com foto e frase institucional. O sistema só aparecia dentro da demonstração.
- Faltavam dores, segurança, comparação entre planos e respostas às objeções mais comuns.
- Não havia canal de contato. Com a assinatura desligada, os planos levavam apenas à demonstração.
- Não havia canonical, Open Graph, sitemap, robots nem dados estruturados.

## Fases

| Fase | Conteúdo | Situação |
|------|----------|----------|
| P0 | Página principal, planos, contato, SEO, celular | Este ramo |
| P1 | Calculadora, eventos, UTM, progresso na demonstração | Pendente |
| P2 | Páginas por segmento e refinamentos | Pendente |

A calculadora e os links "Ver solução" do protótipo entram nas fases P1 e P2. Até lá não aparecem na página, para não haver botão sem destino.

## Arquitetura

| Arquivo | Papel |
|---------|-------|
| `src/config/commercial.ts` | URL do site, número do WhatsApp e mensagens prontas |
| `src/app/institucional/landing-content.ts` | Textos das seções, perguntas e tabela comparativa |
| `src/app/institucional/landing-sections.tsx` | Seções sem estado |
| `src/app/institucional/landing.module.css` | Layout das seções |
| `src/app/institucional/institutional-page.tsx` | Estado: menu, ciclo, demonstração, vídeo, assinatura |
| `src/app/institucional/institutional.module.css` | Botões, diálogos, planos e cadastro |
| `src/app/institucional/plan-catalog.json` | Fonte dos preços, sem alteração |
| `src/app/robots.ts`, `src/app/sitemap.ts` | Indexação |

## Contato

O contato da P0 é o WhatsApp, com mensagem pronta conforme a origem do clique. O número fica em `whatsappNumber`, em `src/config/commercial.ts`, com DDI e DDD, só dígitos. Se ficar vazio, os botões de contato somem.

| Situação | Planos | Hero | Perguntas e rodapé |
|----------|--------|------|--------------------|
| Sem número, assinatura desligada | Conhecer (abre a demonstração) | Ver planos | Sem menção a contato |
| Com número, assinatura desligada | Contratar o plano (WhatsApp) | Falar com um especialista | Com contato |
| Assinatura ligada | Assinar (checkout) | Conforme o número | Conforme o número |

O formulário de contato do protótipo precisa de um endpoint público novo no backend, com limite de requisições e regra de retenção. Não foi construído.

## SEO

- Título, descrição, canonical, Open Graph e Twitter Card em `page.tsx`.
- Dados estruturados `Organization` e `SoftwareApplication`, sem preço enquanto a venda on-line não estiver ativa.
- `sitemap.xml` lista apenas `/institucional`.
- Portal do paciente e cadastro por convite usam `noindex`.
- A raiz do domínio continua sendo o login. Mudar isso depende de decisão comercial.

## Capturas de tela

As imagens `public/institucional/tela-*.webp` vêm do próprio sistema, com dados fictícios. As de pacientes, atendimento e demonstração vêm da demonstração interativa. Os textos sem acento da agenda e do financeiro que apareciam nelas foram corrigidos.

## Medições

Mediana de três carregamentos com Playwright, em 24/12/2026. Celular: 412 px, CPU 4x mais lenta, rede de 1,6 Mbps.

| Página | Maior elemento visível (LCP) | Mudança de layout (CLS) | Falhas no axe |
|--------|------------------------------|-------------------------|---------------|
| Anterior, celular | 2,9 s | 0 | 1 (contraste) |
| Nova, celular | 1,6 s | 0 | 0 |
| Anterior, computador | 1,5 s | 0 | 1 (contraste) |
| Nova, computador | 1,1 s | 0 | 0 |

A anterior foi medida em produção e a nova em servidor local, então parte da diferença vem da distância até o servidor. Repita após publicar. O Lighthouse não foi executado porque não está instalado no projeto.

## Junção com o trabalho da Stripe

O ramo `feature/continuacao-stripe` altera `institutional-page.tsx`, o CSS e os testes. Ao juntar:

- mantenha dele o estado `availability`, os avisos de retorno, o texto do teste gratuito e o diálogo de assinatura;
- mantenha deste ramo as seções e o cabeçalho;
- leve `questions(illustrative)` e `trialQuestion` para o componente `Faq`;
- a tabela de planos e a nota de preço deste ramo substituem os textos "ilustrativos".

## Definição comercial

Definida em 25/12/2026 a partir das páginas oficiais dos concorrentes, a pedido do responsável pelo produto. Os valores são os de `SubscriptionCatalog.cs` e não mudaram.

| Plano | Mensal | Anual | Profissionais |
|-------|--------|-------|---------------|
| Essencial | R$ 99 | R$ 950,40 | 1 |
| Profissional | R$ 199 | R$ 1.910,40 | até 3 |
| Clínica | R$ 399 | R$ 3.830,40 | até 10 |

- Preço por clínica. Recepção e administração não contam no limite. Acima de 10 profissionais, proposta pela equipe.
- Sem fidelidade no mensal. O anual vale 12 meses. O acesso segue até o fim do período pago.
- Teste de 7 dias com cartão, já previsto no backend, aparece só com a venda on-line ligada.
- Suporte pelo WhatsApp comercial.

| Referência (25/12/2026) | Preço publicado |
|-------------------------|-----------------|
| [Clínica Experts](https://clinicaexperts.com.br/planos), no anual | R$ 99 (1 usuário), R$ 249 (até 3), R$ 399 (até 10) |
| [Afya iClinic](https://iclinic.com.br/precos/), por profissional | R$ 99, R$ 129, R$ 169 e R$ 299 |
| [Ninsaúde](https://www.ninsaude.com/pt-br/precos/), por agenda, 12 meses | R$ 169 (1), R$ 139 (2 a 4), R$ 119 (5 a 10) |
| [Clinicorp](https://www.clinicorp.com/planos), odontologia | R$ 159,90 e R$ 369,90 |

## Pendências

- Bloquear recursos e limite de profissionais por plano no sistema. Hoje isso é só regra comercial.
- Informar razão social e CNPJ. Redigir política de privacidade e termos de uso com revisão jurídica.
- Definir a regra de reembolso nos termos de uso.
- Escolher entre WhatsApp e formulário com endpoint próprio.

## Implantação e volta

O envio para `master` publica em produção pelo workflow. Não há variável de ambiente nem migração nova. Para voltar, reverta o commit de junção; o workflow também restaura a imagem anterior se a atualização falhar.
