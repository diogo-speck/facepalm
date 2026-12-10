'use strict';
/* ============================================================================
   FacePalm Game — web/app.js
   Versão web jogável (sem build step), a partir de docs/ideas.md e do README.
   Regras da spec:
     toque (tap)      +1 clique  (com upgrades)
     chacoalhar       +5 cliques (acelerômetro; botão = fallback desktop)
     proximidade      +10 cliques (facepalm — sensor, câmera ou zona)
   Moedas = ouro/moedas, cristais = moeda premium, nível, missões diárias,
   conquistas, loja, 6 temas, ranking local.
   Backend: ainda não existe (backend/ e web/ estavam vazios no repo).
   A camada de API abaixo tenta fetch e cai para o save local (localStorage).
   Ver backend/API.md para o contrato completo.

   Histórico de equilíbrio (atualizado após os testes no Space):
   - v2: Dedo Treinado máx. 20 (era 50) e preço ×1,9/nível; Multiplicador
     +50% por nível (multiplicativo, 1,5^n — era +1× por nível, ou seja ×2);
     Sensor Plus +40%/nível e Super Shake +60%/nível sobre a base de
     shake/facepalm; missões niveladas pelo esforço; conquistas 11→21;
     ranking com 10 patentes. Saves antigos continuam válidos: quem já
     tinha Dedo Treinado acima de 20 mantém o bônus, só não sobe mais.
   - v2.1: botões Shake/Facepalm com o mesmo feedback do toque; facepalm
     por aproximação (sensor do aparelho → câmera frontal → zona de
     aproximação); clique do mascote com fallback onClick e sem remontar
     a imagem (bug: o clique parava depois de trocar de aba).
   - v1.0 (09/12/2026): release no GitHub — a versão web (v2.1) publicada
     no GitHub Pages, com o zip para jogar offline. Depois da release:
     exportar/importar o save como JSON (backup do progresso local).
   ========================================================================== */

/* ---------------- Configuração da API ---------------- */
// Deixe vazio enquanto não houver backend. Quando o Spring Boot existir,
// aponte para ele, ex.: const API_BASE = 'http://localhost:8080';
const API_BASE = '';
const SAVE_KEY = 'facepalm_save_v1';
const RANKING_KEY = 'facepalm_ranking_v1';

/**
 * Requisição genérica. Retorna null quando não há backend configurado
 * ou a requisição falha — o chamador então usa o fallback local.
 */
