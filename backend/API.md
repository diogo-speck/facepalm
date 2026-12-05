# FacePalm Game — Contrato da API (backend)

> **Status:** contrato apenas — o backend ainda não existe.
> `backend/` no repo hoje só tem `.gitkeep`. A versão web em `web/`
> funciona sem backend: `app.js` tenta `fetch` e cai para o save
> local (`localStorage`) quando não há backend. Quando o Spring Boot
> existir, basta apontar `API_BASE` em `web/app.js` para ele.

Fonte: `docs/ideas.md` e `README.md` (tech: Spring Boot + PostgreSQL).

## Base

- Base URL (sugerida, dev): `http://localhost:8080`
- Formato: JSON (`Content-Type: application/json`)
- Auth: a definir na implementação (o login original do Android usa
  Usuário/Senha; o `POST /login` abaixo é o ponto de partida).

## Endpoints (os 8 da `ideas.md`)

| Método | Caminho | Descrição |
| --- | --- | --- |
| POST | `/login` | Autentica jogador existente |
| POST | `/register` | Cria jogador |
| GET | `/player` | Busca jogador (`?id=...`) |
| PUT | `/player` | Atualiza jogador |
| GET | `/shop` | Lista itens da loja |
| POST | `/buy` | Compra item |
| GET | `/ranking` | Ranking global |
| POST | `/save` | Salva progresso do jogador |

### POST /login

```json
// request
{ "nome": "diogo", "senha": "****" }
// response 200
{ "id": "uuid-ou-1", "nome": "diogo", "ouro": 0, "nivel": 1, "cliques": 0, "moedas": 0 }
```

### POST /register

```json
// request
{ "nome": "diogo", "senha": "****" }
// response 201 — mesmo corpo de Player do /login
```

### GET /player?id=1

```json
// response 200
{ "id": "1", "nome": "diogo", "ouro": 120, "nivel": 2, "cliques": 150, "moedas": 120 }
```

### PUT /player

```json
// request — corpo completo do Player
{ "id": "1", "nome": "diogo", "ouro": 120, "nivel": 2, "cliques": 150, "moedas": 120 }
// response 200 — Player atualizado
```

### GET /shop

```json
// response 200
[
  { "id": "dedo",       "nome": "Dedo Treinado",    "preco": 50,  "bonus": "+1 por clique" },
  { "id": "mult",       "nome": "Multiplicador ×2", "preco": 200, "bonus": "x2 ganhos" },
  { "id": "sensor",     "nome": "Sensor Plus",      "preco": 150, "bonus": "+2 shake, +5 facepalm" },
  { "id": "superShake", "nome": "Super Shake",      "preco": 300, "bonus": "+5 shake" },
  { "id": "auto",       "nome": "Toque Automático", "preco": 500, "bonus": "+1 toque/s" },
  { "id": "turbo",      "nome": "Bônus Turbo",      "preco": 200, "bonus": "ganhos x2 por 60s" }
]
```

> Nota: na web, o preço **escalona por nível**
> (`floor(base × escala^n)` — ver `web/README.md`). O backend pode
> devolver o preço base e o nível atual do jogador, e o front calcula
> o preço corrente; ou devolver o preço corrente já calculado.

### POST /buy

```json
// request
{ "playerId": "1", "itemId": "dedo" }
// response 200
{ "ok": true, "player": { "id": "1", "nome": "diogo", "ouro": 70, "nivel": 2, "cliques": 150, "moedas": 70 }, "item": { "id": "dedo", "nivel": 1 } }
// response 400 — moedas insuficientes / item inexistente
{ "ok": false, "error": "moedas insuficientes" }
```

### GET /ranking

```json
// response 200 — ordenado por cliques desc
[
  { "nome": "diogo", "cliques": 150, "nivel": 2 },
  { "nome": "ana",   "cliques": 90,  "nivel": 1 }
]
```

### POST /save

```json
// request — snapshot do progresso (mesmo corpo do Player, + campos livres)
{ "id": "1", "nome": "diogo", "ouro": 120, "nivel": 2, "cliques": 150, "moedas": 120 }
// response 200
{ "ok": true }
```

## Modelo de dados (PostgreSQL — da `ideas.md`)

### Player

| Campo | Tipo | Notas |
| --- | --- | --- |
| id | serial / uuid PK | |
| nome | varchar | único |
| ouro | int | = moedas gastáveis (na web, `coins`) |
| nivel | int | `floor(cliques/100)+1` |
| cliques | bigint | total acumulado (nunca diminui) |
| moedas | int | espelho de `ouro` na spec original |

Campos que a web já usa localmente e o backend deve persistir
quando for implementado (podem ir numa coluna `save_json` / tabela
própria, sem quebrar o modelo acima): cristais, níveis da loja
(`dedo`, `mult`, `sensor`, `superShake`, `auto`, `turbo`),
missões do dia, conquistas desbloqueadas, temas comprados/ativo,
`turboUntil`.

### ShopItem

| Campo | Tipo | Notas |
| --- | --- | --- |
| id | varchar PK | `dedo`, `mult`, `sensor`, `superShake`, `auto`, `turbo` |
| nome | varchar | |
| preco | int | preço base (o front escalona por nível) |
| bonus | varchar | descrição do efeito |

### Inventory

| Campo | Tipo |
| --- | --- |
| player_id | FK → Player.id |
| item_id | FK → ShopItem.id |
| nivel | int (nível comprado do item) |

PK composta `(player_id, item_id)`.

### Achievements

| Campo | Tipo |
| --- | --- |
| id | varchar PK |
| titulo | varchar |
| descricao | varchar |

Desbloqueio por jogador: tabela `PlayerAchievement`
(`player_id`, `achievement_id`, `unlocked_at`) — ou coluna no save.
IDs na web: `first-click`, `clicks100`, `clicks1000`, `clicks10000`,
`first-shake`, `shakes100`, `first-facepalm`, `facepalms50`,
`first-buy`, `level5`, `rich10k`, `millionaire`.

## Como a web usa isso hoje (fallback local)

Em `web/app.js`:

```js
const API_BASE = ''; // vazio = sem backend
async function apiSave(player) { return apiRequest('/save', 'POST', player); }
// apiRequest retorna null sem API_BASE ou se o fetch falhar,
// e o jogo segue com localStorage.
```

Ou seja: **nenhuma chamada bloqueia o jogo**. Quando o backend
subir, só trocar `API_BASE` — as funções `apiLogin`, `apiRegister`,
`apiGetPlayer`, `apiUpdatePlayer`, `apiGetShop`, `apiBuy`,
`apiGetRanking` e `apiSave` já existem com os caminhos e corpos
deste contrato.
