# Nosso Bolso

Central da família: Hoje, Agenda (Google Agenda), Dinheiro, Planner e Viagens.
Site estático (GitHub Pages), sem etapa de build. Dados no Firebase Realtime Database.

## Estrutura
- `index.html`, `css/app.css`, `js/app.js`: app principal e rotas (`#/hoje`, `#/agenda`, `#/planner`, `#/viagens`, `#/dinheiro`)
- `js/store.js`: dados do app novo, no nó `nb/` do Firebase (login com Google)
- `js/rules.js`: motor de sugestões e integrações entre módulos
- `js/google.js`: Google Agenda
- `js/parse-whatsapp.js`: leitura de compromissos colados do WhatsApp
- `js/fin/bridge.js`: liga o app novo às finanças (nó `nossobolso/`)
- `financas/index.html`: app de finanças (aberto dentro da aba Dinheiro)
- `database.rules.json`: regras de acesso do Firebase (trocar os e-mails)

## Configuração (uma vez)
1. Firebase → Authentication → Sign-in method → ativar **Google**.
2. Firebase → Authentication → Settings → Authorized domains → adicionar `melothiagodf-df.github.io`.
3. Firebase → Realtime Database → Regras → colar `database.rules.json` com os e-mails de vocês dois.
4. (Agenda) Google Cloud do mesmo projeto → ativar a Google Calendar API → criar um ID do cliente OAuth "Aplicativo da Web" com origem `https://melothiagodf-df.github.io` → colar em `GOOGLE_CLIENT_ID` no `js/config.js`.

## Teste local
`python3 -m http.server` na pasta e abrir `http://localhost:8000`. Para testar sem Firebase:
no console do navegador, `localStorage.setItem('nb-local','1')` e recarregar.