async function apiRequest(path, method, body) {
  if (!API_BASE) return null;
  try {
    const res = await fetch(API_BASE + path, {
      method: method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    return await res.json().catch(function () { return null; });
  } catch (e) {
    console.warn('[FacePalm API] backend indisponível, usando save local:', e.message);
    return null;
  }
}

/* 8 endpoints da ideas.md — todos com fallback local. */
async function apiLogin(nome, senha)    { return apiRequest('/login', 'POST', { nome, senha }); }
async function apiRegister(nome, senha) { return apiRequest('/register', 'POST', { nome, senha }); }
async function apiGetPlayer(id)         { return apiRequest('/player?id=' + encodeURIComponent(id), 'GET'); }
async function apiUpdatePlayer(player)  { return apiRequest('/player', 'PUT', player); }
async function apiGetShop()             { return apiRequest('/shop', 'GET'); }
async function apiBuy(playerId, itemId) { return apiRequest('/buy', 'POST', { playerId, itemId }); }
async function apiGetRanking()          { return apiRequest('/ranking', 'GET'); }
async function apiSave(player)          { return apiRequest('/save', 'POST', player); }

/* ---------------- Catálogos ---------------- */
/* Loja rebalanceada (v2): o toque não dispara mais na frente do shake e
   do facepalm. Dedo Treinado capped em 20 com preço subindo ×1,9/nível;
   Multiplicador é multiplicativo (+50%/nível = 1,5^n) e vale para TODOS
   os ganhos; Sensor Plus e Super Shake são % sobre a base de shake/facepalm. */
const SHOP = [
  { id: 'dedo',       name: 'Dedo Treinado',   icon: '👆', base: 50,  scale: 1.9, max: 20,
    desc: '+1 por toque, por nível. Máx. 20.' },
  { id: 'mult',       name: 'Multiplicador +50%', icon: '✖️', base: 200, scale: 2.2, max: 10,
    desc: '+50% em todos os ganhos, por nível (multiplicativo: Nv.1 = ×1,5).' },
  { id: 'sensor',     name: 'Sensor Plus',     icon: '📡', base: 150, scale: 1.8, max: 20,
    desc: '+40% no shake e no facepalm, por nível.' },
  { id: 'superShake', name: 'Super Shake',     icon: '📳', base: 300, scale: 2.0, max: 20,
    desc: '+60% no shake, por nível.' },
  { id: 'auto',       name: 'Toque Automático', icon: '🤖', base: 500, scale: 2.0, max: 10,
    desc: '+1 toque automático por segundo, por nível (vale o valor do toque).' },
  { id: 'turbo',      name: 'Bônus Turbo',     icon: '🔥', base: 200, scale: 1.5, max: 99,
    desc: 'Consumível: ganhos ×2 por 60s. Cada nível comprado soma +30s na próxima ativação.' },
];

/* Missões niveladas pelo esforço (v2): alvos menores nas ações mais
   trabalhosas e recompensas mistas (moedas + cristais) exibidas no card. */
const MISSIONS = [
  { id: 'toques50',   title: 'Aquecimento',    metric: 'taps',      target: 50,  rewardCoins: 80,  rewardCrystals: 0,
    desc: 'Toque 50 vezes.' },
  { id: 'shakes20',   title: 'Chacoalhador',   metric: 'shakes',    target: 20,  rewardCoins: 100, rewardCrystals: 1,
    desc: 'Chacoalhe 20 vezes.' },
  { id: 'facepalms15', title: 'Vergonha alheia', metric: 'facepalms', target: 15,  rewardCoins: 130, rewardCrystals: 1,
    desc: 'Faça 15 facepalms.' },
  { id: 'compras2',   title: 'Primeiro investimento', metric: 'purchases', target: 2, rewardCoins: 50, rewardCrystals: 2,
    desc: 'Compre 2 itens na loja.' },
];

/* 21 conquistas (v2: eram 12) com degraus intermediários por tipo e
   recompensa proporcional ao esforço. */
const ACHIEVEMENTS = [
  { id: 'first-click',   title: 'Primeiro clique',  desc: 'Toque 1 vez.',               check: function (s) { return s.stats.taps >= 1; },       rewardCoins: 10,  rewardCrystals: 0 },
  { id: 'clicks50',      title: '50 cliques',       desc: 'Some 50 cliques.',           check: function (s) { return s.clicks >= 50; },        rewardCoins: 25,  rewardCrystals: 0 },
  { id: 'clicks100',     title: '100 cliques',      desc: 'Some 100 cliques.',          check: function (s) { return s.clicks >= 100; },        rewardCoins: 50,  rewardCrystals: 5 },
  { id: 'clicks500',     title: '500 cliques',      desc: 'Some 500 cliques.',          check: function (s) { return s.clicks >= 500; },        rewardCoins: 100, rewardCrystals: 5 },
  { id: 'clicks1000',    title: '1.000 cliques',    desc: 'Some 1.000 cliques.',        check: function (s) { return s.clicks >= 1000; },       rewardCoins: 200, rewardCrystals: 10 },
  { id: 'clicks5000',    title: '5.000 cliques',    desc: 'Some 5.000 cliques.',        check: function (s) { return s.clicks >= 5000; },       rewardCoins: 350, rewardCrystals: 15 },
  { id: 'clicks10000',   title: '10.000 cliques',   desc: 'Some 10.000 cliques.',       check: function (s) { return s.clicks >= 10000; },      rewardCoins: 500, rewardCrystals: 20 },
  { id: 'first-shake',   title: 'Primeiro shake',   desc: 'Chacoalhe 1 vez.',           check: function (s) { return s.stats.shakes >= 1; },     rewardCoins: 25,  rewardCrystals: 0 },
  { id: 'shakes10',      title: '10 shakes',        desc: 'Chacoalhe 10 vezes.',        check: function (s) { return s.stats.shakes >= 10; },    rewardCoins: 25,  rewardCrystals: 0 },
  { id: 'shakes100',     title: '100 shakes',       desc: 'Chacoalhe 100 vezes.',       check: function (s) { return s.stats.shakes >= 100; },   rewardCoins: 100, rewardCrystals: 5 },
  { id: 'shakes500',     title: '500 shakes',       desc: 'Chacoalhe 500 vezes.',       check: function (s) { return s.stats.shakes >= 500; },   rewardCoins: 200, rewardCrystals: 10 },
  { id: 'first-facepalm', title: 'Primeiro facepalm', desc: 'Faça 1 facepalm.',          check: function (s) { return s.stats.facepalms >= 1; },  rewardCoins: 25,  rewardCrystals: 0 },
  { id: 'facepalms10',   title: '10 facepalms',     desc: 'Faça 10 facepalms.',         check: function (s) { return s.stats.facepalms >= 10; }, rewardCoins: 50,  rewardCrystals: 0 },
  { id: 'facepalms50',   title: '50 facepalms',     desc: 'Faça 50 facepalms.',         check: function (s) { return s.stats.facepalms >= 50; }, rewardCoins: 100, rewardCrystals: 5 },
  { id: 'facepalms100',  title: '100 facepalms',    desc: 'Faça 100 facepalms.',        check: function (s) { return s.stats.facepalms >= 100; }, rewardCoins: 200, rewardCrystals: 10 },
  { id: 'first-buy',     title: 'Primeira compra',  desc: 'Compre 1 item na loja.',     check: function (s) { return s.stats.purchases >= 1; },  rewardCoins: 50,  rewardCrystals: 0 },
  { id: 'buys5',         title: 'Cliente fiel',     desc: 'Compre 5 itens na loja.',    check: function (s) { return s.stats.purchases >= 5; },  rewardCoins: 100, rewardCrystals: 5 },
  { id: 'level5',        title: 'Nível 5',          desc: 'Chegue ao nível 5.',         check: function (s) { return levelOf(s) >= 5; },         rewardCoins: 100, rewardCrystals: 5 },
  { id: 'level10',       title: 'Nível 10',         desc: 'Chegue ao nível 10.',        check: function (s) { return levelOf(s) >= 10; },        rewardCoins: 250, rewardCrystals: 10 },
  { id: 'rich10k',       title: '10 mil moedas',    desc: 'Ganhe 10.000 moedas no total.', check: function (s) { return s.stats.totalEarned >= 10000; }, rewardCoins: 200, rewardCrystals: 10 },
  { id: 'millionaire',   title: 'Milionário',       desc: 'Ganhe 100.000 moedas no total.', check: function (s) { return s.stats.totalEarned >= 100000; }, rewardCoins: 1000, rewardCrystals: 50 },
];

const THEMES = [
  { id: 'classico',  name: 'Clássico',  price: 0,  desc: 'Verde Android original.' },
  { id: 'espaco',    name: 'Espaço',    price: 20, desc: 'Azul profundo e roxo.' },
  { id: 'piratas',   name: 'Piratas',   price: 20, desc: 'Marrom e dourado.' },
  { id: 'medieval',  name: 'Medieval',  price: 20, desc: 'Vermelho escuro e ouro.' },
  { id: 'cyberpunk', name: 'Cyberpunk', price: 30, desc: 'Neon rosa e ciano.' },
  { id: 'fazenda',   name: 'Fazenda',   price: 20, desc: 'Verde campo e laranja.' },
];

/* Ranking com 10 patentes (v2: eram 5) em saltos mais suaves. */
const MILESTONES = [
  { at: 0,      label: '🌱 Novato' },
  { at: 50,     label: '🐣 Aprendiz' },
  { at: 100,    label: '👆 Iniciante' },
  { at: 250,    label: '💪 Esforçado' },
  { at: 500,    label: '💪 Dedicado' },
  { at: 1000,   label: '🔥 Veterano' },
  { at: 2500,   label: '🔥 Mestre' },
  { at: 5000,   label: '🏆 Elite' },
  { at: 10000,  label: '👑 Mestre do Facepalm' },
  { at: 100000, label: '👑 Lenda' },
];

/* ---------------- Estado ---------------- */
function todayStr() { return new Date().toISOString().slice(0, 10); }

function defaultState() {
  return {
    player: { id: 'local-1', name: 'Jogador', level: 1 },
    clicks: 0,
    coins: 0,
    crystals: 0,
    shop: { dedo: 0, mult: 0, sensor: 0, superShake: 0, auto: 0, turbo: 0 },
    turboUntil: 0,
    stats: { taps: 0, shakes: 0, facepalms: 0, purchases: 0, totalEarned: 0 },
    daily: { date: todayStr(), taps: 0, shakes: 0, facepalms: 0, purchases: 0, claimed: {} },
    achievements: {},
    themesOwned: ['classico'],
    theme: 'classico',
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const merged = Object.assign(base, parsed);
    merged.player = Object.assign(base.player, parsed.player || {});
    merged.shop = Object.assign(base.shop, parsed.shop || {});
    merged.stats = Object.assign(base.stats, parsed.stats || {});
    merged.daily = Object.assign(base.daily, parsed.daily || {});
    merged.daily.claimed = (parsed.daily && parsed.daily.claimed) || {};
    merged.achievements = parsed.achievements || {};
    merged.themesOwned = parsed.themesOwned || ['classico'];
    // Missão diária: novo dia = progresso zerado
    if (merged.daily.date !== todayStr()) {
      merged.daily = { date: todayStr(), taps: 0, shakes: 0, facepalms: 0, purchases: 0, claimed: {} };
    }
    return merged;
  } catch (e) {
    console.warn('[FacePalm] save corrompido, começando do zero:', e);
    return defaultState();
  }
}

function saveState() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* armazenamento cheio/bloqueado */ }
  // Tenta sincronizar com o backend quando ele existir; sem backend, é no-op.
  apiSave({ id: state.player.id, nome: state.player.name, ouro: state.coins, nivel: levelOf(state), cliques: state.clicks, moedas: state.coins });
}

