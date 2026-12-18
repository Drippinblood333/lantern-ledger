// Lantern Ledger — an original card duel in five lights.
// You are the lamplighter. Five Keepers hold the harbour lights; beat each
// Keeper at cards, draft one card from their ledger, and light all five.
// Rules in short: spend lantern-oil (energy) to play creatures and spells,
// attack with ready creatures, mind the suit ledger — two cards of one suit
// in a turn kindle a bonus. Keyboard: 1-7 play a card, Space ends the turn.

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 20261218) >>> 0;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- card pool
// suit, glyph, cost, attack, health, keyword, text, effect
const POOL = [
  ['Ember Fox', 'ember', '🦊', 1, 2, 1, '', 'Quick paws, quicker sparks.'],
  ['Cinder Imp', 'ember', '🔥', 2, 3, 2, '', 'It giggles when the oil catches.'],
  ['Ashwing Moth', 'ember', '🦋', 2, 2, 3, 'ward', 'Ward: the first harm each turn is shrugged off.'],
  ['Forge Hound', 'ember', '🐺', 3, 4, 3, '', 'Bred beside the harbour forge.'],
  ['Magma Tortoise', 'ember', '🐢', 4, 3, 7, 'guard', 'Guard: foes must deal with it first.'],
  ['Phoenix Ledger', 'ember', '🪶', 5, 6, 5, '', 'Every debt, burned and reborn.'],
  ['Tide Minnow', 'tide', '🐟', 1, 1, 2, '', 'Small fish, long memory.'],
  ['Harbour Seal', 'tide', '🦭', 2, 2, 4, 'guard', 'Guard: foes must deal with it first.'],
  ['Mist Heron', 'tide', '🪽', 3, 3, 4, 'ward', 'Ward: the first harm each turn is shrugged off.'],
  ['Reef Knight', 'tide', '🐙', 4, 5, 4, '', 'Eight arms, one oath.'],
  ['Old Current', 'tide', '🌊', 5, 5, 8, 'guard', 'Guard. The tide keeps its own ledger.'],
  ['Thorn Sprite', 'thorn', '🌱', 1, 2, 2, '', 'It roots where it lands.'],
  ['Bramble Boar', 'thorn', '🐗', 3, 4, 4, '', 'Charges first, apologises never.'],
  ['Mossback Elk', 'thorn', '🦌', 4, 4, 6, 'ward', 'Ward: the first harm each turn is shrugged off.'],
  ['Hedge Witch', 'thorn', '🦉', 3, 3, 3, 'draw', 'When played: draw a card.'],
  ['Ancient Yew', 'thorn', '🌳', 6, 6, 9, 'guard', 'Guard. Older than the harbour.'],
  ['Star Moth', 'star', '✨', 1, 1, 1, 'draw', 'When played: draw a card.'],
  ['Comet Cat', 'star', '🐈', 2, 3, 2, '', 'It lands exactly once a year.'],
  ['Moon Archivist', 'star', '🦉', 3, 2, 5, 'draw', 'When played: draw a card.'],
  ['Void Herald', 'star', '☄️', 5, 7, 4, '', 'It announces nothing, loudly.'],
  ['First Lantern', 'star', '🏮', 6, 5, 8, 'ward', 'Ward. The light the others copy.'],
];
const SPELLS = [
  ['Kindle', 'ember', '🕯️', 1, 'Deal 3 damage to the Keeper.', 'burn'],
  ['Oil Slick', 'ember', '🛢️', 2, 'Deal 2 damage to every foe creature.', 'sweep'],
  ['Second Wind', 'tide', '🍃', 1, 'Heal 5 and gain 3 shield.', 'mend'],
  ['Deep Breath', 'tide', '💨', 2, 'Draw 2 cards.', 'study'],
  ['Thorn Volley', 'thorn', '🌵', 2, 'Deal 4 damage to the Keeper.', 'volley'],
  ['Rootbind', 'thorn', '🪢', 1, 'Your creatures gain +1/+1.', 'grow'],
  ['Starfall', 'star', '🌠', 3, 'Deal 5 damage to the Keeper.', 'starfall'],
  ['Wish', 'star', '⭐', 2, 'Gain 2 oil this turn and draw a card.', 'wish'],
];
const byName = {};
for (const [name, suit, glyph, cost, atk, hp, kw, text] of POOL)
  byName[name] = { name, suit, glyph, cost, atk, hp, kw, text, kind: 'creature' };
