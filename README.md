# MAL Plan to Watch — Sorteador

Aplicação web simples (Node.js sem dependências externas + HTML/CSS/JS) que:
1. Busca a lista **Plan to Watch** de um usuário público do MyAnimeList via API v2.
2. Salva o usuário e a lista em **cookies** no navegador (divididos em chunks para suportar listas maiores).
3. Exibe o usuário e os animes com capa, nota média do MAL e número de episódios.
4. Permite **sortear um anime aleatório** ou **selecionar o anime com maior nota**.

## Como rodar

1. Gere um `Client ID` gratuito no MyAnimeList: https://myanimelist.net/apiconfig
2. Copie `.env.example` para `.env` e preencha `MAL_CLIENT_ID` (ou informe diretamente no campo da tela):
   ```powershell
   Copy-Item .env.example .env
   ```
3. Inicie o servidor:
   ```powershell
   node server.js
   ```
4. Acesse no navegador: http://localhost:3000