/* ---------------- Valores derivados ---------------- */
function levelOf(s) { return Math.floor(s.clicks / 100) + 1; }
function xpInLevel(s) { return s.clicks % 100; }
function isTurboActive(s) { return Date.now() < (s.turboUntil || 0); }
function turboMultiplier(s) { return isTurboActive(s) ? 2 : 1; }
/* Multiplicador multiplicativo: +50% por nível => 1,5^n.
   Vale para TODOS os ganhos, então o toque não dispara na frente
   do shake e do facepalm. */
function multFactor(s) { return Math.pow(1.5, s.shop.mult); }

function tapValue(s) {
  return Math.floor((1 + s.shop.dedo) * multFactor(s) * turboMultiplier(s));
}
function shakeValue(s) {
  // Base 5 × (1 + 40% por nível de Sensor Plus + 60% por nível de Super Shake)
  return Math.floor(5 * (1 + 0.4 * s.shop.sensor + 0.6 * s.shop.superShake) * multFactor(s) * turboMultiplier(s));
}
function facepalmValue(s) {
  // Base 10 × (1 + 40% por nível de Sensor Plus)
  return Math.floor(10 * (1 + 0.4 * s.shop.sensor) * multFactor(s) * turboMultiplier(s));
}
function shopPrice(item) {
  const level = state.shop[item.id] || 0;
  return Math.floor(item.base * Math.pow(item.scale, level));
}

/* ---------------- Ganhos ---------------- */
function gain(amount, kind) {
  state.clicks += amount;
  state.coins += amount;
  state.stats.totalEarned += amount;
  if (kind === 'tap') { state.stats.taps += 1; state.daily.taps += 1; }
  if (kind === 'shake') { state.stats.shakes += 1; state.daily.shakes += 1; }
  if (kind === 'facepalm') { state.stats.facepalms += 1; state.daily.facepalms += 1; }
  checkLevelUp();
  checkAchievements();
  saveState();
  render();
}

function checkLevelUp() {
  const newLevel = levelOf(state);
  if (newLevel > state.player.level) {
    const gained = newLevel - state.player.level;
    state.player.level = newLevel;
    state.crystals += gained * 5;
    toast('🎉 Subiu para o nível ' + newLevel + '! +' + (gained * 5) + ' 💎');
  }
}

function checkAchievements() {
  ACHIEVEMENTS.forEach(function (a) {
    if (!state.achievements[a.id] && a.check(state)) {
      state.achievements[a.id] = true;
      state.coins += a.rewardCoins;
      state.crystals += a.rewardCrystals;
      toast('🏆 Conquista: ' + a.title + '! +' + a.rewardCoins + ' 🪙' + (a.rewardCrystals ? ' +' + a.rewardCrystals + ' 💎' : ''));
    }
  });
}

/* ---------------- Ações do jogo ---------------- */
/* Squash do mascote por animação no MESMO elemento (v2.1): a imagem
   nunca é remontada a cada toque — remontar liberava a captura de
   ponteiro no meio do toque e o clique se perdia (bug pós-troca de aba). */
function squashMascot() {
  const img = $('game-mascot');
  if (!img || typeof img.animate !== 'function') return;
  img.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(0.92)' }, { transform: 'scale(1)' }],
    { duration: 180, easing: 'ease-out' }
  );
}

/* Centro do mascote (em coordenadas do tap-target) — o +pontos flutuante
   dos botões Shake/Facepalm sobe do mascote, igual ao do toque. */
function mascotCenter() {
  const target = $('tap-target');
  if (!target) return { x: undefined, y: undefined };
  const r = target.getBoundingClientRect();
  return { x: r.width / 2, y: r.height / 2 };
}

function doTap(x, y) {
  const v = tapValue(state);
  gain(v, 'tap');
  squashMascot();
  floatNum('+' + v, x, y);
}

