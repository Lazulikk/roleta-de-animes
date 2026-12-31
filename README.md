# Roleta de animes

Uma roleta para o clube escolher o próximo anime. O grupo pode dar a mesma chance a cada título ou aumentar as chances com votos. O mural guarda as indicações, as resenhas e o histórico de sorteios.

## Roleta e resenhas

A roleta mostra as [ilustrações dos animes](stage-art.md) ao lado das capas. Cada resenha tem um banner. Ao escolher um [personagem favorito](favorite-art.md), o retrato dele aparece no banner.

## Tier list de OP e ED

Na seção **OP & ED**, alterne entre **Aberturas** e **Encerramentos**. Cada pessoa tem duas listas independentes. Para ordenar as faixas, arraste pela alça ou toque na capa e escolha o tier e a posição. Com o cartão em foco, use Alt + ← ou Alt + → para mudar a ordem dentro do mesmo tier.

O botão **Desfazer** recupera movimentos da sessão atual. A [ordenação](lib/tier-order.ts) mantém as notas antigas na ordem do catálogo até a primeira alteração, sem exigir migração do banco.

## Executar localmente

Use Node.js 24 e npm. Na primeira execução, instale as dependências, gere a configuração do Worker e crie as tabelas locais do D1.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_clean_zodiak.sql
npm run dev
```

Abra [localhost na porta 5173](http://localhost:5173). Nas próximas vezes, basta executar `npm run dev`. A migração acima é para um banco vazio.

## Configuração do clube

Em desenvolvimento, o botão de entrada usa o perfil local do plugin Sites. Para testar a administração, crie um arquivo `.dev.vars` na raiz com `CLUB_ADMIN_EMAIL=seedy@sites.test`, reinicie o servidor, entre e crie o perfil no mural.

Em produção, use a identidade autenticada do Sites, o banco D1 em `DB` e o bucket R2 em `BUCKET`. Defina `CLUB_ADMIN_EMAIL` com o e-mail de administração e `CLUB_MEMBER_IDS` com os IDs dos perfis autorizados a girar, separados por vírgulas. Com a lista vazia, apenas a administração pode girar. Substitua o identificador de desenvolvimento em `.openai/hosting.json` pelo do seu projeto.

## Arquivos

- [club.html](club.html) e [public/](public/) contêm a interface, o catálogo, os pôsteres e os efeitos sonoros.
- [app/api/club/route.ts](app/api/club/route.ts) controla as permissões, os votos e o sorteio compartilhado.
- [db/](db/) e [drizzle/](drizzle/) definem o banco e a migração inicial.

A [planilha das 44 faixas](faixas-atualizadas.csv) contém títulos, artistas, obras, durações e dados dos vídeos. O [catálogo do aplicativo](public/data.js) associa cada faixa ao seu identificador.

O player usa o áudio salvo no R2 quando há um envio disponível. Para testar com áudio próprio localmente, salve um MP3 autorizado em `public/records/<id>.mp3` usando o campo `id` da faixa no catálogo. A pasta é ignorada pelo Git.

O repositório mantém os créditos e o catálogo de faixas. Os arquivos de músicas, os clipes, a lista privada de acesso e os dados do clube em produção ficam fora do repositório.