for (const [name, suit, glyph, cost, text, fx] of SPELLS)
  byName[name] = { name, suit, glyph, cost, text, fx, kind: 'spell' };
const rarity = (c) => (c.cost >= 6 ? 'legend' : c.cost >= 4 ? 'rare' : '');

const KEEPERS = [
  { name: 'Maren, First Keeper', face: '🧕', hp: 20, line: 'Mind the oil, lamplighter. It is not endless.' },
  { name: 'Old Tobin of the Tide', face: '🧔', hp: 24, line: 'The tide always collects. So do I.' },
  { name: 'Sister Bramble', face: '🧙', hp: 27, line: 'Every thorn here remembers a name.' },
  { name: 'The Star Cartographer', face: '👳', hp: 30, line: 'I have charted your defeat already.' },
  { name: 'Keeper of the First Light', face: '👑', hp: 34, line: 'Light it, then. If your hands are steady.' },
];
const starterDeck = () => [
  'Ember Fox', 'Ember Fox', 'Cinder Imp', 'Tide Minnow', 'Harbour Seal', 'Thorn Sprite',
  'Bramble Boar', 'Comet Cat', 'Star Moth', 'Kindle', 'Second Wind', 'Forge Hound',
  'Mist Heron', 'Hedge Witch', 'Thorn Volley', 'Deep Breath', 'Ashwing Moth', 'Reef Knight',
];

// ------------------------------------------------------------------- state
let S = null;
function newCampaign() {
  S = { duel: 0, deck: starterDeck(), lit: 0, coins: 0, sound: true, wins: 0 };
  showTitle();
}
function startDuel() {
  const k = KEEPERS[S.duel];
  S.foe = { ...k, maxHp: k.hp, shield: 0, board: [], hand: 4, energy: 0, maxEnergy: 0 };
  S.you = { name: 'You, the Lamplighter', face: '🧑', hp: 26, maxHp: 26, shield: 0, board: [], energy: 0, maxEnergy: 0 };
  S.draw = shuffle([...S.deck]); S.discard = []; S.hand = [];
  S.turn = 0; S.selected = null; S.busy = false; S.over = false; S.suitsThisTurn = {};
  for (let i = 0; i < 4; i++) drawCard(true);
  log(`— Duel ${S.duel + 1}: ${k.name} —`);
  log(`“${k.line}”`);
  hideOverlay(); banner(`DUEL ${S.duel + 1}`);
  beginYourTurn();
}
function drawCard(silent) {
  if (!S.draw.length) { S.draw = shuffle(S.discard); S.discard = []; if (!S.draw.length) return; }
  if (S.hand.length >= 7) { log('Your hand is full; a card slips away.'); S.discard.push(S.draw.pop()); return; }
  S.hand.push(S.draw.pop());
  if (!silent) sfx(660, .06, 'sine');
}

