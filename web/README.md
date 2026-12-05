# FacePalm Game — versão web

Versão jogável para celular e desktop, sem build step, a partir de
`README.md` e `docs/ideas.md` do repositório `diogo-speck/facepalm`.

## Como rodar / testar

### Opção 1 — direto do repositório (recomendado)

```bash
# na raiz do repo
python3 -m http.server 8000
# abra http://localhost:8000/web/
```

Ou abra `web/index.html` direto no navegador (duplo clique). Funciona,
mas servir por HTTP evita restrições de `file://` em alguns navegadores.

### Opção 2 — teste rápido

```bash
node --check web/app.js   # valida a sintaxe do JavaScript
```

> Importante: a imagem do mascote é a arte original do repo e **não**
> está duplicada em `web/`. O `index.html` referencia
> `../android/app/src/main/res/drawable/androidfacepalm.png`.
> Se abrir só a pasta `web/` fora do repo, a imagem falha e aparece
> o fallback 🤦. Rode a partir da raiz do repo.

## Mecânicas (conforme `docs/ideas.md`)

| Ação | Ganho base | Como fazer |
| --- | --- | --- |
| Toque no mascote | +1 clique | Toque / clique rápido no robô |
| Chacoalhar | +5 cliques | Chacoalhe o celular (acelerômetro) ou botão "Chacoalhar" |
| Facepalm (proximidade) | +10 cliques | Segure o mascote por ≥ 600 ms, ou botão "🤦 Facepalm" (cooldown 1 s) |

Na web não há sensor de proximidade. O facepalm por segurar é o
equivalente jogável do sensor de proximidade do Android; no app nativo
ele usará o sensor real.

- **Moedas (ouro/moedas):** 1 ponto ganho = 1 moeda. Gastas na loja.
- **Cristais:** moeda premium — ganhos em missões, conquistas e ao subir de nível (+5 por nível).
- **Nível:** 1 nível a cada 100 cliques (`nível = floor(cliques/100)+1`).
- **Toque Automático:** gera toques por segundo (vale o valor do toque).

## Loja

| Item | Efeito por nível | Preço base | Escala |
| --- | --- | --- | --- |
| Dedo Treinado | +1 por toque | 50 🪙 | ×1,6 |
| Multiplicador ×2 | +1× em todos os ganhos (Nv.1 = ×2) | 200 🪙 | ×2,2 |
| Sensor Plus | +2 shake, +5 facepalm | 150 🪙 | ×1,8 |
| Super Shake | +5 shake | 300 🪙 | ×2,0 |
| Toque Automático | +1 toque/s | 500 🪙 | ×2,0 |
| Bônus Turbo | consumível: ganhos ×2 por 60 s (+30 s por nível) | 200 🪙 | ×1,5 |

Preço do nível `n`: `floor(base × escala^n)`.

## Missões diárias

Reiniciam todo dia (data local `YYYY-MM-DD`):

- 100 toques — 100 🪙 + 5 💎
- 15 shakes — 150 🪙 + 5 💎
- 10 facepalms — 200 🪙 + 10 💎
- 1 compra na loja — 100 🪙 + 5 💎

Recompensa resgatável com o botão "Resgatar" quando completa.

## Conquistas (12)

Primeiro clique, 100 / 1.000 / 10.000 cliques, primeiro shake,
100 shakes, primeiro facepalm, 50 facepalms, primeira compra,
nível 5, 10 mil moedas ganhas e Milionário (100 mil moedas).
Recompensa automática em moedas + cristais ao desbloquear.

## Temas (6, compráveis com cristais)

Clássico (grátis, verde Android original), Espaço (20 💎),
Piratas (20 💎), Medieval (20 💎), Cyberpunk (30 💎), Fazenda (20 💎).

## Ranking

Ranking **local** neste aparelho (localStorage, botão "Salvar minha
pontuação no ranking local"). Marcos: Novato (0), Iniciante (100),
Dedicado (1.000), Mestre do Facepalm (10.000), Lenda (100.000).
O ranking global virá com `GET /ranking` quando o backend existir.

## Login

A tela inicial reproduz a tela de login original do Android
(`android/app/src/main/res/layout/activity_login.xml`): mascote
`androidfacepalm` 180dp, fundo `#F5F5F5`, título "FacePalm Game"
28sp bold preto, campos Usuário / Senha e botão Entrar.
Sem backend, o login é local (qualquer usuário/senha entra) e há
também "Jogar como convidado".

## Save

Progresso salvo em `localStorage` (`facepalm_save_v1`): jogador,
cliques, moedas, cristais, níveis da loja, missões do dia,
conquistas, temas e turbo. Botão **Reset** apaga o save e o ranking
local. Nome do jogador é editável no cabeçalho do jogo.

## Como a API será plugada depois

Toda a comunicação com o backend passa pela camada em `app.js`
(`API_BASE`, `apiLogin`, `apiRegister`, `apiGetPlayer`,
`apiUpdatePlayer`, `apiGetShop`, `apiBuy`, `apiGetRanking`, `apiSave`).
Hoje `API_BASE = ''`, então cada chamada retorna `null` e o jogo usa
o save local — sem quebrar. Quando o Spring Boot existir, basta
apontar `API_BASE` para ele (ex.: `http://localhost:8080`) e os
endpoints passam a ser usados. Contrato completo em
`backend/API.md`.