let lastFacepalmAt = 0;
function doFacepalm(x, y) {
  const now = Date.now();
  if (now - lastFacepalmAt < 1100) { toast('⏳ Facepalm em cooldown — espere 1s.'); return; }
  lastFacepalmAt = now;
  const v = facepalmValue(state);
  gain(v, 'facepalm');
  squashMascot();
  floatNum('🤦 +' + v, x, y);
}

function doShake(x, y) {
  const v = shakeValue(state);
  gain(v, 'shake');
  squashMascot();
  floatNum('📳 +' + v, x, y);
}

function buyItem(itemId) {
  const item = SHOP.find(function (i) { return i.id === itemId; });
  if (!item) return;
  const level = state.shop[itemId] || 0;
  if (level >= item.max) { toast('Esse item já está no nível máximo.'); return; }
  const price = shopPrice(item);
  if (state.coins < price) { toast('Moedas insuficientes — faltam ' + (price - state.coins) + ' 🪙.'); return; }
  state.coins -= price;
  state.shop[itemId] = level + 1;
  state.stats.purchases += 1;
  state.daily.purchases += 1;
  if (itemId === 'turbo') {
    const seconds = 60 + (level * 30);
    state.turboUntil = Date.now() + seconds * 1000;
    toast('🔥 Bônus Turbo ativo por ' + seconds + 's! Ganhos ×2.');
  } else {
    toast('🛒 ' + item.name + ' — Nv. ' + (level + 1) + '!');
  }
  // Registra a compra no backend quando ele existir (fallback local já feito acima)
  apiBuy(state.player.id, itemId);
  checkAchievements();
  saveState();
  render();
}

function claimMission(missionId) {
  const m = MISSIONS.find(function (x) { return x.id === missionId; });
  if (!m || state.daily.claimed[missionId]) return;
  const progress = state.daily[m.metric] || 0;
  if (progress < m.target) { toast('Missão incompleta: ' + progress + '/' + m.target + '.'); return; }
  state.daily.claimed[missionId] = true;
  state.coins += m.rewardCoins;
  state.crystals += m.rewardCrystals;
  toast('🎯 Missão "' + m.title + '" resgatada! +' + m.rewardCoins + ' 🪙 +' + m.rewardCrystals + ' 💎');
  saveState();
  render();
}

function buyOrEquipTheme(themeId) {
  const t = THEMES.find(function (x) { return x.id === themeId; });
  if (!t) return;
  if (state.themesOwned.includes(themeId)) {
    state.theme = themeId;
    toast('🎨 Tema ' + t.name + ' ativado.');
  } else {
    if (state.crystals < t.price) { toast('Cristais insuficientes — faltam ' + (t.price - state.crystals) + ' 💎.'); return; }
    state.crystals -= t.price;
    state.themesOwned.push(themeId);
    state.theme = themeId;
    toast('🎨 Tema ' + t.name + ' comprado e ativado! -' + t.price + ' 💎');
  }
  saveState();
  render();
}

/* ---------------- Ranking local ---------------- */
function loadRanking() {
  try { return JSON.parse(localStorage.getItem(RANKING_KEY) || '[]'); }
  catch (e) { return []; }
}
function saveRankingEntry() {
  const list = loadRanking();
  const entry = { name: state.player.name || 'Jogador', clicks: state.clicks, date: todayStr() };
  const existing = list.findIndex(function (r) { return r.name === entry.name; });
  if (existing >= 0) { if (entry.clicks > list[existing].clicks) list[existing] = entry; }
  else { list.push(entry); }
  list.sort(function (a, b) { return b.clicks - a.clicks; });
  try { localStorage.setItem(RANKING_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) { /* ignore */ }
  toast('📊 Pontuação salva no ranking local.');
  renderRanking();
}

/* ---------------- Exportar / importar save ----------------
   O save é exatamente o JSON guardado em localStorage na chave
   SAVE_KEY (facepalm_save_v1): o mesmo objeto de defaultState().
   Exportar baixa esse JSON; importar lê um arquivo JSON, valida a
   estrutura mínima e o grava na mesma chave — loadState() já mescla
   os campos com os padrões, então saves antigos ou incompletos
   continuam válidos. O ranking local não vai junto no arquivo. */
function exportSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) { toast('Nada para exportar — ainda não há save.'); return; }
  const blob = new Blob([raw], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'facepalm-save-' + todayStr() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  toast('💾 Save exportado — guarde o arquivo para restaurar depois.');
}

/* Estrutura mínima de um save válido: os campos que loadState()
   espera mesclar com os padrões. */
function isValidSave(obj) {
  return !!obj && typeof obj === 'object' && !Array.isArray(obj)
    && typeof obj.clicks === 'number' && typeof obj.coins === 'number'
    && !!obj.player && typeof obj.player === 'object'
    && !!obj.shop && typeof obj.shop === 'object'
    && !!obj.stats && typeof obj.stats === 'object';
}

function importSave(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const parsed = JSON.parse(reader.result);
      if (!isValidSave(parsed)) { toast('Arquivo inválido — não parece um save do FacePalm.'); return; }
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(parsed)); }
      catch (e) { toast('Não foi possível gravar o save importado.'); return; }
      state = loadState();
      saveState();
      render();
      toast('📥 Save importado! Progresso restaurado.');
    } catch (e) {
      toast('Não consegui ler esse arquivo — confira se é um save JSON do FacePalm.');
    }
  };
  reader.onerror = function () { toast('Erro ao ler o arquivo.'); };
  reader.readAsText(file);
}

/* ---------------- Sensor de movimento (shake real) ---------------- */
let motionActive = false;
let lastAccel = null;
let lastShakeAt = 0;

