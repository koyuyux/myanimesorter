# MyAnimeSorter

Aplicação web em Node.js (sem dependências externas) + HTML/CSS/JS com visual inspirado no MyAnimeList Dark Mode para sortear e organizar animes da lista **Plan to Watch**.

## Funcionalidades
* Busca apenas animes com status **Plan to Watch** que já foram lançados ou estão em lançamento (exclui `not_yet_aired`).
* Salva a lista em **cookies** no navegador para carregamento rápido ao reabrir a página.
* **Sortear Anime para Ver** com animação de roleta (~3 segundos).
* **Selecionar Maior Nota** para escolher o anime mais bem avaliado da lista (ou do filtro ativo).
* Filtro por **título**, filtro por **gênero** e **ordenação** (ordem da lista, maior nota, menor nota ou menos episódios).
* Backend proxy com headers de segurança (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`) mantendo o `MAL_CLIENT_ID` protegido no servidor.

## Como rodar localmente

1. Gere um `Client ID` gratuito no MyAnimeList: https://myanimelist.net/apiconfig
2. Copie `.env.example` para `.env` e preencha `MAL_CLIENT_ID`:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Inicie o servidor:
   ```powershell
   npm start
   ```
4. Acesse no navegador: http://localhost:3000

## Deploy (Render)
1. Crie um **Web Service** no [Render](https://render.com) conectado a este repositório.
2. Defina o **Start Command** como `node server.js`.
3. Adicione a variável de ambiente `MAL_CLIENT_ID` com o seu Client ID do MyAnimeList.