// ------------------------------------------------------------------- audio
let AC = null;
function sfx(freq, dur = .12, type = 'triangle', vol = .12) {
  if (!S?.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const chord = (notes) => notes.forEach((n, i) => setTimeout(() => sfx(n, .35, 'sine', .1), i * 110));

// ------------------------------------------------------------------- turns
function beginYourTurn() {
  S.turn++; S.busy = false; S.selected = null; S.suitsThisTurn = {};
  S.you.maxEnergy = Math.min(6, 2 + S.turn); S.you.energy = S.you.maxEnergy;
  for (const c of S.you.board) { c.ready = true; c.wardUp = c.kw === 'ward'; }
  drawCard(true);
  banner(S.turn === 1 ? 'YOUR TURN' : `TURN ${S.turn}`);
  render();
}
function kindleCheck(suit) {
  S.suitsThisTurn[suit] = (S.suitsThisTurn[suit] || 0) + 1;
  if (S.suitsThisTurn[suit] === 2) {
    const bonus = { ember: 'Ember kindled: 2 damage to the Keeper!',
      tide: 'Tide kindled: heal 3!', thorn: 'Thorn kindled: your creatures +0/+2!',
      star: 'Star kindled: draw a card!' }[suit];
    log('✦ ' + bonus); banner('SUIT KINDLED ✦'); chord([523, 659, 784]);
    if (suit === 'ember') hurtFoe(2);
    if (suit === 'tide') healYou(3);
    if (suit === 'thorn') for (const c of S.you.board) { c.hp += 2; c.maxHp += 2; }
    if (suit === 'star') drawCard();
  }
}
function playCard(i) {
  if (S.busy || S.over) return;
  const name = S.hand[i], c = byName[name];
  if (!c || c.cost > S.you.energy) { sfx(160, .15, 'square', .06); return; }
  if (c.kind === 'creature' && S.you.board.length >= 5) { log('Your side of the table is full.'); return; }
  S.hand.splice(i, 1); S.you.energy -= c.cost; S.discard.push(name);
  sfx(440 + c.cost * 60, .14);
  if (c.kind === 'creature') {
    S.you.board.push({ ...c, maxHp: c.hp, ready: false, wardUp: c.kw === 'ward', id: Math.random() });
    log(`You play ${c.name} (${c.atk}/${c.hp}).`);
    if (c.kw === 'draw') drawCard();
  } else {
    log(`You cast ${c.name}.`); castSpell(c);
  }
  kindleCheck(c.suit);
  render(); checkEnd();
}
function castSpell(c) {
  if (c.fx === 'burn') hurtFoe(3);
  if (c.fx === 'volley') hurtFoe(4);
  if (c.fx === 'starfall') hurtFoe(5);
  if (c.fx === 'sweep') { for (const m of [...S.foe.board]) damageCreature(S.foe, m, 2); }
  if (c.fx === 'mend') { healYou(5); S.you.shield += 3; }
  if (c.fx === 'study') { drawCard(); drawCard(); }
  if (c.fx === 'grow') for (const m of S.you.board) { m.atk += 1; m.hp += 1; m.maxHp += 1; }
  if (c.fx === 'wish') { S.you.energy += 2; drawCard(); }
}
function healYou(n) { S.you.hp = Math.min(S.you.maxHp, S.you.hp + n); floater('youBar', `+${n}`, 'heal'); }
function hurtFoe(n) {
  const blocked = Math.min(S.foe.shield, n); S.foe.shield -= blocked;
  S.foe.hp -= (n - blocked); floater('foeBar', `-${n}`); sfx(220, .18, 'sawtooth', .08);
}
function hurtYou(n) {
  const blocked = Math.min(S.you.shield, n); S.you.shield -= blocked;
  S.you.hp -= (n - blocked); floater('youBar', `-${n}`); sfx(180, .2, 'sawtooth', .09);
}
function damageCreature(owner, m, n) {
  if (m.wardUp && n > 0) { m.wardUp = false; log(`${m.name}'s ward shrugs it off.`); return; }
  m.hp -= n;
  if (m.hp <= 0) { owner.board = owner.board.filter((x) => x !== m); log(`${m.name} is snuffed out.`); sfx(140, .25, 'square', .07); }
}
function attack(attacker, target) { // target: creature or 'face'
  attacker.ready = false; S.selected = null;
  if (target === 'face') { log(`${attacker.name} strikes the Keeper for ${attacker.atk}.`); hurtFoe(attacker.atk); }
  else {
    log(`${attacker.name} clashes with ${target.name}.`);
    damageCreature(S.foe, target, attacker.atk);
    damageCreature(S.you, attacker, target.atk);
  }
  render(); checkEnd();
}
const guardsUp = () => S.foe.board.some((m) => m.kw === 'guard');

async function endTurn() {
  if (S.busy || S.over) return;
  S.busy = true; S.selected = null; banner('KEEPER’S TURN'); render();
  await wait(650);
  const foe = S.foe;
  foe.maxEnergy = Math.min(6, 2 + S.turn + Math.floor(S.duel / 2)); foe.energy = foe.maxEnergy;
  for (const c of foe.board) { c.ready = true; c.wardUp = c.kw === 'ward'; }
  // The Keeper plays from a pool that grows meaner each duel.
  const pool = POOL.filter((p) => p[3] <= foe.maxEnergy && p[3] >= 1)
    .filter((p) => S.duel > 0 || p[3] <= 4);
  let guard = 0;
  while (foe.energy > 0 && foe.board.length < 5 && guard++ < 4) {
    const affordable = pool.filter((p) => p[3] <= foe.energy);
    if (!affordable.length || (foe.board.length >= 3 && rnd() < .35)) break;
    const p = pick(affordable); const c = byName[p[0]];
    foe.energy -= c.cost;
    foe.board.push({ ...c, maxHp: c.hp, ready: false, wardUp: c.kw === 'ward', id: Math.random() });
    log(`${foe.name.split(',')[0]} plays ${c.name} (${c.atk}/${c.hp}).`);
    sfx(330, .12); render(); await wait(560);
  }
  if (foe.energy >= 2 && rnd() < .4 + S.duel * .08) { // a Keeper spell
    foe.energy -= 2;
    if (rnd() < .5) { log('The Keeper hurls a cinder at you.'); hurtYou(2 + Math.floor(S.duel / 2)); }
    else { foe.shield += 3; log('The Keeper raises a glass shield.'); }
    render(); await wait(560);
  }
  for (const m of [...foe.board]) {
    if (!m.ready || S.over) continue;
    m.ready = false;
    const myGuards = S.you.board.filter((x) => x.kw === 'guard');
    const killable = S.you.board.filter((x) => x.hp <= m.atk && !x.wardUp)
      .sort((a, b) => b.atk - a.atk)[0];
    if (myGuards.length) {
      const g = myGuards[0]; log(`${m.name} crashes into your ${g.name}.`);
      damageCreature(S.you, g, m.atk); damageCreature(foe, m, g.atk);
    } else if (killable && (killable.atk >= 3 || rnd() < .6)) {
      log(`${m.name} picks off your ${killable.name}.`);
      damageCreature(S.you, killable, m.atk); damageCreature(foe, m, killable.atk);
    } else { log(`${m.name} strikes you for ${m.atk}.`); hurtYou(m.atk); }
    render(); if (checkEnd()) return;
    await wait(620);
  }
  foe.hand = Math.min(7, foe.hand + 1);
  beginYourTurn();
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function checkEnd() {
  if (S.over) return true;
  if (S.foe.hp <= 0) { S.over = true; S.wins++; S.lit = S.duel + 1; S.coins += 40 + S.duel * 25;
    chord([523, 659, 784, 1047]); setTimeout(showDraft, 900); render(); return true; }
  if (S.you.hp <= 0) { S.over = true; sfx(110, .8, 'sawtooth', .1); setTimeout(showDefeat, 900); render(); return true; }
  return false;
}

// ------------------------------------------------------------------ render
function cardHTML(c, opts = {}) {
  const stats = c.kind === 'creature'
    ? `<div class="stats"><span class="stat atk">${c.atk}</span><span class="stat def">${c.hp}</span></div>` : '';
  const kw = c.kw ? `<span class="kw">${c.kw.toUpperCase()}</span>` : '';
  return `<div class="cost">${c.cost}</div>${kw}
    <div class="art">${c.glyph}</div>
    <div class="cname">${c.name}</div>
    <div class="kind">${c.suit} · ${c.kind}</div>
    <div class="text">${c.text}</div>${stats}`;
}
function heroHTML(h, isFoe) {
  const orbs = isFoe ? '' : `<div class="orbs" title="Lantern-oil">${Array.from({ length: S.you.maxEnergy },
    (_, i) => `<span class="orb ${i < S.you.energy ? 'on' : ''}">${i < S.you.energy ? '✦' : ''}</span>`).join('')}</div>`;
  const target = isFoe && S.selected && !guardsUp() ? 'targetable' : '';
  return `<div class="portrait ${target}" data-face="${isFoe ? 'foe' : 'you'}">${h.face}</div>
    <div class="plate"><div class="name">${h.name} <span class="shield">${h.shield ? '🛡 ' + h.shield : ''}</span></div>
    <div class="sub">${isFoe ? 'Keeper of light ' + (S.duel + 1) + ' of 5' : 'Lamplighter · turn ' + S.turn} — ❤ ${Math.max(0, h.hp)} / ${h.maxHp}</div>
    <div class="hpbar"><div class="hpfill" style="width:${Math.max(0, h.hp / h.maxHp * 100)}%"></div></div></div>${orbs}`;
}
function boardHTML(board, mine) {
  let html = board.map((m) => {
    const cls = ['card', 'mini', 'suit-' + m.suit, rarity(m),
      mine && m.ready && !S.busy ? 'ready' : '', mine && !m.ready ? 'sleepy' : '',
      S.selected === m ? 'selected' : '',
      !mine && S.selected && (m.kw === 'guard' || !guardsUp()) ? 'targetable' : '',
      m.hp < m.maxHp ? 'hurt' : ''].join(' ');
    return `<div class="${cls}" data-board="${mine ? 'you' : 'foe'}:${m.id}" title="${m.name} — ${m.text}">${cardHTML(m)}</div>`;
  }).join('');
  for (let i = board.length; i < 5; i++) html += '<div class="slot">✦</div>';
  return html;
}
function render() {
  if (!S.you) return;
  $('foeBar').innerHTML = heroHTML(S.foe, true);
  $('youBar').innerHTML = heroHTML(S.you, false);
  $('foeRow').innerHTML = boardHTML(S.foe.board, false);
  $('youRow').innerHTML = boardHTML(S.you.board, true);
  $('foeHand').innerHTML = Array.from({ length: S.foe.hand }, () => '<div class="back">🏮</div>').join('');
  const n = S.hand.length;
  $('hand').innerHTML = S.hand.map((name, i) => {
    const c = byName[name], rot = (i - (n - 1) / 2) * 4, lift = Math.abs(i - (n - 1) / 2) * 7;
    const cls = ['card', 'suit-' + c.suit, rarity(c),
      c.cost <= S.you.energy && !S.busy ? 'playable' : 'unplayable'].join(' ');
    return `<div class="${cls}" data-hand="${i}" style="transform:rotate(${rot}deg) translateY(${lift}px)"
      title="Key ${i + 1}">${cardHTML(c)}</div>`;
  }).join('');
  $('lanterns').textContent = '🏮'.repeat(S.lit) + '·'.repeat(5 - S.lit);
  $('duelInfo').textContent = `Duel ${Math.min(5, S.duel + 1)} of 5 · purse ${S.coins} coins`;
  $('deckInfo').textContent = `${S.draw.length} cards`;
  $('discardInfo').textContent = `${S.discard.length} in the discard · deck of ${S.deck.length}`;
  $('ledger').innerHTML = ['ember', 'tide', 'thorn', 'star'].map((s) =>
    `${{ ember: '🔥', tide: '🌊', thorn: '🌿', star: '✨' }[s]} ${s}: ${S.suitsThisTurn[s] || 0}/2`).join('<br>')
    + '<br><i>Two of a suit in one turn kindles a bonus.</i>';
  $('endTurn').disabled = S.busy || S.over;
  $('hint').textContent = S.over ? 'The duel is decided…'
    : S.busy ? 'The Keeper is thinking…'
    : S.selected ? (guardsUp() ? 'A Guard blocks the way — strike it first. (click again to cancel)'
        : 'Choose a target: a foe creature, or the Keeper’s portrait.')
    : 'Click a glowing card to play it · click a ready creature, then a target · Space = end turn';
  $('status').textContent = $('hint').textContent;
  bindTable();
}
function bindTable() {
  document.querySelectorAll('[data-hand]').forEach((el) =>
    el.onclick = () => playCard(Number(el.dataset.hand)));
  document.querySelectorAll('[data-board]').forEach((el) => el.onclick = () => {
    const [side, id] = el.dataset.board.split(':');
    if (S.busy || S.over) return;
    if (side === 'you') {
      const m = S.you.board.find((x) => String(x.id) === id);
      if (m?.ready) { S.selected = S.selected === m ? null : m; sfx(880, .07); render(); }
    } else if (S.selected) {
      const m = S.foe.board.find((x) => String(x.id) === id);
      if (m && (m.kw === 'guard' || !guardsUp())) attack(S.selected, m);
      else log('A Guard creature blocks that path.');
    }
  });
  const face = document.querySelector('[data-face="foe"]');
  if (face) face.onclick = () => {
    if (S.selected && !guardsUp() && !S.busy) attack(S.selected, 'face');
    else if (S.selected) log('A Guard creature blocks the Keeper.');
  };
}
let logLines = [];
function log(msg) {
  logLines.unshift(msg); logLines = logLines.slice(0, 9);
  $('log').innerHTML = logLines.map((l) => `<div>${l}</div>`).join('');
}
let bannerTimer = null;
function banner(text) {
  const b = $('banner'); b.textContent = text; b.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 1150);
}
function floater(anchorId, text, cls = '') {
  const a = $(anchorId).getBoundingClientRect(), t = $('table').getBoundingClientRect();
  const scale = t.width / 1280;
  const el = document.createElement('div');
  el.className = 'floater ' + cls; el.textContent = text;
  el.style.left = ((a.left - t.left) / scale + 30) + 'px';
  el.style.top = ((a.top - t.top) / scale - 8) + 'px';
  $('table').appendChild(el); setTimeout(() => el.remove(), 1100);
}

// ----------------------------------------------------------------- screens
function showOverlay(html) { const o = $('overlay'); o.innerHTML = html; o.hidden = false; }
function hideOverlay() { $('overlay').hidden = true; }
function showTitle() {
  // A dressed table behind the title, so the cover shot shows the game.
  S.you = { name: 'You, the Lamplighter', face: '🧑', hp: 26, maxHp: 26, shield: 3, board: [], energy: 4, maxEnergy: 5 };
  S.foe = { ...KEEPERS[0], maxHp: KEEPERS[0].hp, shield: 0, board: [], hand: 5 };
  S.draw = S.deck.slice(6); S.discard = []; S.hand = ['Phoenix Ledger', 'Kindle', 'Harbour Seal', 'Comet Cat', 'Starfall'];
  S.turn = 3; S.selected = null; S.busy = true; S.over = false; S.suitsThisTurn = { ember: 1, star: 1 };
  S.you.board = ['Forge Hound', 'Mist Heron'].map((n) => ({ ...byName[n], maxHp: byName[n].hp, ready: true, id: Math.random() }));
  S.foe.board = ['Bramble Boar', 'Tide Minnow'].map((n) => ({ ...byName[n], maxHp: byName[n].hp, ready: false, id: Math.random() }));
  logLines = ['The harbour waits for its five lights.']; log('Five Keepers. One ledger. Your move, lamplighter.');
  render();
  showOverlay(`<div class="sheet">
    <div class="lamp">🏮</div><h1>LANTERN LEDGER</h1>
    <div class="tag">A duel of five lights — out-play the Keepers, draft their cards, relight the harbour.</div>
    <div class="rules">
      <div class="rule"><b>✦ Spend oil, play cards</b><span>Creatures take the table; spells strike, mend and draw. Ready creatures attack foe creatures — or the Keeper.</span></div>
      <div class="rule"><b>🔥 Kindle the suits</b><span>Two Ember, Tide, Thorn or Star cards in one turn kindle a bonus: burn, heal, toughen or draw.</span></div>
      <div class="rule"><b>🏮 Five duels, one deck</b><span>Beat a Keeper, draft 1 of 3 cards into your deck, and face the next, stronger light.</span></div>
    </div>
    <button class="big-btn" id="startBtn">Light the first lantern ⏵</button>
    <div class="small">Mouse or keys 1–7 to play · Space ends your turn · Guards must be dealt with first · Wards shrug off one hit</div>
  </div>`);
  $('startBtn').onclick = () => { sfx(784, .2); startDuel(); };
}
function showDraft() {
  if (S.duel >= 4) return showVictory();
  const offers = shuffle(Object.keys(byName).filter((n) => byName[n].cost >= 3)).slice(0, 3);
  showOverlay(`<div class="sheet">
    <div class="lamp">🏮</div><h2>Light ${S.duel + 1} relit!</h2>
    <div class="tag">${KEEPERS[S.duel].name} bows out. Draft one card from their ledger into your deck (${S.deck.length} cards, purse ${S.coins} coins).</div>
    <div class="draft">${offers.map((n) => { const c = byName[n];
      return `<div class="card suit-${c.suit} ${rarity(c)}" data-draft="${n}">${cardHTML(c)}</div>`; }).join('')}</div>
    <div class="small">Next: ${KEEPERS[S.duel + 1].name} — ${KEEPERS[S.duel + 1].hp} health, meaner cards.</div>
  </div>`);
  document.querySelectorAll('[data-draft]').forEach((el) => el.onclick = () => {
    S.deck.push(el.dataset.draft); log(`Drafted ${el.dataset.draft}.`);
    S.duel++; chord([659, 784]); startDuel();
  });
}
function showVictory() {
  showOverlay(`<div class="sheet">
    <div class="lamp">🏮🏮🏮🏮🏮</div><h1>THE HARBOUR LIT</h1>
    <div class="tag">All five lights burn again, and the ledger balances. Final purse: ${S.coins} coins · deck of ${S.deck.length} cards.</div>
    <div class="rules"><div class="rule"><b>✦ Well played</b><span>Five Keepers beaten in one run. Shuffle up and defend the lights again — the Keepers remember your deck.</span></div></div>
    <button class="big-btn" onclick="location.reload()">Play again ⏵</button>
  </div>`);
}
function showDefeat() {
  showOverlay(`<div class="sheet">
    <div class="lamp">🌑</div><h1 style="color:#b9c6d8">THE LIGHT GOES OUT</h1>
    <div class="tag">${KEEPERS[S.duel].name} keeps light ${S.duel + 1}. You lit ${S.lit} of 5 and earned ${S.coins} coins.</div>
    <div class="rules"><div class="rule"><b>🕯️ Lamplighter’s notes</b><span>Trade early, guard your health, and kindle a suit every turn you can — the bonuses compound across five duels.</span></div></div>
    <button class="big-btn" id="retryBtn">Relight and retry ⏵</button>
    <div class="small">Your drafted deck is kept for the retry.</div>
  </div>`);
  $('retryBtn').onclick = () => { S.you.hp = S.you.maxHp; startDuel(); };
}

// ------------------------------------------------------------- shot states
function shotState(kind) {
  newCampaign();
  if (kind === 'title') return;
  hideOverlay();
  S.duel = kind === 'draft' ? 1 : 2; S.lit = S.duel; S.coins = 145;
  const k = KEEPERS[S.duel];
  S.foe = { ...k, hp: kind === 'victory' ? 0 : 17, maxHp: k.hp, shield: 3, hand: 5, board: [] };
  S.you = { name: 'You, the Lamplighter', face: '🧑', hp: 19, maxHp: 26, shield: 4, energy: 3, maxEnergy: 5, board: [] };
  S.draw = S.deck.slice(5); S.discard = ['Kindle', 'Ember Fox'];
  S.hand = ['Phoenix Ledger', 'Starfall', 'Harbour Seal', 'Comet Cat', 'Second Wind'];
  S.turn = 6; S.selected = null; S.busy = false; S.over = false; S.suitsThisTurn = { ember: 1, tide: 1, star: 0, thorn: 0 };
  S.you.board = [['Forge Hound', 4, 2], ['Mist Heron', 3, 4], ['Ancient Yew', 6, 7]]
    .map(([n, a, h]) => ({ ...byName[n], atk: a, hp: h, maxHp: byName[n].hp, ready: true, wardUp: byName[n].kw === 'ward', id: Math.random() }));
  S.foe.board = [['Magma Tortoise', 3, 5], ['Reef Knight', 5, 3], ['Comet Cat', 3, 2]]
    .map(([n, a, h]) => ({ ...byName[n], atk: a, hp: h, maxHp: byName[n].hp, ready: false, id: Math.random() }));
  logLines = [];
  log('You cast Kindle.'); log('✦ Ember kindled: 2 damage to the Keeper!');
  log('Forge Hound clashes with Reef Knight.'); log('Sister Bramble plays Magma Tortoise (3/7).');
  render();
  if (kind === 'draft') { S.over = true; showDraft(); }
  if (kind === 'victory') { S.duel = 4; S.lit = 5; S.coins = 390; render(); showVictory(); }
  if (kind === 'defeat') { S.you.hp = 0; render(); showDefeat(); }
}

// -------------------------------------------------------------------- boot
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  document.documentElement.style.setProperty('--fit', s);
}
addEventListener('resize', fit); fit();
$('endTurn').onclick = endTurn;
$('soundBtn').onclick = () => { S.sound = !S.sound; $('soundBtn').textContent = S.sound ? '♪ Sound on' : '♪ Sound off'; };
addEventListener('keydown', (e) => {
  if (!$('overlay').hidden) { if (e.key === 'Enter') $('startBtn')?.click(); return; }
  if (e.key === ' ') { e.preventDefault(); endTurn(); }
  const n = Number(e.key);
  if (n >= 1 && n <= 7) playCard(n - 1);
});
const shot = params.get('shot');
if (shot) shotState(shot); else newCampaign();