async function enableMotion() {
  try {
    // iOS 13+ exige permissão explícita
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      const res = await DeviceMotionEvent.requestPermission();
      if (res !== 'granted') { toast('Permissão do sensor negada — use o botão Chacoalhar.'); return; }
    }
    if (typeof DeviceMotionEvent === 'undefined' && typeof window.DeviceMotionEvent === 'undefined') {
      toast('Este navegador/aparelho não tem sensor de movimento — use o botão Chacoalhar.');
      return;
    }
    motionActive = true;
    document.getElementById('sensor-banner').hidden = false;
    document.getElementById('btn-motion').textContent = 'Sensor de movimento ativo ✓';
    toast('📳 Sensor ativo — chacoalhe o celular!');
  } catch (e) {
    toast('Não foi possível ativar o sensor — use o botão Chacoalhar.');
  }
}

function onDeviceMotion(e) {
  if (!motionActive) return;
  const a = e.accelerationIncludingGravity;
  if (!a) return;
  const now = Date.now();
  if (lastAccel) {
    const delta = Math.abs(a.x - lastAccel.x) + Math.abs(a.y - lastAccel.y) + Math.abs(a.z - lastAccel.z);
    if (delta > 18 && now - lastShakeAt > 800) {
      lastShakeAt = now;
      doShake();
    }
  }
  lastAccel = { x: a.x || 0, y: a.y || 0, z: a.z || 0 };
}

/* ---------------- Facepalm por aproximação (sensor de proximidade) ----------------
   Tenta, nesta ordem (v2.1):
   1. Sensor de proximidade do aparelho: eventos 'deviceproximity' /
      'userproximity' (onde o navegador oferece — ex.: Firefox Android).
   2. Câmera frontal como sensor: mede SÓ o brilho médio da imagem
      localmente (canvas), nada é gravado nem enviado. Aproximar a mão
      ou a testa escurece a imagem => facepalm. O stream é parado ao
      desativar. Requer permissão de câmera; se negada, cai para o modo 3.
   3. Zona de aproximação: círculo 🤚 na tela + passar o mouse/dedo sobre
      o mascote sem clicar (hover de 650 ms) => facepalm.
   Alternativa que sempre funciona: segurar o mascote por ≥ 600 ms.
   Cooldown ~1100 ms: um gesto conta uma vez. */
let proxActive = false;
let proxMode = 'off'; // 'sensor' | 'camera' | 'zona'
let lastProxAt = 0;
let proxHoverTimer = null;
let cameraStream = null;
let cameraTimer = null;
let cameraBaseline = null;

function proxStatus(msg) {
  const el = $('prox-status');
  if (el) el.textContent = msg;
}

function tryProximityFacepalm(source) {
  const now = Date.now();
  if (now - lastProxAt < 1100) return;
  lastProxAt = now;
  const c = mascotCenter();
  doFacepalm(c.x, c.y);
  if (source) proxStatus('🤦 Aproximação detectada (' + source + ')!');
}

function onDeviceProximity(e) {
  if (!proxActive) return;
  // 'deviceproximity': e.value (cm) e e.min; 'userproximity': e.near (bool)
  const near = (typeof e.near === 'boolean') ? e.near : (typeof e.value === 'number' && e.value <= (e.min || 1));
  if (near) tryProximityFacepalm('sensor do aparelho');
}

function startCameraProx() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false);
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
    .then(function (stream) {
      cameraStream = stream;
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      const play = video.play();
      if (play && play.catch) play.catch(function () { /* autoplay bloqueado: tenta mesmo assim */ });
      const canvas = document.createElement('canvas');
      canvas.width = 32; canvas.height = 24;
      const ctx = canvas.getContext('2d');
      cameraBaseline = null;
      cameraTimer = setInterval(function () {
        if (!proxActive || video.readyState < 2) return;
        try {
          ctx.drawImage(video, 0, 0, 32, 24);
          const data = ctx.getImageData(0, 0, 32, 24).data;
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
          const brightness = sum / (data.length / 4); // 0 (escuro) a 255 (claro)
          if (cameraBaseline === null) { cameraBaseline = brightness; return; }
          // Mão/testa perto => imagem escurece bem abaixo da linha de base
          if (brightness < cameraBaseline * 0.55 && brightness < 90) {
            tryProximityFacepalm('câmera frontal');
            cameraBaseline = brightness; // re-calibra para não disparar em rajada
          } else {
            cameraBaseline = cameraBaseline * 0.9 + brightness * 0.1; // acompanha a luz ambiente
          }
        } catch (err) { /* frame indisponível: ignora */ }
      }, 200);
      return true;
    })
    .catch(function () { return false; });
}

function stopCameraProx() {
  if (cameraTimer) { clearInterval(cameraTimer); cameraTimer = null; }
  if (cameraStream) {
    cameraStream.getTracks().forEach(function (t) { t.stop(); });
    cameraStream = null;
  }
  cameraBaseline = null;
}

async function enableProximity() {
  if (proxActive) { disableProximity(); return; }
  proxActive = true;
  const btn = $('btn-prox');
  if (btn) btn.textContent = 'Sensor de proximidade ativo ✓ (tocar para desligar)';
  // Modo 1: sensor do aparelho (se o navegador oferecer)
  if (typeof window !== 'undefined' && ('ondeviceproximity' in window || 'onuserproximity' in window)) {
    proxMode = 'sensor';
    window.addEventListener('deviceproximity', onDeviceProximity);
    window.addEventListener('userproximity', onDeviceProximity);
    proxStatus('📡 Sensor de proximidade do aparelho ativo — aproxime a mão/testa do sensor.');
    toast('📡 Sensor de proximidade ativo — aproxime a mão ou a testa!');
    return;
  }
  // Modo 2: câmera frontal como sensor de brilho
  proxStatus('📷 Tentando a câmera frontal como sensor…');
  const cameraOk = await startCameraProx();
  if (cameraOk) {
    proxMode = 'camera';
    proxStatus('📷 Câmera frontal como sensor — aproxime a mão/testa da câmera. Só o brilho é medido, nada é gravado.');
    toast('📷 Câmera como sensor — aproxime a mão ou a testa da câmera!');
    return;
  }
  // Modo 3: zona de aproximação (sempre disponível)
  proxMode = 'zona';
  const zone = $('prox-zone');
  if (zone) zone.hidden = false;
  proxStatus('🤚 Sem sensor/câmera neste aparelho — use a zona de aproximação abaixo ou passe o dedo sobre o mascote sem clicar.');
  toast('🤚 Zona de aproximação ativa — passe o dedo sobre o mascote ou toque no círculo 🤚.');
}

