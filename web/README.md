# FacePalm Game — versão web

[**Jogar online (GitHub Pages)**](https://diogo-speck.github.io/facepalm/web/) · [**Baixar a release v1.0**](https://github.com/diogo-speck/facepalm/releases/tag/v1.0)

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

## Como testar as correções (v2/v2.1)

### Loja no mobile (barra fixa)

A loja ficava escondida abaixo da dobra no celular. Agora há uma
barra fixa na parte de baixo (só no celular) com Loja, Missões,
Conquistas e Temas, o mascote ficou menor (200 px no mobile) e os
botões ficaram maiores (abas e compra com 52 px, Shake/Facepalm
com 64 px).

1. Abra no celular (largura ~390 px).
2. Na primeira tela, toque em **🛒 Loja** na barra fixa inferior —
   a página rola instantaneamente até a loja, sem precisar descobrir
   a rolagem.
3. Compre o Dedo Treinado (50 🪙): o saldo deve cair e o nível ir
   para Nv. 1/20. O botão fica desabilitado sem moedas suficientes.

### Facepalm por aproximação

1. Toque em **Ativar sensor de proximidade**.
2. Se o aparelho tiver sensor, aproxime a mão/testa dele.
3. Senão, permita a câmera frontal e aproxime a mão/testa da câmera
   (só o brilho é medido, nada é gravado) — ou passe o dedo sobre o
   mascote sem clicar por ~650 ms, ou toque no círculo 🤚.
4. Cada gesto conta 1 facepalm (cooldown ~1,1 s). Segurar o mascote
   por ≥ 600 ms continua funcionando como alternativa.

### Bug do clique pós-troca de aba (corrigido)

Antes, depois de ir a outras abas o clique no mascote parava de
funcionar (só voltava atualizando a página); os sensores
continuavam. Causa: o toque dependia só do par
pointerdown→pointerup, e a rolagem suave da troca de aba cancelava
o ponteiro sem pointerup.

Para testar a correção: toque no mascote, vá a cada aba pela barra
fixa (Loja, Missões, Conquistas, Temas), volte e toque no mascote
de novo — inclusive um toque enquanto a página ainda está rolando.
Os pontos devem subir normalmente e o mascote não deve ficar
travado encolhido. O fix: fallback `onClick` sem contar duas vezes,
limpeza do toque pendente em `pointercancel`/`pointerleave`, squash
por animação no mesmo elemento (a imagem não é mais remontada) e
rolagem instantânea na troca de aba.

### Botões Shake / Facepalm

Apertar afunda o botão (scale 0,94); soltar conta a ação, o mascote
faz o squash e o +pontos sobe dele — o mesmo padrão do toque.
Teclado (Enter/Espaço) funciona sem contar em dobro.

## Mecânicas (conforme `docs/ideas.md`)

| Ação | Ganho base | Como fazer |
| --- | --- | --- |
| Toque no mascote | +1 clique | Toque / clique rápido no robô |
| Chacoalhar | +5 cliques | Chacoalhe o celular (acelerômetro) ou botão "Chacoalhar" |
| Facepalm (proximidade) | +10 cliques | Ative o sensor de proximidade e aproxime a mão/testa, ou segure o mascote por ≥ 600 ms, ou botão "🤦 Facepalm" (cooldown ~1,1 s) |

Facepalm por aproximação (web): o botão "Ativar sensor de
proximidade" tenta, nesta ordem: (1) o sensor de proximidade do
aparelho (`deviceproximity`/`userproximity`, onde o navegador
oferece); (2) a câmera frontal como sensor — só o brilho médio da
imagem é medido localmente, nada é gravado nem enviado, e o stream
é parado ao desativar (aproximar a mão/testa escurece a imagem);
(3) zona de aproximação — círculo 🤚 na tela e passar o dedo/mouse
sobre o mascote sem clicar por 650 ms. Sem sensor nem câmera, o
facepalm por segurar é o equivalente jogável do sensor de
proximidade do Android; no app nativo ele usará o sensor real.

Os botões Chacoalhar e Facepalm têm o mesmo feedback do toque:
apertar afunda o botão (scale 0,94), soltar conta a ação, o mascote
faz o squash e o +pontos sobe dele.

- **Moedas (ouro/moedas):** 1 ponto ganho = 1 moeda. Gastas na loja.
- **Cristais:** moeda premium — ganhos em missões, conquistas e ao subir de nível (+5 por nível).
- **Nível:** 1 nível a cada 100 cliques (`nível = floor(cliques/100)+1`).
- **Toque Automático:** gera toques por segundo (vale o valor do toque).

## Loja (rebalanceada)

O toque não dispara mais na frente do shake e do facepalm: o
Multiplicador é multiplicativo (+50%/nível = 1,5^n) e vale para
**todos** os ganhos, o Dedo Treinado vai só até o nível 20 com o
preço subindo mais rápido, e Sensor Plus / Super Shake são % sobre
a base de shake/facepalm.

| Item | Efeito por nível | Preço base | Escala | Máx. |
| --- | --- | --- | --- | --- |
| Dedo Treinado | +1 por toque | 50 🪙 | ×1,9 | 20 |
| Multiplicador +50% | +50% em todos os ganhos (multiplicativo) | 200 🪙 | ×2,2 | 10 |
| Sensor Plus | +40% no shake e no facepalm | 150 🪙 | ×1,8 | 20 |
| Super Shake | +60% no shake | 300 🪙 | ×2,0 | 20 |
| Toque Automático | +1 toque/s | 500 🪙 | ×2,0 | 10 |
| Bônus Turbo | consumível: ganhos ×2 por 60 s (+30 s por nível) | 200 🪙 | ×1,5 | 99 |

Preço do nível `n`: `floor(base × escala^n)`. Fórmulas:
`toque = (1 + dedo) × 1,5^mult × turbo`,
`shake = 5 × (1 + 0,4×sensor + 0,6×superShake) × 1,5^mult × turbo`,
`facepalm = 10 × (1 + 0,4×sensor) × 1,5^mult × turbo` (turbo = ×2).

Saves antigos continuam válidos: quem já tinha Dedo Treinado acima
de 20 mantém o bônus acumulado, só não sobe mais de nível.

## Missões diárias (niveladas pelo esforço)

Reiniciam todo dia (data local `YYYY-MM-DD`):

- 50 toques — 80 🪙
- 20 shakes — 100 🪙 + 1 💎
- 15 facepalms — 130 🪙 + 1 💎
- 2 compras na loja — 50 🪙 + 2 💎

Recompensa resgatável com o botão "Resgatar" quando completa
(a recompensa mista aparece no card da missão).

## Conquistas (21)

Degraus intermediários por tipo, com recompensa proporcional:
toques 1 / 50 / 100 / 500 / 1.000 / 5.000 / 10.000 cliques;
shakes 1 / 10 / 100 / 500; facepalms 1 / 10 / 50 / 100;
primeira compra e Cliente fiel (5 compras); nível 5 e nível 10;
10 mil moedas ganhas e Milionário (100 mil moedas).
Recompensa automática em moedas + cristais ao desbloquear.

## Temas (6, compráveis com cristais)

Clássico (grátis, verde Android original), Espaço (20 💎),
Piratas (20 💎), Medieval (20 💎), Cyberpunk (30 💎), Fazenda (20 💎).

No tema Piratas, o botão Facepalm é verde-petróleo escuro (`#2a7f78`)
e o Shake é teal (`#2ec4b6`) — antes os dois eram quase iguais
(Facepalm era `#3fa7a0`).

## Ranking

Ranking **local** neste aparelho (localStorage, botão "Salvar minha
pontuação no ranking local"). 10 patentes em saltos suaves: Novato (0),
Aprendiz (50), Iniciante (100), Esforçado (250), Dedicado (500),
Veterano (1.000), Mestre (2.500), Elite (5.000), Mestre do Facepalm
(10.000), Lenda (100.000).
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

**Backup do save:** os botões **Exportar save** e **Importar save**
(ao lado do Reset, no cabeçalho) fazem backup do progresso em JSON.
Exportar baixa o arquivo `facepalm-save-AAAA-MM-DD.json` com o mesmo
formato guardado no navegador; importar lê um arquivo desses e
restaura o progresso (o arquivo é validado antes de aplicar — se não
for um save do FacePalm, nada muda). O ranking local não vai junto
no arquivo.

## Como a API será plugada depois

Toda a comunicação com o backend passa pela camada em `app.js`
(`API_BASE`, `apiLogin`, `apiRegister`, `apiGetPlayer`,
`apiUpdatePlayer`, `apiGetShop`, `apiBuy`, `apiGetRanking`, `apiSave`).
Hoje `API_BASE = ''`, então cada chamada retorna `null` e o jogo usa
o save local — sem quebrar. Quando o Spring Boot existir, basta
apontar `API_BASE` para ele (ex.: `http://localhost:8080`) e os
endpoints passam a ser usados. Contrato completo em
`backend/API.md`.