function disableProximity() {
  proxActive = false;
  proxMode = 'off';
  window.removeEventListener('deviceproximity', onDeviceProximity);
  window.removeEventListener('userproximity', onDeviceProximity);
  stopCameraProx();
  if (proxHoverTimer) { clearTimeout(proxHoverTimer); proxHoverTimer = null; }
  const btn = $('btn-prox');
  if (btn) btn.textContent = 'Ativar sensor de proximidade';
  const zone = $('prox-zone');
  if (zone) zone.hidden = true;
  proxStatus('');
}

/* ---------------- UI ---------------- */
const $ = function (id) { return document.getElementById(id); };

let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.textContent = ''; }, 3500);
}

function floatNum(text, x, y) {
  const layer = $('float-layer');
  if (!layer) return;
  const span = document.createElement('span');
  span.className = 'float-num';
  span.textContent = text;
  if (typeof x === 'number') span.style.left = x + 'px';
  if (typeof y === 'number') span.style.top = y + 'px';
  layer.appendChild(span);
  setTimeout(function () { span.remove(); }, 950);
}

function render() {
  document.body.dataset.theme = state.theme || 'classico';
  $('stat-clicks').textContent = state.clicks.toLocaleString('pt-BR');
  $('stat-coins').textContent = state.coins.toLocaleString('pt-BR');
  $('stat-crystals').textContent = state.crystals.toLocaleString('pt-BR');
  $('stat-per-tap').textContent = '+' + tapValue(state);
  $('hint-tap').textContent = '+' + tapValue(state);
  $('hint-shake').textContent = '+' + shakeValue(state);
  $('hint-facepalm').textContent = '+' + facepalmValue(state);
  $('shake-value').textContent = shakeValue(state);
  $('facepalm-value').textContent = facepalmValue(state);
  $('level-label').textContent = 'Nível ' + levelOf(state);
  $('xp-fill').style.width = xpInLevel(state) + '%';
  $('xp-label').textContent = xpInLevel(state) + ' / 100';
  const nameInput = $('player-name');
  if (document.activeElement !== nameInput) nameInput.value = state.player.name || '';
  $('turbo-banner').hidden = !isTurboActive(state);
  if (isTurboActive(state)) {
    $('turbo-timer').textContent = Math.ceil((state.turboUntil - Date.now()) / 1000) + 's';
  }
  renderShop();
  renderMissions();
  renderAchievements();
  renderThemes();
  renderRanking();
}

function renderShop() {
  const list = $('shop-list');
  list.innerHTML = '';
  SHOP.forEach(function (item) {
    const level = state.shop[item.id] || 0;
    const price = shopPrice(item);
    const maxed = level >= item.max;
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML =
      '<div class="row"><h3>' + item.icon + ' ' + item.name + '</h3><span>Nv. ' + level + '/' + item.max + '</span></div>' +
      '<p>' + item.desc + '</p>' +
      '<div class="row"><span class="price">' + (maxed ? 'MÁXIMO' : '🪙 ' + price.toLocaleString('pt-BR')) + '</span></div>';
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.type = 'button';
    btn.textContent = item.id === 'turbo' ? 'Ativar Turbo' : 'Comprar';
    btn.disabled = maxed || state.coins < price;
    btn.addEventListener('click', function () { buyItem(item.id); });
    card.appendChild(btn);
    list.appendChild(card);
  });
}

function renderMissions() {
  $('missions-date').textContent = todayStr();
  const list = $('missions-list');
  list.innerHTML = '';
  let anyReady = false;
  MISSIONS.forEach(function (m) {
    const progress = state.daily[m.metric] || 0;
    const done = progress >= m.target;
    const claimed = !!state.daily.claimed[m.id];
    if (done && !claimed) anyReady = true;
    const card = document.createElement('div');
    card.className = 'card' + (claimed ? ' unlocked' : '');
    const pct = Math.min(100, Math.round((progress / m.target) * 100));
    card.innerHTML =
      '<div class="row"><h3>🎯 ' + m.title + '</h3><span>' + (claimed ? '✅ Resgatada' : progress + '/' + m.target) + '</span></div>' +
      '<p>' + m.desc + ' Recompensa: 🪙 ' + m.rewardCoins + ' + 💎 ' + m.rewardCrystals + '</p>' +
      '<div class="progress"><div style="width:' + pct + '%"></div></div>';
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.type = 'button';
    btn.textContent = claimed ? 'Resgatada' : (done ? 'Resgatar' : 'Em andamento');
    btn.disabled = claimed || !done;
    btn.addEventListener('click', function () { claimMission(m.id); });
    card.appendChild(btn);
    list.appendChild(card);
  });
  $('missions-badge').hidden = !anyReady;
}

function renderAchievements() {
  const unlocked = ACHIEVEMENTS.filter(function (a) { return state.achievements[a.id]; }).length;
  $('achievements-count').textContent = unlocked + ' / ' + ACHIEVEMENTS.length + ' desbloqueadas.';
  const list = $('achievements-list');
  list.innerHTML = '';
  ACHIEVEMENTS.forEach(function (a) {
    const got = !!state.achievements[a.id];
    const card = document.createElement('div');
    card.className = 'card' + (got ? ' unlocked' : ' locked');
    card.innerHTML =
      '<div class="row"><h3>' + (got ? '🏆 ' : '🔒 ') + a.title + '</h3><span>' + (got ? '✅' : '') + '</span></div>' +
      '<p>' + a.desc + ' Recompensa: 🪙 ' + a.rewardCoins + (a.rewardCrystals ? ' + 💎 ' + a.rewardCrystals : '') + '</p>';
    list.appendChild(card);
  });
}

function renderThemes() {
  const list = $('themes-list');
  list.innerHTML = '';
  THEMES.forEach(function (t) {
    const owned = state.themesOwned.includes(t.id);
    const active = state.theme === t.id;
    const card = document.createElement('div');
    card.className = 'card' + (active ? ' unlocked' : '');
    card.innerHTML =
      '<div class="row"><h3>🎨 ' + t.name + '</h3><span>' + (active ? '✅ Ativo' : owned ? 'Comprado' : '💎 ' + t.price) + '</span></div>' +
      '<p>' + t.desc + '</p>';
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.type = 'button';
    btn.textContent = owned ? (active ? 'Ativo' : 'Ativar') : 'Comprar por 💎 ' + t.price;
    btn.disabled = active;
    btn.addEventListener('click', function () { buyOrEquipTheme(t.id); });
    card.appendChild(btn);
    list.appendChild(card);
  });
}

function renderRanking() {
  const listEl = $('ranking-list');
  const local = loadRanking();
  listEl.innerHTML = '';
  if (local.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Nenhuma pontuação salva ainda — jogue e salve a sua.';
    listEl.appendChild(li);
  } else {
    local.slice(0, 10).forEach(function (r, i) {
      const li = document.createElement('li');
      li.textContent = (i + 1) + '. ' + r.name + ' — ' + Number(r.clicks).toLocaleString('pt-BR') + ' cliques (' + r.date + ')';
      listEl.appendChild(li);
    });
  }
  const ms = $('ranking-milestones');
  ms.innerHTML = '';
  MILESTONES.forEach(function (m) {
    const span = document.createElement('span');
    span.className = 'milestone' + (state.clicks >= m.at ? ' reached' : '');
    span.textContent = m.label + ' (' + m.at.toLocaleString('pt-BR') + ')';
    ms.appendChild(span);
  });
  // Ranking global (API) — tenta buscar, sem quebrar se não houver backend
  apiGetRanking().then(function (remote) {
    if (remote && Array.isArray(remote)) {
      console.info('[FacePalm] ranking global recebido:', remote.length, 'entradas');
    }
  });
}

/* ---------------- Telas / navegação ---------------- */
function showGame() {
  $('screen-login').hidden = true;
  $('screen-game').hidden = false;
  render();
}

function enterGame(name) {
  if (name) state.player.name = name.slice(0, 24);
  saveState();
  showGame();
  toast('Bem-vindo(a), ' + state.player.name + '! Toque no mascote para começar.');
}

/* ---------------- Inicialização ---------------- */
function init() {
  // Login (estilo original: Usuário/Senha/Entrar)
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const name = $('input-user').value.trim();
    if (!name) { toast('Digite um nome de usuário.'); return; }
    // Sem backend: aceita localmente. Com backend, apiLogin() validaria aqui.
    apiLogin(name, $('input-pass').value).then(function () { enterGame(name); });
    enterGame(name);
  });
  $('btn-guest').addEventListener('click', function () { enterGame('Convidado'); });

  // Nome editável no jogo
  $('player-name').addEventListener('change', function (e) {
    const v = e.target.value.trim().slice(0, 24);
    if (v) { state.player.name = v; saveState(); renderRanking(); toast('Nome atualizado para ' + v + '.'); }
  });

  // Toque vs. segurar (facepalm) no mascote — com fallback de clique (v2.1).
  // Bug corrigido: depois de trocar de aba, o toque parava. Causa: o botão
  // só contava o par pointerdown→pointerup; a rolagem suave da troca de
  // aba cancelava o ponteiro (pointercancel) sem pointerup, o toque se
  // perdia em silêncio e o estado "segurando" ficava travado. Correção:
  // (1) onClick como fallback — se o pointerup se perder, o clique conta
  // a ação, com guarda pressHandled para não contar duas vezes;
  // (2) pointercancel/pointerleave limpam o toque pendente e o holding;
  // (3) a imagem nunca é remontada (squash por el.animate(), ver
  // squashMascot); (4) troca de aba com rolagem instantânea (goToTab).
  const target = $('tap-target');
  let pressStart = 0;
  let pressPos = null;
  let pressHandled = false; // true quando o pointerup já resolveu o toque
  function clearPress() {
    pressStart = 0;
    pressPos = null;
    target.classList.remove('holding');
  }
  function resolvePress() {
    if (!pressStart) return;
    const heldMs = Date.now() - pressStart;
    const pos = pressPos;
    clearPress();
    pressHandled = true;
    // Segurar >= 600ms = facepalm (+10); toque rápido = tap (+1)
    if (heldMs >= 600) doFacepalm(pos ? pos.x : undefined, pos ? pos.y : undefined);
    else doTap(pos ? pos.x : undefined, pos ? pos.y : undefined);
  }
  target.addEventListener('pointerdown', function (e) {
    pressHandled = false;
    pressStart = Date.now();
    const rect = target.getBoundingClientRect();
    pressPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    target.classList.add('holding');
  });
  target.addEventListener('pointerup', resolvePress);
  // Toque cancelado (rolagem, interrupção): limpa o estado travado.
  // Se o navegador ainda disparar click, o fallback abaixo conta a ação.
  target.addEventListener('pointercancel', clearPress);
  target.addEventListener('lostpointercapture', clearPress);
  target.addEventListener('pointerleave', function () {
    if (proxHoverTimer) { clearTimeout(proxHoverTimer); proxHoverTimer = null; }
    clearPress();
  });
  // Fallback de clique: conta o toque quando o pointerup se perdeu.
  // Teclado (Enter/Espaço) também chega aqui (detail 0 ou pointerdown ausente).
  target.addEventListener('click', function () {
    if (pressHandled) { pressHandled = false; return; }
    if (pressStart) return; // pointerup ainda vai resolver
    doTap();
  });
  target.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doTap(); }
  });
  // Facepalm por aproximação via hover no mascote (modo zona/câmera):
  // passar o dedo/mouse sobre o mascote sem clicar por 650 ms conta.
  target.addEventListener('pointerenter', function () {
    if (!proxActive || proxMode === 'sensor') return;
    if (proxHoverTimer) clearTimeout(proxHoverTimer);
    proxHoverTimer = setTimeout(function () { tryProximityFacepalm('aproximação'); }, 650);
  });

  // Botões de ação com o MESMO feedback do toque (v2.1): apertar afunda
  // o botão (scale 0,94), soltar conta a ação, o mascote faz squash e
  // o +pontos sobe dele. pointerup conta; click com detail===0 (teclado)
  // conta sem duplicar — pointercancel/pointerleave só limpam o visual.
  function wireActionButton(btn, action) {
    if (!btn) return;
    let pressed = false;
    btn.addEventListener('pointerdown', function () {
      pressed = true;
      btn.classList.add('pressed');
    });
    btn.addEventListener('pointerup', function () {
      if (!pressed) return;
      pressed = false;
      btn.classList.remove('pressed');
      const c = mascotCenter();
      action(c.x, c.y);
    });
    btn.addEventListener('pointercancel', function () {
      pressed = false;
      btn.classList.remove('pressed');
    });
    btn.addEventListener('pointerleave', function () {
      pressed = false;
      btn.classList.remove('pressed');
    });
    btn.addEventListener('click', function (e) {
      if (e.detail === 0) { // teclado / tecnologia assistiva
        const c = mascotCenter();
        action(c.x, c.y);
      }
    });
  }
  wireActionButton($('btn-shake'), function (x, y) { doShake(x, y); });
  wireActionButton($('btn-facepalm'), function (x, y) { doFacepalm(x, y); });
  $('btn-motion').addEventListener('click', enableMotion);

  // Sensor de proximidade + zona de aproximação
  $('btn-prox').addEventListener('click', enableProximity);
  $('prox-zone').addEventListener('pointerenter', function () {
    if (proxActive) tryProximityFacepalm('zona de aproximação');
  });
  $('prox-zone').addEventListener('click', function () {
    if (proxActive) tryProximityFacepalm('zona de aproximação');
  });
  window.addEventListener('devicemotion', onDeviceMotion);

  // Abas — troca com rolagem INSTANTÂNEA (v2.1). A rolagem suave
  // (behavior:'smooth') da troca de aba cancelava o toque no celular.
  function goToTab(tabId) {
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === tabId);
    });
    document.querySelectorAll('.bottom-nav button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.goto === tabId);
    });
    const panel = $(tabId);
    if (panel) panel.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
  window.FacePalmGoToTab = goToTab;
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { goToTab(tab.dataset.tab); });
  });
  document.querySelectorAll('.bottom-nav button').forEach(function (btn) {
    btn.addEventListener('click', function () { goToTab(btn.dataset.goto); });
  });

  // Ranking e reset
  $('btn-save-ranking').addEventListener('click', saveRankingEntry);
  $('btn-reset').addEventListener('click', function () {
    if (!window.confirm('Apagar todo o progresso local e recomeçar?')) return;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(RANKING_KEY); } catch (e) { /* ignore */ }
    location.reload();
  });

  // Exportar / importar save: botões criados ao lado do Reset, no cabeçalho.
  // Exportar baixa o JSON do save; importar abre o seletor de arquivo.
  const resetBtn = $('btn-reset');
  if (resetBtn && resetBtn.parentNode) {
    const btnExport = document.createElement('button');
    btnExport.id = 'btn-export-save';
    btnExport.className = 'btn btn-small';
    btnExport.type = 'button';
    btnExport.title = 'Baixar o progresso como arquivo JSON';
    btnExport.textContent = 'Exportar save';
    btnExport.addEventListener('click', exportSave);
    resetBtn.parentNode.insertBefore(btnExport, resetBtn.nextSibling);
    const btnImport = document.createElement('button');
    btnImport.id = 'btn-import-save';
    btnImport.className = 'btn btn-small';
    btnImport.type = 'button';
    btnImport.title = 'Restaurar o progresso de um arquivo JSON';
    btnImport.textContent = 'Importar save';
    const fileInput = document.createElement('input');
    fileInput.id = 'import-save-input';
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.hidden = true;
    fileInput.addEventListener('change', function () {
      importSave(fileInput.files && fileInput.files[0]);
      fileInput.value = '';
    });
    btnImport.addEventListener('click', function () { fileInput.click(); });
    resetBtn.parentNode.insertBefore(btnImport, btnExport.nextSibling);
    resetBtn.parentNode.appendChild(fileInput);
  }

  // Toque automático: 1 tick por segundo
  setInterval(function () {
    if (state.shop.auto > 0 && !$('screen-game').hidden) {
      const v = state.shop.auto * tapValue(state);
      // Toque automático conta como clique, mas não como toque manual (missão de toques)
      state.clicks += v;
      state.coins += v;
      state.stats.totalEarned += v;
      checkLevelUp();
      checkAchievements();
      saveState();
      render();
    }
    if (isTurboActive(state)) render();
  }, 1000);

  // Se já houver save com nome, pré-preenche o login
  if (state.player.name && state.player.name !== 'Jogador') {
    $('input-user').value = state.player.name;
  }
  render();
}

// Expõe lógica pura para testes automatizados (node / navegador)
if (typeof window !== 'undefined') {
  window.FacePalm = {
    state: function () { return state; },
    tapValue: tapValue, shakeValue: shakeValue, facepalmValue: facepalmValue,
    levelOf: levelOf, shopPrice: shopPrice, SHOP: SHOP, MISSIONS: MISSIONS,
    ACHIEVEMENTS: ACHIEVEMENTS, THEMES: THEMES, MILESTONES: MILESTONES,
    isValidSave: isValidSave,
  };
  document.addEventListener('DOMContentLoaded', init);
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { tapValue: tapValue, shakeValue: shakeValue, facepalmValue: facepalmValue, levelOf: levelOf, shopPrice: shopPrice, defaultState: defaultState, isValidSave: isValidSave, SHOP: SHOP, MISSIONS: MISSIONS, ACHIEVEMENTS: ACHIEVEMENTS, THEMES: THEMES, MILESTONES: MILESTONES };
}
