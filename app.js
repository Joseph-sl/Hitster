/* Hitster Web — Pass & Play en un solo celular */
(function () {
  "use strict";

  const LEGACY_SAVE_KEY = "hitster-web-save-v1";
  const SAVES_KEY = "hitster-web-saves-v2"; // { groupId: estado de la partida en pausa }
  const GROUPS_KEY = "hitster-web-groups-v1";
  const DRAFT_KEY = "hitster-web-players-v1"; // jugadores de un grupo nuevo aún sin guardar
  const SETTINGS_KEY = "hitster-web-settings-v2";
  const MAX_TOKENS = 5;
  const SWAP_COST = 1;
  const BUY_COST = 3;
  const STEAL_COST = 1;
  const MODE_TOKENS = { original: 2, pro: 2, expert: 2, coop: 5 };
  const MODE_NAMES = {
    original: "Original",
    pro: "Pro",
    expert: "Experto",
    coop: "Cooperativo",
  };
  const NEW_GROUP = "__new__";

  const $ = (id) => document.getElementById(id);
  const el = {
    setup: $("setup-screen"),
    game: $("game-screen"),
    winner: $("winner-screen"),
    resumeBanner: $("resume-banner"),
    resumeList: $("resume-list"),
    mode: $("mode-select"),
    deck: $("deck-select"),
    decades: $("decade-select"),
    deckCount: $("deck-count"),
    target: $("target-select"),
    targetCustomField: $("target-custom-field"),
    targetCustom: $("target-custom"),
    groupSelect: $("group-select"),
    groupInfo: $("group-info"),
    groupRecord: $("group-record"),
    groupHint: $("group-hint"),
    playersList: $("players-list"),
    playersTitle: $("players-title"),
    newPlayer: $("new-player-input"),
    turnName: $("turn-player-name"),
    turnCards: $("turn-player-cards"),
    turnTokens: $("turn-player-tokens"),
    deckRemaining: $("deck-remaining"),
    status: $("player-status"),
    playPause: $("btn-play-pause"),
    restart: $("btn-restart-audio"),
    skip20: $("btn-skip-20"),
    swap: $("btn-swap-song"),
    buy: $("btn-buy-card"),
    errorSkip: $("btn-error-skip"),
    errorActions: $("error-actions"),
    errorOpen: $("btn-error-open"),
    errorSpotify: $("btn-error-spotify"),
    sayHint: $("say-it-hint"),
    revealChecks: $("reveal-checks"),
    timeline: $("timeline-container"),
    actionPanel: $("action-panel"),
    slotLabel: $("selected-slot-label"),
    bonusTitleLabel: $("bonus-title-label"),
    titleChoices: $("title-choices"),
    exactYearLabel: $("exact-year-label"),
    passModal: $("pass-modal"),
    passName: $("pass-name"),
    passInfo: $("pass-info"),
    exactRow: $("exact-year-row"),
    stealsSection: $("steals-section"),
    openSteal: $("btn-open-steal"),
    stealsList: $("steals-list"),
    reveal: $("btn-reveal"),
    revealPanel: $("reveal-panel"),
    revealBadge: $("reveal-badge"),
    revealYear: $("reveal-year"),
    revealTitle: $("reveal-title"),
    revealArtist: $("reveal-artist"),
    revealLink: $("reveal-yt-link"),
    revealYtm: $("reveal-ytm-link"),
    revealSpotify: $("reveal-spotify-link"),
    revealSummary: $("reveal-summary"),
    nextTurn: $("btn-next-turn"),
    winnerTitle: $("winner-title"),
    winnerSubtitle: $("winner-subtitle"),
    standings: $("final-standings"),
    finalGroup: $("final-group"),
    stealModal: $("steal-modal"),
    stealPlayer: $("steal-player-select"),
    stealSlot: $("steal-slot-select"),
    scoreModal: $("scoreboard-modal"),
    scoreBody: $("scoreboard-body"),
    helpModal: $("help-modal"),
    groupModal: $("group-modal"),
    groupModalTitle: $("group-modal-title"),
    groupModalBody: $("group-modal-body"),
    importFile: $("import-file"),
    toast: $("toast"),
  };

  /* ---------------- Utilidades ---------------- */

  function loadJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      /* almacenamiento lleno o modo privado: el juego sigue sin guardar */
      return false;
    }
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  // Azar criptográfico (mejor que Math.random) y sin sesgo de módulo.
  function randInt(n) {
    if (n <= 1) return 0;
    if (window.crypto && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / n) * n;
      let x;
      do {
        crypto.getRandomValues(buf);
        x = buf[0];
      } while (x >= limit);
      return x % n;
    }
    return Math.floor(Math.random() * n);
  }

  // Fisher–Yates: todas las permutaciones son igual de probables.
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function uid() {
    return Date.now().toString(36) + randInt(1e9).toString(36);
  }

  function normText(s) {
    return String(s || "")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/\s(feat\.?|ft\.?|featuring|with|con|x)\s.*$/, " ")
      .replace(/[^a-z0-9]/g, "");
  }

  // Identifica una canción aunque venga de categorías distintas (otro video, tildes, "feat.", etc.).
  function songKey(s) {
    const firstArtist = String(s.artist || "").split(/,|&| y | and | x | ft\.| feat\./i)[0];
    return normText(s.title) + "|" + normText(firstArtist);
  }

  let toastTimer = null;
  function toast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), ms || 2800);
  }

  function show(screen) {
    [el.setup, el.game, el.winner].forEach((s) => s.classList.toggle("hidden", s !== screen));
    window.scrollTo(0, 0);
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
    } catch (e) {
      return new Date(ts).toDateString();
    }
  }

  function plural(n, one, many) {
    return `${n} ${n === 1 ? one : many}`;
  }

  /* ---------------- Mazos / categorías ---------------- */

  function officialDeck(key) {
    const all = window.SONGS_OFICIAL || [];
    const idx = (window.DECKS_OFICIAL || {})[key] || [];
    return idx.map((i) => {
      const r = all[i];
      return r && { title: r[0], artist: r[1], year: r[2], youtubeId: r[3], start: r[4] || 0 };
    }).filter(Boolean);
  }

  const DECKS = [
    { key: "original", name: "Original", icon: "🌎", desc: "Éxitos internacionales de todas las épocas",
      songs: () => (window.SONGS || []).concat(officialDeck("original")) },
    { key: "mainstream", name: "Original mainstream", icon: "⭐", desc: "La lista original: los éxitos más conocidos",
      songs: () => window.SONGS || [] },
    { key: "platinum", name: "Platinum", icon: "💿", desc: "Los más grandes hits", songs: () => officialDeck("platinum") },
    { key: "summer", name: "Summer Party", icon: "☀️", desc: "Canciones de verano y fiesta", songs: () => officialDeck("summer") },
    { key: "fiesta", name: "Celebración", icon: "🥳", desc: "Para bailar en cumpleaños y matrimonios", songs: () => officialDeck("fiesta") },
    { key: "guilty", name: "Guilty Pleasures", icon: "🙈", desc: "Placeres culpables", songs: () => officialDeck("guilty") },
    { key: "rock", name: "Rock", icon: "🎸", desc: "Rock internacional", songs: () => officialDeck("rock") },
    { key: "cine", name: "Cine y TV", icon: "🎬", desc: "Bandas sonoras y series", songs: () => officialDeck("cine") },
    { key: "navidad", name: "Navidad", icon: "🎄", desc: "Canciones navideñas", songs: () => officialDeck("navidad") },
    { key: "latino", name: "Latino", icon: "💃", desc: "Pop latino, salsa, bachata, reguetón",
      songs: () => (window.SONGS_LATINO || []).concat(officialDeck("latino")) },
    { key: "rockes", name: "Rock en español", icon: "🤘", desc: "Rock latino y español", songs: () => window.SONGS_ROCK_ES || [] },
    { key: "chile", name: "Chile", icon: "🇨🇱", desc: "Música chilena", songs: () => window.SONGS_CHILE || [] },
  ];
  const DECK_BY_KEY = Object.fromEntries(DECKS.map((d) => [d.key, d]));

  const DECADES = [
    { key: "old", label: "≤ 50s", from: 0, to: 1959 },
    { key: "60", label: "60s", from: 1960, to: 1969 },
    { key: "70", label: "70s", from: 1970, to: 1979 },
    { key: "80", label: "80s", from: 1980, to: 1989 },
    { key: "90", label: "90s", from: 1990, to: 1999 },
    { key: "00", label: "2000s", from: 2000, to: 2009 },
    { key: "10", label: "2010s", from: 2010, to: 2019 },
    { key: "20", label: "2020s", from: 2020, to: 9999 },
  ];

  const deckCache = {};
  function deckSongsRaw(key) {
    if (!deckCache[key]) deckCache[key] = (DECK_BY_KEY[key] ? DECK_BY_KEY[key].songs() : []) || [];
    return deckCache[key];
  }

  // Junta las categorías elegidas y quita repetidas (mismo video o misma canción en otra categoría).
  function deckSongs(keys, decadeKeys) {
    const ranges = DECADES.filter((d) => !decadeKeys || decadeKeys.includes(d.key));
    const seenKeys = new Set();
    const seenIds = new Set();
    const out = [];
    keys.forEach((k) => {
      deckSongsRaw(k).forEach((s) => {
        if (!s || !s.youtubeId || !s.year) return;
        if (!ranges.some((r) => s.year >= r.from && s.year <= r.to)) return;
        const key = songKey(s);
        if (seenKeys.has(key) || seenIds.has(s.youtubeId)) return;
        seenKeys.add(key);
        seenIds.add(s.youtubeId);
        out.push(Object.assign({}, s, { key, cat: k }));
      });
    });
    return out;
  }

  function selectedDecks() {
    return Array.from(el.deck.querySelectorAll("input:checked")).map((i) => i.value);
  }

  function selectedDecades() {
    return Array.from(el.decades.querySelectorAll("input:checked")).map((i) => i.value);
  }

  function decksLabel(keys) {
    return (keys || []).map((k) => (DECK_BY_KEY[k] ? DECK_BY_KEY[k].icon : "")).join("");
  }

  function buildDeckChips() {
    el.deck.innerHTML = DECKS.map((d) => {
      const n = deckSongs([d.key]).length;
      return `<label class="deck-chip" title="${escapeHTML(d.desc)}">
          <input type="checkbox" value="${d.key}" />
          <span class="chip-main">${d.icon} ${escapeHTML(d.name)}</span>
          <small class="chip-count">${n}</small>
        </label>`;
    }).join("");
    el.decades.innerHTML = DECADES.map((d) =>
      `<label class="deck-chip"><input type="checkbox" value="${d.key}" checked /> <span>${d.label}</span></label>`
    ).join("");
  }

  /* ---------------- Grupos ---------------- */

  let groups = loadJSON(GROUPS_KEY) || [];
  let saves = loadJSON(SAVES_KEY) || {};
  let draftPlayers = loadJSON(DRAFT_KEY) || [];
  let settings = loadJSON(SETTINGS_KEY) || {};
  let selectedGroupId = settings.groupId || NEW_GROUP;
  let state = null;

  function saveGroups() {
    if (!saveJSON(GROUPS_KEY, groups)) toast("No se pudo guardar (memoria del navegador llena)");
  }

  function saveSettings() {
    saveJSON(SETTINGS_KEY, settings);
  }

  function getGroup(id) {
    return groups.find((g) => g.id === id) || null;
  }

  function currentGroup() {
    return getGroup(selectedGroupId);
  }

  function defaultGroupName(players) {
    if (!players.length) return "Grupo";
    if (players.length === 1) return players[0];
    if (players.length <= 4) return players.join(" vs ");
    return players.slice(0, -1).join(", ") + " y " + players[players.length - 1];
  }

  function newGroup(players, name) {
    return {
      id: uid(),
      name: name || defaultGroupName(players),
      players: players.slice(),
      created: Date.now(),
      lastPlayed: null,
      heard: {}, // songKey -> fecha en que el grupo la escuchó
      games: [],
    };
  }

  function sameSet(a, b) {
    const n = (x) => x.map((s) => s.toLowerCase()).sort().join("\u0001");
    return n(a) === n(b);
  }

  function setupPlayers() {
    const g = currentGroup();
    return g ? g.players : draftPlayers;
  }

  // Estadísticas del grupo a partir de su historial.
  function groupStats(g) {
    const wins = {};
    g.players.forEach((p) => { wins[p] = 0; });
    let ties = 0;
    let coopWins = 0;
    let coopLosses = 0;
    let versus = 0;
    (g.games || []).forEach((game) => {
      if (game.mode === "coop") {
        if (game.coopWin) coopWins++; else coopLosses++;
        return;
      }
      versus++;
      if (!game.winners || game.winners.length !== 1) {
        ties++;
        return;
      }
      const w = game.winners[0];
      wins[w] = (wins[w] || 0) + 1;
    });
    return { wins, ties, coopWins, coopLosses, versus, total: (g.games || []).length };
  }

  function recordHTML(g) {
    const st = groupStats(g);
    if (!st.total) return `<p class="hint">Aún no han jugado partidas con este grupo.</p>`;
    const sorted = Object.entries(st.wins).sort((a, b) => b[1] - a[1]);
    const leads = sorted.length && sorted[0][1] > 0 && (sorted.length < 2 || sorted[0][1] > sorted[1][1]);
    const rows = sorted.map(([name, n], i) => `<div class="record-row${i === 0 && leads ? " leader" : ""}">
          <span>${i === 0 && leads ? "👑 " : ""}${escapeHTML(name)}</span><b>${n}</b></div>`);
    if (st.ties) rows.push(`<div class="record-row muted"><span>Empates</span><b>${st.ties}</b></div>`);
    if (st.coopWins || st.coopLosses) {
      rows.push(`<div class="record-row muted"><span>🤝 Cooperativo (ganadas / perdidas)</span><b>${st.coopWins} / ${st.coopLosses}</b></div>`);
    }
    return `<div class="record-title">🏆 Partidas ganadas · ${plural(st.total, "partida", "partidas")}</div>${rows.join("")}`;
  }

  function heardCount(g, pool) {
    if (!g) return 0;
    return pool.filter((s) => g.heard && g.heard[s.key]).length;
  }

  function markHeard(song) {
    if (!state || !song) return;
    const g = getGroup(state.groupId);
    if (!g) return;
    g.heard = g.heard || {};
    g.heard[song.key || songKey(song)] = Date.now();
    saveGroups();
  }

  /* ---------------- Partidas guardadas (pausa) ---------------- */

  function save() {
    if (!state || state.finished) return;
    saves[state.groupId] = state;
    if (!saveJSON(SAVES_KEY, saves)) toast("No se pudo guardar la partida (memoria llena)");
  }

  function dropSave(groupId) {
    delete saves[groupId];
    saveJSON(SAVES_KEY, saves);
  }

  // Migra la partida guardada de la versión anterior (una sola, sin grupos).
  function migrateLegacy() {
    const old = loadJSON(LEGACY_SAVE_KEY);
    if (old && !old.finished && old.players && old.current) {
      const names = old.mode === "coop" ? (old.members || []) : old.players.map((p) => p.name);
      let g = groups.find((x) => sameSet(x.players, names));
      if (!g) {
        g = newGroup(names);
        groups.push(g);
        saveGroups();
      }
      old.groupId = g.id;
      if (!Array.isArray(old.decks)) old.decks = [old.deckName === "chile" ? "chile" : "original"];
      old.decks = old.decks.map((k) => (k === "intl" ? "original" : k));
      if (!saves[g.id]) {
        saves[g.id] = old;
        saveJSON(SAVES_KEY, saves);
      }
    }
    try { localStorage.removeItem(LEGACY_SAVE_KEY); } catch (e) { /* nada */ }
  }

  /* ---------------- Lógica de línea de tiempo ---------------- */

  // El hueco i está entre timeline[i-1] y timeline[i]. Años iguales valen en ambos lados.
  function isCorrectSlot(timeline, slot, year) {
    const before = slot > 0 ? timeline[slot - 1].year : -Infinity;
    const after = slot < timeline.length ? timeline[slot].year : Infinity;
    return before <= year && year <= after;
  }

  function insertSorted(timeline, song) {
    let i = 0;
    while (i < timeline.length && timeline[i].year <= song.year) i++;
    timeline.splice(i, 0, song);
  }

  function slotLabel(timeline, slot) {
    if (slot === 0) return `Antes de ${timeline[0].year}`;
    if (slot === timeline.length) return `Después de ${timeline[timeline.length - 1].year}`;
    return `Entre ${timeline[slot - 1].year} y ${timeline[slot].year}`;
  }

  function isCoop() {
    return state && state.mode === "coop";
  }

  function activePlayer() {
    return state.players[state.turn];
  }

  function activeName() {
    if (isCoop()) {
      const members = state.members;
      return members.length ? members[state.memberTurn % members.length] : "Equipo";
    }
    return activePlayer().name;
  }

  /* ---------------- Configuración ---------------- */

  const MODE_HELP = {
    original: "Fácil: basta con ubicar bien la canción. Decir título y artista da +1 🪙.",
    pro: "Media: para quedarse la carta hay que ubicarla bien y decir título y artista.",
    expert: "Difícil: como Pro, y además hay que decir el año exacto.",
    coop: "Todos juntos con una sola línea de tiempo y 5 🪙. Cada fallo cuesta 1 🪙.",
  };

  function targetValue() {
    if (el.target.value === "custom") {
      const n = parseInt(el.targetCustom.value, 10);
      return Number.isFinite(n) ? Math.min(40, Math.max(3, n)) : 10;
    }
    return parseInt(el.target.value, 10) || 10;
  }

  function renderGroupSelect() {
    const sorted = groups.slice().sort((a, b) => (b.lastPlayed || b.created) - (a.lastPlayed || a.created));
    el.groupSelect.innerHTML = `<option value="${NEW_GROUP}">➕ Nuevo grupo</option>` +
      sorted.map((g) => {
        const n = (g.games || []).length;
        return `<option value="${g.id}">${escapeHTML(g.name)}${n ? ` · ${plural(n, "partida", "partidas")}` : ""}</option>`;
      }).join("");
    if (selectedGroupId !== NEW_GROUP && !getGroup(selectedGroupId)) selectedGroupId = NEW_GROUP;
    el.groupSelect.value = selectedGroupId;
  }

  function renderDeckCount() {
    el.deck.querySelectorAll("label").forEach((l) => l.classList.toggle("checked", l.querySelector("input").checked));
    el.decades.querySelectorAll("label").forEach((l) => l.classList.toggle("checked", l.querySelector("input").checked));
    const keys = selectedDecks();
    const decs = selectedDecades();
    if (!keys.length) {
      el.deckCount.textContent = "Elige al menos una categoría";
      return;
    }
    if (!decs.length) {
      el.deckCount.textContent = "Elige al menos una época";
      return;
    }
    const pool = deckSongs(keys, decs);
    const g = currentGroup();
    const heard = heardCount(g, pool);
    el.deckCount.textContent = `🎵 ${pool.length} canciones en el mazo` +
      (g ? ` · ${pool.length - heard} nuevas para este grupo` : "");
  }

  function renderSetup() {
    const coop = el.mode.value === "coop";
    $("mode-help").textContent = MODE_HELP[el.mode.value] || "";
    $("title-rule-field").classList.toggle("hidden", coop);
    $("steal-rule-field").classList.toggle("hidden", coop);
    el.targetCustomField.classList.toggle("hidden", el.target.value !== "custom");
    renderGroupSelect();
    const g = currentGroup();
    const players = setupPlayers();
    el.groupInfo.classList.toggle("hidden", !g);
    if (g) el.groupRecord.innerHTML = recordHTML(g);
    el.playersTitle.textContent = coop ? "Integrantes del equipo" : "Jugadores o equipos";
    el.playersList.innerHTML = players.length
      ? players.map((name, i) => `
          <div class="player-row">
            <span>${escapeHTML(name)}</span>
            <button type="button" data-remove="${i}" aria-label="Quitar ${escapeHTML(name)}">✕</button>
          </div>`).join("")
      : `<p class="hint">Agrega al menos ${coop ? "1 integrante" : "2 jugadores o equipos"}.</p>`;
    el.groupHint.textContent = g
      ? "Los cambios en los jugadores se guardan en este grupo."
      : players.length
        ? `Al comenzar se guardará el grupo "${defaultGroupName(players)}".`
        : "";
    renderDeckCount();
    renderResumeList();
  }

  function renderResumeList() {
    const entries = Object.entries(saves).filter(([, s]) => s && !s.finished && s.players && s.current);
    el.resumeBanner.classList.toggle("hidden", !entries.length);
    el.resumeList.innerHTML = entries.map(([gid, s]) => {
      const g = getGroup(gid);
      const name = g ? g.name : "Partida";
      const score = s.mode === "coop"
        ? `Equipo ${s.players[0].timeline.length}/${s.target}`
        : s.players.map((p) => `${escapeHTML(p.name)} ${p.timeline.length}`).join(" · ");
      return `<div class="resume-item">
          <div><b>${escapeHTML(name)}</b><div class="hint">${MODE_NAMES[s.mode] || ""} · meta ${s.target} · ${score}</div></div>
          <div class="row-gap">
            <button type="button" class="btn btn-primary btn-sm" data-resume="${escapeHTML(gid)}">Continuar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-discard="${escapeHTML(gid)}">Descartar</button>
          </div>
        </div>`;
    }).join("");
  }

  function addPlayer() {
    const name = el.newPlayer.value.trim().replace(/\s+/g, " ");
    if (!name) return;
    const players = setupPlayers();
    if (players.some((p) => p.toLowerCase() === name.toLowerCase())) {
      toast("Ese nombre ya está en la lista");
      return;
    }
    if (players.length >= 10) {
      toast("Máximo 10 jugadores");
      return;
    }
    const g = currentGroup();
    if (g && saves[g.id]) {
      if (!confirm("Este grupo tiene una partida en pausa. Si cambias los jugadores, se descartará. ¿Continuar?")) return;
      dropSave(g.id);
    }
    const before = players.slice();
    players.push(name);
    persistPlayers(before);
    el.newPlayer.value = "";
    el.newPlayer.focus();
    renderSetup();
  }

  function removePlayer(i) {
    const players = setupPlayers();
    const g = currentGroup();
    if (g && saves[g.id] && !confirm("Este grupo tiene una partida en pausa. Si cambias los jugadores, se descartará. ¿Continuar?")) return;
    if (g && saves[g.id]) dropSave(g.id);
    const before = players.slice();
    players.splice(i, 1);
    persistPlayers(before);
    renderSetup();
  }

  function persistPlayers(oldPlayers) {
    const g = currentGroup();
    if (g) {
      // Si el nombre del grupo era el automático, se actualiza con los jugadores.
      if (oldPlayers && g.name === defaultGroupName(oldPlayers)) g.name = defaultGroupName(g.players);
      saveGroups();
    } else {
      saveJSON(DRAFT_KEY, draftPlayers);
    }
  }

  function settingsFromUI() {
    settings.mode = el.mode.value;
    settings.target = el.target.value;
    settings.targetCustom = el.targetCustom.value;
    settings.decks = selectedDecks();
    settings.decades = selectedDecades();
    settings.titleRule = $("title-rule-select").value;
    settings.stealRule = $("steal-rule-select").value;
    settings.groupId = selectedGroupId;
    saveSettings();
  }

  function applySettingsToUI() {
    if (settings.mode && MODE_NAMES[settings.mode]) el.mode.value = settings.mode;
    if (settings.target) el.target.value = settings.target;
    if (!el.target.value) el.target.value = "10";
    if (settings.targetCustom) el.targetCustom.value = settings.targetCustom;
    if (settings.titleRule === "all" || settings.titleRule === "active") $("title-rule-select").value = settings.titleRule;
    if (settings.stealRule === "multi" || settings.stealRule === "single") $("steal-rule-select").value = settings.stealRule;
    // Compatibilidad con la versión anterior
    let decks = settings.decks;
    if (!decks) {
      try { decks = JSON.parse(localStorage.getItem("hitster-web-decks") || "null"); } catch (e) { decks = null; }
      const tr = localStorage.getItem("hitster-web-title-rule");
      if (tr === "all" || tr === "active") $("title-rule-select").value = tr;
    }
    decks = (Array.isArray(decks) && decks.length ? decks : ["chile"]).map((k) => (k === "intl" ? "original" : k));
    el.deck.querySelectorAll("input").forEach((i) => { i.checked = decks.includes(i.value); });
    if (Array.isArray(settings.decades) && settings.decades.length) {
      el.decades.querySelectorAll("input").forEach((i) => { i.checked = settings.decades.includes(i.value); });
    }
  }

  function startGame() {
    const mode = el.mode.value;
    const target = targetValue();
    const coop = mode === "coop";
    const players = setupPlayers().slice();

    if (!coop && players.length < 2) {
      toast("Necesitas al menos 2 jugadores (o usa el modo Cooperativo)");
      return;
    }
    if (coop && players.length < 1) {
      toast("Agrega al menos 1 integrante");
      return;
    }
    const decks = selectedDecks();
    if (!decks.length) {
      toast("Elige al menos una categoría de canciones");
      return;
    }
    const decades = selectedDecades();
    if (!decades.length) {
      toast("Elige al menos una época");
      return;
    }
    const pool = deckSongs(decks, decades);
    const entities = coop ? 1 : players.length;
    if (pool.length < entities + 5) {
      toast("No hay suficientes canciones con esas categorías y épocas");
      return;
    }

    // Grupo: el seleccionado, uno existente con los mismos jugadores, o uno nuevo.
    let g = currentGroup();
    if (!g) {
      g = groups.find((x) => sameSet(x.players, players));
      if (!g) {
        g = newGroup(players);
        groups.push(g);
      }
      selectedGroupId = g.id;
      draftPlayers = [];
      saveJSON(DRAFT_KEY, draftPlayers);
    }
    if (saves[g.id] && !confirm(`"${g.name}" tiene una partida en pausa. ¿Empezar una nueva y descartarla?`)) return;
    g.heard = g.heard || {};

    // Primero las canciones que el grupo nunca escuchó (al azar). Si se acaban,
    // siguen las ya escuchadas, empezando por las que oyeron hace más tiempo.
    // Se hace por categoría para que todas las elegidas salgan mezcladas, aunque
    // de alguna ya se hayan escuchado todas.
    const fresh = pool.filter((s) => !g.heard[s.key]);
    const byCat = {};
    pool.forEach((s) => (byCat[s.cat] = byCat[s.cat] || []).push(s));
    const piles = Object.values(byCat).map((list) => {
      const f = shuffle(list.filter((s) => !g.heard[s.key]));
      const o = shuffle(list.filter((s) => g.heard[s.key]))
        .sort((a, b) => g.heard[b.key] - g.heard[a.key]); // las más recientes al fondo
      return o.concat(f); // se saca del final: primero las nuevas
    });
    const needed = entities * (target + 4);
    let notice = "";
    if (!fresh.length) {
      notice = "Ya escucharon todas las canciones de estas categorías: se repetirán las más antiguas.";
    } else if (fresh.length < needed) {
      notice = `Quedan solo ${fresh.length} canciones nuevas para este grupo; después se repetirán las más antiguas.`;
    }
    // Orden de salida: en cada carta se elige una categoría al azar según cuántas le quedan.
    const order = [];
    let left = piles.reduce((n, p) => n + p.length, 0);
    while (left > 0) {
      let r = randInt(left);
      const pile = piles.find((p) => (r -= p.length) < 0);
      order.push(pile.pop());
      left--;
    }
    const deck = order.reverse(); // se saca del final

    const gamePlayers = (coop ? ["Equipo"] : players).map((name) => ({
      name,
      tokens: MODE_TOKENS[mode],
      timeline: [deck.pop()],
    }));

    state = {
      id: uid(),
      groupId: g.id,
      started: Date.now(),
      mode,
      target,
      titleRule: coop ? "active" : $("title-rule-select").value,
      stealRule: $("steal-rule-select").value === "single" ? "single" : "multi",
      decks,
      decades,
      players: gamePlayers,
      members: coop ? players.slice() : [],
      memberTurn: 0,
      turn: randInt(gamePlayers.length),
      roundLeft: null, // quiénes faltan por jugar en esta ronda (se arma abajo)
      contenders: null, // en desempate: índices de los empatados
      deck,
      current: null,
      phase: "guess",
      selectedSlot: null,
      steals: [],
      titleBy: null, // "active" | "none" | índice del rival que acertó primero
      exactYear: null,
      awaitingPass: true,
      result: null,
      finished: false,
    };
    if (!coop) {
      state.firstTurn = state.turn;
      ensureRound();
    }
    gamePlayers.forEach((p) => markHeard(p.timeline[0]));
    g.lastPlayed = Date.now();
    saveGroups();
    settingsFromUI();
    drawSong();
    state.awaitingPass = true;
    save();
    show(el.game);
    renderGame();
    cueCurrent();
    showPass();
    if (notice) toast(notice, 5000);
  }

  /* ---------------- Turnos ---------------- */

  function drawSong() {
    if (!state.deck.length) {
      state.current = null;
      return false;
    }
    state.current = state.deck.pop();
    state.phase = "guess";
    state.selectedSlot = null;
    state.steals = [];
    state.titleBy = null;
    state.exactYear = null;
    state.result = null;
    markHeard(state.current);
    return true;
  }

  function refundSteals() {
    state.steals.forEach((s) => {
      const p = state.players[s.player];
      p.tokens = Math.min(MAX_TOKENS, p.tokens + STEAL_COST);
    });
    state.steals = [];
  }

  function replaceSong(cost) {
    if (state.phase !== "guess") return;
    const p = activePlayer();
    if (cost > 0) {
      if (state.steals.length) {
        toast("Ya hay robos registrados: no puedes cambiar la canción");
        return;
      }
      if (p.tokens < cost) {
        toast("No tienes fichas suficientes");
        return;
      }
    }
    if (!state.deck.length) {
      toast("No quedan canciones en el mazo");
      return;
    }
    p.tokens -= cost;
    refundSteals();
    drawSong();
    save();
    renderGame();
    cueCurrent();
    toast(cost ? `Canción cambiada (-${cost} 🪙)` : "Nueva canción");
  }

  function buyCard() {
    if (state.phase !== "guess") return;
    const p = activePlayer();
    if (state.steals.length) {
      toast("Ya hay robos registrados: no puedes comprar ahora");
      return;
    }
    if (p.tokens < BUY_COST) {
      toast(`Necesitas ${BUY_COST} fichas para comprar una carta`);
      return;
    }
    if (!confirm(`¿Gastar ${BUY_COST} fichas para quedarte con esta canción sin adivinar? Se colocará sola en el lugar correcto.`)) return;
    p.tokens -= BUY_COST;
    insertSorted(p.timeline, state.current);
    state.phase = "reveal";
    state.result = {
      badge: "ok",
      badgeText: "Carta comprada",
      applied: true,
      lines: [`<b>${escapeHTML(activeName())}</b> pagó ${BUY_COST} 🪙 y la carta se colocó sola en su línea de tiempo.`],
    };
    save();
    renderGame();
  }

  function selectSlot(slot) {
    if (state.phase !== "guess") return;
    const stolen = state.steals.find((s) => s.slot === slot);
    if (stolen) {
      toast(`Ese hueco ya lo apostó ${state.players[stolen.player].name}`);
      return;
    }
    state.selectedSlot = slot;
    save();
    renderGame();
    el.actionPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Al revelar solo se muestra la canción. El resultado se calcula en vivo según lo que
  // marquen (título/artista, año exacto) y se aplica recién al confirmar.
  function revealSong() {
    if (state.phase !== "guess" || state.selectedSlot === null) return;
    state.phase = "reveal";
    state.result = null;
    state.titleBy = null;
    state.exactYear = null;
    save();
    renderGame();
    el.revealPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function evaluateTurn() {
    const p = activePlayer();
    const song = state.current;
    const mode = state.mode;
    const name = escapeHTML(activeName());
    const placedOk = isCorrectSlot(p.timeline, state.selectedSlot, song.year);
    const needTitle = mode === "pro" || mode === "expert";
    const needExact = mode === "expert";
    const titleOk = state.titleBy === "active";
    const rivalIdx = typeof state.titleBy === "number" ? state.titleBy : null;
    const rival = rivalIdx !== null ? state.players[rivalIdx] : null;
    const rivalGain = !!rival && rival.tokens < MAX_TOKENS;
    const exactOk = state.exactYear === true;
    const won = placedOk && (!needTitle || titleOk) && (!needExact || exactOk);
    // Solo el primer robo correcto (en orden de registro) se lleva la carta.
    const thief = won ? null : state.steals.find((s) => isCorrectSlot(p.timeline, s.slot, song.year)) || null;
    const gainToken = !needTitle && titleOk && p.tokens < MAX_TOKENS;
    const loseToken = isCoop() && !won;
    const lines = [];
    let badge, badgeText;

    if (won) {
      badge = "ok";
      badgeText = "¡Correcto!";
      lines.push(`✅ ${name} ubicó bien la canción y se queda con la carta.`);
    } else {
      if (!placedOk) {
        lines.push(`❌ ${name} la ubicó ${escapeHTML(slotLabel(p.timeline, state.selectedSlot).toLowerCase())}, pero es de ${song.year}.`);
      } else if (needTitle && !titleOk) {
        lines.push(`⚠️ Buena posición, pero en modo ${MODE_NAMES[mode]} hay que acertar título y artista.`);
      } else {
        lines.push("⚠️ Buena posición, pero en modo Experto hay que acertar el año exacto.");
      }
      if (thief) {
        badge = "steal";
        badgeText = "¡Robo exitoso!";
        lines.push(`🕵️ <b>${escapeHTML(state.players[thief.player].name)}</b> acertó con su robo y se lleva la carta.`);
      } else {
        badge = "fail";
        badgeText = "Fallaste";
        if (state.steals.length) lines.push("Ningún robo acertó. La carta se descarta.");
      }
      state.steals.filter((s) => s !== thief).forEach((s) => {
        lines.push(`${escapeHTML(state.players[s.player].name)} falló su robo (${escapeHTML(slotLabel(p.timeline, s.slot).toLowerCase())}).`);
      });
    }
    if (won && state.steals.length) lines.push("Los robos no cuentan porque la carta era del jugador en turno.");
    if (!needTitle && titleOk) {
      lines.push(gainToken
        ? `🪙 ${name} gana 1 ficha por acertar título y artista.`
        : `🪙 Ya ${isCoop() ? "tienen" : "tiene"} el máximo de ${MAX_TOKENS} fichas.`);
    }
    if (rival) {
      lines.push(rivalGain
        ? `🎤 <b>${escapeHTML(rival.name)}</b> dijo primero el título y el artista: gana 1 ficha.`
        : `🎤 ${escapeHTML(rival.name)} acertó el título y el artista, pero ya tiene el máximo de ${MAX_TOKENS} fichas.`);
    } else if (state.titleBy === "none") {
      lines.push(isCoop() || state.titleRule === "active"
        ? `🎤 ${isCoop() ? "No acertaron" : name + " no acertó"} el título y el artista.`
        : "🎤 Nadie acertó el título y el artista.");
    }
    if (loseToken) {
      lines.push(p.tokens - 1 > 0
        ? `El equipo pierde 1 ficha (quedarán ${p.tokens - 1}).`
        : "El equipo se queda sin fichas.");
    }
    return { won, thief, gainToken, loseToken, rivalIdx, rivalGain, badge, badgeText, lines };
  }

  function applyTurn() {
    const r = evaluateTurn();
    const p = activePlayer();
    if (r.won) p.timeline.splice(state.selectedSlot, 0, state.current);
    else if (r.thief) insertSorted(state.players[r.thief.player].timeline, state.current);
    if (r.gainToken) p.tokens += 1;
    if (r.loseToken) p.tokens -= 1;
    if (r.rivalGain) state.players[r.rivalIdx].tokens += 1;
    state.result = { badge: r.badge, badgeText: r.badgeText, lines: r.lines, applied: true };
  }

  /* Rondas: todos juegan la misma cantidad de turnos. Cuando alguien llega a la meta
     se termina la ronda; si al final varios empatan con más cartas, siguen solo ellos,
     una canción cada uno por ronda, hasta que uno quede adelante. */
  function roundOrder(first, only) {
    const n = state.players.length;
    const out = [];
    for (let k = 0; k < n; k++) {
      const i = (first + k) % n;
      if (!only || only.includes(i)) out.push(i);
    }
    return out;
  }

  function ensureRound() {
    if (isCoop()) return;
    if (typeof state.firstTurn !== "number") {
      // Partida empezada antes de este cambio: la ronda termina con el jugador actual.
      state.firstTurn = (state.turn + 1) % state.players.length;
      state.roundLeft = [state.turn];
    }
    if (!Array.isArray(state.roundLeft)) {
      state.roundLeft = roundOrder(state.firstTurn, state.contenders);
    }
  }

  function leaders() {
    const max = Math.max(...state.players.map((p) => p.timeline.length));
    return { max, idx: state.players.map((p, i) => (p.timeline.length === max ? i : -1)).filter((i) => i >= 0) };
  }

  function roundStatus() {
    if (isCoop() || !state.roundLeft) return "";
    if (state.contenders) return `⚔️ Desempate: ${state.contenders.map((i) => state.players[i].name).join(" vs ")}`;
    const reached = state.players.filter((p) => p.timeline.length >= state.target);
    if (reached.length) return `🏁 Última ronda: ${reached.map((p) => p.name).join(" y ")} ya ${reached.length > 1 ? "llegaron" : "llegó"} a ${state.target}`;
    return "";
  }

  // dry: solo predice (para el texto del botón), sin cambiar la partida.
  function checkEnd(dry) {
    if (isCoop()) {
      const team = state.players[0];
      if (team.timeline.length >= state.target) return { win: true };
      if (team.tokens <= 0) return { win: false, reason: "Se acabaron las fichas del equipo." };
      if (!state.deck.length) return { win: false, reason: "Se acabó el mazo de canciones." };
      return null;
    }
    if (!state.deck.length) return { reason: "Se acabó el mazo de canciones." };
    if (!dry) ensureRound();
    const left = dry ? (state.roundLeft || [state.turn]).filter((i) => i !== state.turn) : state.roundLeft;
    if (left.length) return null; // la ronda no ha terminado
    const { max, idx } = leaders();
    if (max < state.target) return null;
    if (idx.length === 1) return { reason: null };
    if (!dry) state.contenders = idx; // empate: siguen solo ellos
    return null;
  }

  function showPass() {
    if (!state || !state.awaitingPass) {
      el.passModal.classList.add("hidden");
      return;
    }
    const p = activePlayer();
    el.passName.textContent = activeName();
    el.passInfo.textContent = isCoop()
      ? `Equipo: ${p.timeline.length}/${state.target} cartas · 🪙 ${p.tokens}`
      : `${p.timeline.length}/${state.target} cartas · 🪙 ${p.tokens}`;
    el.passModal.classList.remove("hidden");
  }

  function nextTurn() {
    if (state.phase !== "reveal") return;
    if (!state.result) {
      if (answersMissing()) return;
      applyTurn();
    }
    stopAudio();
    if (!isCoop()) {
      ensureRound();
      state.roundLeft = state.roundLeft.filter((i) => i !== state.turn);
    }
    const wasTie = !!state.contenders;
    const end = checkEnd();
    if (end) {
      finishGame(end);
      return;
    }
    if (isCoop()) {
      state.turn = (state.turn + 1) % state.players.length;
    } else {
      if (!state.roundLeft.length) {
        state.roundLeft = roundOrder(state.firstTurn, state.contenders);
        if (state.contenders && !wasTie) {
          toast(`¡Empate a ${state.players[state.contenders[0]].timeline.length}! Desempate: ${state.contenders.map((i) => state.players[i].name).join(" vs ")}`);
        }
      }
      state.turn = state.roundLeft[0];
    }
    if (isCoop()) state.memberTurn = (state.memberTurn + 1) % Math.max(1, state.members.length);
    drawSong();
    state.awaitingPass = true;
    save();
    renderGame();
    cueCurrent();
    showPass();
    window.scrollTo({ top: 0 });
  }

  function finishGame(end) {
    state.finished = true;
    dropSave(state.groupId);
    const ranked = state.players
      .map((p, i) => ({ ...p, i }))
      .sort((a, b) => b.timeline.length - a.timeline.length || b.tokens - a.tokens);
    const top = ranked[0];
    const tied = ranked.filter((p) => p.timeline.length === top.timeline.length && p.tokens === top.tokens);

    if (isCoop()) {
      el.winnerTitle.textContent = end.win ? "¡Victoria del equipo! 🎉" : "Derrota 😢";
      el.winnerSubtitle.textContent = end.win
        ? `Completaron ${state.target} cartas juntos.`
        : `${end.reason} Lograron ${top.timeline.length} de ${state.target} cartas.`;
    } else {
      el.winnerTitle.textContent = tied.length > 1 ? "¡Empate!" : `¡Ganó ${top.name}! 🏆`;
      el.winnerSubtitle.textContent = (end.reason ? end.reason + " " : "") +
        (tied.length > 1
          ? `Empatan ${tied.map((p) => p.name).join(" y ")} con ${top.timeline.length} cartas.`
          : `Con ${top.timeline.length} cartas en su línea de tiempo.`);
    }

    // Guardar en el historial del grupo
    const g = getGroup(state.groupId);
    if (g) {
      g.games = g.games || [];
      if (!g.games.some((x) => x.id === state.id)) {
        g.games.push({
          id: state.id || uid(),
          date: Date.now(),
          mode: state.mode,
          target: state.target,
          decks: state.decks,
          players: state.players.map((p) => ({ name: p.name, cards: p.timeline.length, tokens: p.tokens })),
          members: state.members,
          winners: isCoop() ? [] : tied.map((p) => p.name),
          coopWin: isCoop() ? !!end.win : null,
        });
      }
      g.lastPlayed = Date.now();
      saveGroups();
      el.finalGroup.innerHTML = `<div class="group-name-small">👥 ${escapeHTML(g.name)}</div>${recordHTML(g)}`;
      el.finalGroup.classList.remove("hidden");
    } else {
      el.finalGroup.classList.add("hidden");
    }
    el.standings.innerHTML = ranked.map((p, pos) => scorePlayerHTML(p, isCoop() ? "" : `${pos + 1}. `)).join("");
    show(el.winner);
  }

  /* ---------------- Robos ---------------- */

  function stealLimitReached() {
    return state.stealRule === "single" && state.steals.length > 0;
  }

  function openStealModal() {
    if (state.phase !== "guess" || state.selectedSlot === null) return;
    if (stealLimitReached()) {
      toast("En esta partida solo se permite un robo por turno");
      return;
    }
    const tl = activePlayer().timeline;
    const candidates = state.players
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== state.turn && p.tokens >= STEAL_COST && !state.steals.some((s) => s.player === i));
    const freeSlots = [];
    for (let s = 0; s <= tl.length; s++) {
      if (s !== state.selectedSlot && !state.steals.some((x) => x.slot === s)) freeSlots.push(s);
    }
    if (!candidates.length) {
      toast("Ningún rival tiene fichas para robar");
      return;
    }
    if (!freeSlots.length) {
      toast("No quedan huecos libres para robar");
      return;
    }
    // Sin jugador elegido por defecto, para no cobrarle al que aparece primero por error.
    el.stealPlayer.innerHTML = `<option value="" selected disabled>¿Quién roba?</option>` + candidates
      .map(({ p, i }) => `<option value="${i}">${escapeHTML(p.name)} (🪙 ${p.tokens})</option>`).join("");
    el.stealSlot.innerHTML = freeSlots
      .map((s) => `<option value="${s}">${escapeHTML(slotLabel(tl, s))}</option>`).join("");
    el.stealModal.classList.remove("hidden");
  }

  function confirmSteal() {
    const player = parseInt(el.stealPlayer.value, 10);
    const slot = parseInt(el.stealSlot.value, 10);
    if (Number.isNaN(player)) {
      toast("Elige quién roba");
      return;
    }
    if (Number.isNaN(slot)) return;
    const p = state.players[player];
    if (p.tokens < STEAL_COST || stealLimitReached()) return;
    p.tokens -= STEAL_COST;
    state.steals.push({ player, slot });
    el.stealModal.classList.add("hidden");
    save();
    renderGame();
    toast(`${p.name} pagó ${STEAL_COST} 🪙 y apuesta: ${slotLabel(activePlayer().timeline, slot).toLowerCase()}`);
  }

  function removeSteal(index) {
    const s = state.steals[index];
    if (!s) return;
    const p = state.players[s.player];
    p.tokens = Math.min(MAX_TOKENS, p.tokens + STEAL_COST);
    state.steals.splice(index, 1);
    save();
    renderGame();
  }

  /* ---------------- Render del juego ---------------- */

  function songCardHTML(song, highlight) {
    return `
      <div class="song-card"${highlight ? ' style="border-color: var(--ok)"' : ""}>
        <div class="song-year">${song.year}</div>
        <div class="song-meta">
          <div class="song-title">${escapeHTML(song.title)}</div>
          <div class="song-artist">${escapeHTML(song.artist)}</div>
        </div>
      </div>`;
  }

  function renderTimeline() {
    const tl = activePlayer().timeline;
    const guessing = state.phase === "guess";
    const parts = [];
    for (let s = 0; s <= tl.length; s++) {
      if (guessing) {
        const steal = state.steals.find((x) => x.slot === s);
        const cls = ["slot-btn"];
        if (state.selectedSlot === s) cls.push("selected");
        if (steal) cls.push("has-steal");
        const text = steal
          ? `🕵️ ${escapeHTML(state.players[steal.player].name)} · ${escapeHTML(slotLabel(tl, s))}`
          : (state.selectedSlot === s ? "📍 " : "＋ ") + escapeHTML(slotLabel(tl, s));
        parts.push(`<button type="button" class="${cls.join(" ")}" data-slot="${s}">${text}</button>`);
      }
      if (s < tl.length) parts.push(songCardHTML(tl[s], !guessing && tl[s] === state.current));
    }
    el.timeline.innerHTML = parts.join("");
  }

  function renderActionPanel() {
    const visible = state.phase === "guess" && state.selectedSlot !== null;
    el.actionPanel.classList.toggle("hidden", !visible);
    if (!visible) return;
    const tl = activePlayer().timeline;
    const mode = state.mode;
    el.slotLabel.textContent = `📍 ${activeName()} apuesta: ${slotLabel(tl, state.selectedSlot)}`;
    el.sayHint.textContent = mode === "expert"
      ? "🗣️ Antes de revelar, digan en voz alta el título, el artista y el año exacto."
      : "🗣️ Antes de revelar, digan en voz alta el título y el artista.";
    el.stealsSection.classList.toggle("hidden", isCoop());
    el.openSteal.classList.toggle("hidden", stealLimitReached());
    el.stealsList.innerHTML = state.steals.length
      ? state.steals.map((s, i) => `
          <div class="steal-item">
            <span>🕵️ <b>${escapeHTML(state.players[s.player].name)}</b> · ${escapeHTML(slotLabel(tl, s.slot))}</span>
            <button type="button" class="btn-link danger-text" data-unsteal="${i}">Quitar</button>
          </div>`).join("")
      : `<p class="hint">${state.stealRule === "single"
        ? 'Solo un robo por turno: el primero que grite "¡HITSTER!" apuesta otro hueco.'
        : 'Los rivales pueden gritar "¡HITSTER!" y apostar otro hueco (varios, en el orden en que lo dijeron).'}</p>`;
  }

  function renderReveal() {
    const visible = state.phase === "reveal";
    el.revealPanel.classList.toggle("hidden", !visible);
    if (!visible) return;
    const song = state.current;
    const pending = !state.result;
    const r = pending ? evaluateTurn() : state.result;
    const mode = state.mode;
    el.revealBadge.className = `reveal-badge badge-${r.badge}`;
    el.revealBadge.textContent = r.badgeText;
    el.revealYear.textContent = song.year;
    el.revealTitle.textContent = song.title;
    el.revealArtist.textContent = song.artist;
    el.revealLink.href = youtubeURL(song);
    el.revealYtm.href = youtubeMusicURL(song);
    el.revealSpotify.href = spotifyURL(song);
    el.revealChecks.classList.toggle("hidden", !pending);
    const pro = mode === "pro" || mode === "expert";
    const onlyActive = isCoop() || state.titleRule === "active";
    const opts = [];
    if (onlyActive) {
      $("title-question").textContent = isCoop()
        ? "¿El equipo dijo bien el título y el artista?"
        : `¿${activeName()} dijo bien el título y el artista?`;
      el.bonusTitleLabel.textContent = pro
        ? "Lo necesita para quedarse la carta."
        : "Si acierta: +1 🪙.";
      opts.push({ val: "active", label: isCoop() ? "✅ Acertaron" : "✅ Acertó" });
      opts.push({ val: "none", label: isCoop() ? "❌ Se equivocaron" : "❌ Se equivocó" });
    } else {
      $("title-question").innerHTML = "¿Quién dijo <b>primero</b> el título y el artista correctos?";
      el.bonusTitleLabel.textContent = pro
        ? `${activeName()} lo necesita para quedarse la carta. Si un rival lo dice primero, gana +1 🪙.`
        : "Quien lo diga primero gana +1 🪙.";
      opts.push({ val: "active", label: `✅ ${activeName()} (en turno)` });
      state.players.forEach((pl, i) => {
        if (i !== state.turn) opts.push({ val: String(i), label: `🕵️ ${pl.name}`, rival: true });
      });
      opts.push({ val: "none", label: "❌ Nadie" });
    }
    const cur = state.titleBy === null || state.titleBy === undefined ? null : String(state.titleBy);
    el.titleChoices.innerHTML = opts.map((o) =>
      `<button type="button" class="choice-btn${o.rival ? " rival" : ""}${cur === o.val ? " active" : ""}" data-title="${o.val}">${escapeHTML(o.label)}</button>`
    ).join("");
    const showExact = mode === "expert" && state.titleBy === "active";
    el.exactRow.classList.toggle("hidden", !showExact);
    el.exactYearLabel.textContent = `¿${activeName()} dijo el año exacto?`;
    el.exactRow.querySelectorAll("[data-choice]").forEach((b) => {
      const v = state.exactYear;
      b.classList.toggle("active", (v === true && b.dataset.val === "1") || (v === false && b.dataset.val === "0"));
    });
    const missing = pending && answersMissing();
    el.revealSummary.innerHTML = r.lines.map((l) => `<div>${l}</div>`).join("");
    el.nextTurn.disabled = missing;
    el.nextTurn.textContent = missing
      ? "Marca quién acertó para continuar"
      : pending ? "Confirmar y siguiente turno" : (checkEnd(true) ? "Ver resultados" : "Siguiente turno");
    if (!ytReady || yt.getPlayerState() !== YT.PlayerState.PLAYING) setStatus("Canción revelada · puedes seguir escuchándola");
  }

  function answersMissing() {
    const titleMissing = state.titleBy === null || state.titleBy === undefined;
    // El año exacto solo importa en Experto y si el jugador en turno dijo el título.
    const exactMissing = state.mode === "expert" && state.titleBy === "active" &&
      state.exactYear !== true && state.exactYear !== false;
    return titleMissing || exactMissing;
  }

  function searchText(song) {
    const artist = String(song.artist).split(/,| ft\.| feat\./i)[0];
    return `${song.title.replace(/\s*\(.*?\)\s*/g, " ").trim()} ${artist}`;
  }

  function youtubeURL(song) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(song.youtubeId)}`;
  }

  function youtubeMusicURL(song) {
    return `https://music.youtube.com/watch?v=${encodeURIComponent(song.youtubeId)}`;
  }

  function spotifyURL(song) {
    return `https://open.spotify.com/search/${encodeURIComponent(searchText(song))}`;
  }

  function renderGame() {
    const p = activePlayer();
    const guessing = state.phase === "guess";
    el.turnName.textContent = isCoop() ? `${activeName()} (Equipo)` : p.name;
    el.turnCards.textContent = `${p.timeline.length}/${state.target}`;
    el.turnTokens.textContent = `🪙 ${p.tokens}`;
    const deckLabel = decksLabel(state.decks);
    const rs = roundStatus();
    el.deckRemaining.textContent = `${deckLabel} Quedan ${state.deck.length} · ${MODE_NAMES[state.mode]}` + (rs ? ` · ${rs}` : "");
    el.swap.disabled = !guessing || p.tokens < SWAP_COST || !state.deck.length;
    el.buy.disabled = !guessing || p.tokens < BUY_COST;
    el.swap.classList.toggle("hidden", isCoop());
    el.buy.classList.toggle("hidden", isCoop());
    el.timeline.previousElementSibling.querySelector("h3").textContent =
      isCoop() ? "Línea de tiempo del equipo" : `Línea de tiempo de ${p.name}`;
    el.timeline.previousElementSibling.querySelector(".hint").textContent =
      guessing ? "Toca dónde va la canción" : "";
    renderTimeline();
    renderActionPanel();
    renderReveal();
  }

  function scorePlayerHTML(p, prefix) {
    return `
      <div class="score-player">
        <div class="score-player-head">
          <span>${prefix || ""}${escapeHTML(p.name)}</span>
          <span>${p.timeline.length}/${state.target} · 🪙 ${p.tokens}</span>
        </div>
        <div class="score-years">
          ${p.timeline.map((s) => `<span class="year-pill" title="${escapeHTML(s.title)} — ${escapeHTML(s.artist)}">${s.year}</span>`).join("")}
        </div>
      </div>`;
  }

  function openScoreboard() {
    // Durante la adivinanza no se muestran títulos para no dar pistas de la canción actual.
    const g = getGroup(state.groupId);
    el.scoreBody.innerHTML = state.players.map((p) => scorePlayerHTML(p)).join("") +
      (isCoop() && state.members.length ? `<p class="hint">Integrantes: ${escapeHTML(state.members.join(", "))}</p>` : "") +
      (g ? `<div class="final-group"><div class="group-name-small">👥 ${escapeHTML(g.name)}</div>${recordHTML(g)}</div>` : "");
    el.scoreModal.classList.remove("hidden");
  }

  /* ---------------- Ayuda ---------------- */

  function openHelp(section) {
    el.toast.classList.add("hidden");
    el.helpModal.classList.remove("hidden");
    const target = section && section !== "all" ? $(`help-${section}`) : null;
    const body = $("help-body");
    body.querySelectorAll("section").forEach((s) => s.classList.toggle("help-focus", s === target));
    body.scrollTop = 0;
    if (target) requestAnimationFrame(() => { body.scrollTop = target.offsetTop - body.offsetTop - 4; });
  }

  /* ---------------- Historial / exportar / importar grupos ---------------- */

  function openGroupModal(title, html) {
    el.groupModalTitle.textContent = title;
    el.groupModalBody.innerHTML = html;
    el.groupModal.classList.remove("hidden");
  }

  function openHistory() {
    const g = currentGroup();
    if (!g) return;
    const allPool = deckSongs(DECKS.map((d) => d.key));
    const heardTotal = Object.keys(g.heard || {}).length;
    const games = (g.games || []).slice().reverse();
    const gamesHTML = games.length
      ? games.map((x) => {
        const result = x.mode === "coop"
          ? (x.coopWin ? "🤝 Victoria del equipo" : "🤝 Derrota del equipo")
          : (x.winners && x.winners.length === 1 ? `🏆 ${escapeHTML(x.winners[0])}` : `🤝 Empate: ${escapeHTML((x.winners || []).join(" y "))}`);
        const score = (x.players || []).map((p) => `${escapeHTML(p.name)} ${p.cards}`).join(" · ");
        return `<div class="history-item">
            <div class="history-head"><span>${result}</span><span class="hint">${formatDate(x.date)}</span></div>
            <div class="hint">${MODE_NAMES[x.mode] || x.mode} · meta ${x.target} · ${decksLabel(x.decks)} · ${score}</div>
            <button type="button" class="btn-link danger-text" data-del-game="${escapeHTML(x.id)}">Borrar del historial</button>
          </div>`;
      }).join("")
      : `<p class="hint">Aún no hay partidas terminadas.</p>`;
    openGroupModal(`📜 ${g.name}`, `
      <div class="final-group">${recordHTML(g)}</div>
      <div class="history-item">
        <div><b>🎵 ${heardTotal}</b> canciones escuchadas por este grupo (de ${allPool.length} en total).</div>
        <div class="hint">No se repiten en nuevas partidas mientras queden canciones sin escuchar.</div>
        <button type="button" class="btn btn-ghost btn-sm" data-reset-heard>Olvidar canciones escuchadas</button>
      </div>
      <h4>Partidas</h4>
      ${gamesHTML}`);
  }

  function exportPayload(list) {
    return {
      app: "hitster-web",
      kind: "groups",
      version: 1,
      exported: Date.now(),
      groups: list.map((g) => Object.assign({}, g, { save: saves[g.id] || null })),
    };
  }

  function downloadFile(name, text) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function safeFileName(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "grupo";
  }

  function openExport() {
    const g = currentGroup();
    if (!g) return;
    openGroupModal(`📤 Exportar "${g.name}"`, `
      <p class="hint">Guarda el grupo (jugadores, partidas ganadas, canciones ya escuchadas y la partida en pausa, si hay) en un archivo o como texto, para abrirlo en otro celular con <b>Importar</b>.</p>
      <button type="button" class="btn btn-primary" data-export="file">💾 Descargar archivo</button>
      <button type="button" class="btn btn-secondary" data-export="share">📲 Compartir…</button>
      <button type="button" class="btn btn-secondary" data-export="copy">📋 Copiar como texto</button>
      ${groups.length > 1 ? `<button type="button" class="btn btn-ghost" data-export="all">Descargar todos los grupos (${groups.length})</button>` : ""}`);
  }

  async function doExport(kind) {
    const g = currentGroup();
    const list = kind === "all" ? groups : g ? [g] : [];
    if (!list.length) return;
    const text = JSON.stringify(exportPayload(list));
    const name = kind === "all" ? "hitster-grupos.json" : `hitster-grupo-${safeFileName(g.name)}.json`;
    if (kind === "copy") {
      try {
        await navigator.clipboard.writeText(text);
        toast("Copiado. Pégalo en Importar en el otro celular.");
      } catch (e) {
        openGroupModal("📋 Copia este texto", `<textarea class="code-area" readonly>${escapeHTML(text)}</textarea>`);
      }
      return;
    }
    if (kind === "share") {
      try {
        const file = new File([text], name, { type: "application/json" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "Grupo de Hitster" });
          return;
        }
        if (navigator.share) {
          await navigator.share({ title: "Grupo de Hitster", text });
          return;
        }
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
      toast("Compartir no está disponible: se descargará el archivo");
    }
    downloadFile(name, text);
  }

  function openImport() {
    openGroupModal("📥 Importar grupo", `
      <p class="hint">Elige el archivo exportado desde el otro celular o pega el texto copiado. Si el grupo ya existe aquí, se combinan las partidas y las canciones escuchadas.</p>
      <button type="button" class="btn btn-primary" data-import="file">📂 Elegir archivo</button>
      <textarea id="import-text" class="code-area" placeholder="…o pega aquí el texto"></textarea>
      <button type="button" class="btn btn-secondary" data-import="text">Importar texto</button>`);
  }

  function importData(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      toast("El archivo o texto no es válido");
      return;
    }
    const list = data && Array.isArray(data.groups) ? data.groups : data && data.players ? [data] : null;
    if (!list || !list.length) {
      toast("No se encontraron grupos para importar");
      return;
    }
    let added = 0;
    let merged = 0;
    let lastId = null;
    list.forEach((raw) => {
      if (!raw || !Array.isArray(raw.players)) return;
      const incoming = {
        id: String(raw.id || uid()),
        name: String(raw.name || defaultGroupName(raw.players)).slice(0, 80),
        players: raw.players.map((p) => String(p).slice(0, 20)).slice(0, 10),
        created: raw.created || Date.now(),
        lastPlayed: raw.lastPlayed || null,
        heard: raw.heard && typeof raw.heard === "object" ? raw.heard : {},
        games: Array.isArray(raw.games) ? raw.games : [],
      };
      const existing = getGroup(incoming.id);
      if (existing) {
        Object.entries(incoming.heard).forEach(([k, t]) => {
          existing.heard[k] = Math.max(existing.heard[k] || 0, t || 0);
        });
        incoming.games.forEach((x) => {
          if (!existing.games.some((y) => y.id === x.id)) existing.games.push(x);
        });
        existing.games.sort((a, b) => (a.date || 0) - (b.date || 0));
        if ((incoming.lastPlayed || 0) > (existing.lastPlayed || 0)) {
          existing.lastPlayed = incoming.lastPlayed;
          existing.name = incoming.name;
          existing.players = incoming.players;
        }
        merged++;
      } else {
        groups.push(incoming);
        added++;
      }
      const sv = raw.save;
      if (sv && sv.players && sv.current && !sv.finished && !saves[incoming.id]) {
        sv.groupId = incoming.id;
        saves[incoming.id] = sv;
      }
      lastId = incoming.id;
    });
    saveGroups();
    saveJSON(SAVES_KEY, saves);
    if (lastId) {
      selectedGroupId = lastId;
      settingsFromUI();
    }
    el.groupModal.classList.add("hidden");
    renderSetup();
    toast(`Importado: ${added} nuevo(s), ${merged} combinado(s)`);
  }

  /* ---------------- Reproductor YouTube ---------------- */

  let yt = null;
  let ytReady = false;
  let playWatchdog = null;

  window.onYouTubeIframeAPIReady = function () {
    yt = new YT.Player("yt-player", {
      width: "200",
      height: "200",
      playerVars: {
        playsinline: 1,
        controls: 0,
        disablekb: 1,
        rel: 0,
        fs: 0,
        iv_load_policy: 3,
        autoplay: 0,
      },
      events: {
        onReady: () => {
          ytReady = true;
          if (state && !state.finished && !el.game.classList.contains("hidden")) cueCurrent();
        },
        onStateChange: onPlayerState,
        onError: onPlayerError,
      },
    });
  };

  setTimeout(() => {
    if (!ytReady && !(window.YT && window.YT.Player)) {
      setStatus("No se pudo cargar YouTube. Revisa tu conexión o desactiva bloqueadores.");
    }
  }, 10000);

  function setStatus(text) {
    el.status.textContent = text;
  }

  function songStart() {
    return (state && state.current && state.current.start) || 0;
  }

  function cueCurrent() {
    el.errorActions.classList.add("hidden");
    el.playPause.textContent = "▶ Escuchar";
    if (!state || !state.current) return;
    if (state.phase === "reveal") {
      setStatus("Canción revelada");
    } else {
      setStatus(`${activeName()}, toca Play para escuchar la canción misteriosa`);
    }
    if (!ytReady) {
      setStatus("Cargando reproductor…");
      return;
    }
    yt.cueVideoById({ videoId: state.current.youtubeId, startSeconds: songStart() });
  }

  function stopAudio() {
    clearTimeout(playWatchdog);
    if (ytReady && yt.stopVideo) yt.stopVideo();
  }

  function togglePlay() {
    if (!ytReady) {
      toast("El reproductor aún está cargando…");
      return;
    }
    const st = yt.getPlayerState();
    if (st === YT.PlayerState.PLAYING || st === YT.PlayerState.BUFFERING) {
      yt.pauseVideo();
      return;
    }
    if (st === YT.PlayerState.ENDED) yt.seekTo(songStart(), true);
    yt.playVideo(); // debe llamarse dentro del toque del usuario (requisito de móviles)
    clearTimeout(playWatchdog);
    playWatchdog = setTimeout(() => {
      const s = yt.getPlayerState();
      if (s !== YT.PlayerState.PLAYING && s !== YT.PlayerState.BUFFERING) {
        setStatus("¿No suena? Toca ▶ otra vez o sube el volumen.");
      }
    }, 2500);
  }

  function onPlayerState(e) {
    switch (e.data) {
      case YT.PlayerState.PLAYING:
        clearTimeout(playWatchdog);
        el.playPause.textContent = "⏸ Pausar";
        setStatus("Sonando… 🎶 ¿De qué año es?");
        break;
      case YT.PlayerState.PAUSED:
        el.playPause.textContent = "▶ Continuar";
        setStatus("En pausa");
        break;
      case YT.PlayerState.BUFFERING:
        setStatus("Cargando…");
        break;
      case YT.PlayerState.ENDED:
        el.playPause.textContent = "↺ Repetir";
        setStatus("La canción terminó");
        break;
      default:
        break;
    }
  }

  function onPlayerError(e) {
    clearTimeout(playWatchdog);
    el.playPause.textContent = "▶ Escuchar";
    setStatus(`Este video no se puede reproducir aquí (error ${e.data}).`);
    if (state && state.current) {
      el.errorOpen.href = youtubeURL(state.current);
      el.errorSpotify.href = spotifyURL(state.current);
      el.errorActions.classList.remove("hidden");
      el.errorSkip.classList.toggle("hidden", state.phase !== "guess");
    }
  }

  /* ---------------- Eventos ---------------- */

  function resumeGame(gid) {
    const saved = saves[gid];
    if (!saved || !saved.players || !saved.current) {
      dropSave(gid);
      renderSetup();
      toast("La partida guardada no es válida");
      return;
    }
    state = saved;
    state.groupId = gid;
    if (state.titleBy === undefined) {
      state.titleBy = state.bonusTitle === true ? "active" : state.bonusTitle === false ? "none" : null;
    }
    delete state.bonusTitle;
    if (!state.titleRule) state.titleRule = "all";
    if (!Array.isArray(state.decks)) state.decks = ["original"];
    state.awaitingPass = state.phase === "guess";
    if (getGroup(gid)) {
      selectedGroupId = gid;
      settings.groupId = gid;
      saveSettings();
    }
    show(el.game);
    renderGame();
    cueCurrent();
    showPass();
  }

  function leaveGame() {
    stopAudio();
    state = null;
    el.passModal.classList.add("hidden");
    show(el.setup);
    renderSetup();
  }

  // Inicio
  buildDeckChips();
  migrateLegacy();
  applySettingsToUI();

  el.mode.addEventListener("change", () => { settingsFromUI(); renderSetup(); });
  el.target.addEventListener("change", () => { settingsFromUI(); renderSetup(); });
  el.targetCustom.addEventListener("change", () => {
    el.targetCustom.value = targetValue();
    settingsFromUI();
  });
  $("title-rule-select").addEventListener("change", settingsFromUI);
  $("steal-rule-select").addEventListener("change", settingsFromUI);
  [el.deck, el.decades].forEach((c) => c.addEventListener("change", () => {
    settingsFromUI();
    renderDeckCount();
  }));
  el.groupSelect.addEventListener("change", () => {
    selectedGroupId = el.groupSelect.value;
    settingsFromUI();
    renderSetup();
  });
  $("btn-add-player").addEventListener("click", addPlayer);
  el.newPlayer.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPlayer();
  });
  el.playersList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (btn) removePlayer(parseInt(btn.dataset.remove, 10));
  });
  $("btn-group-history").addEventListener("click", openHistory);
  $("btn-group-export").addEventListener("click", openExport);
  $("btn-import-group").addEventListener("click", openImport);
  $("btn-group-rename").addEventListener("click", () => {
    const g = currentGroup();
    if (!g) return;
    const name = prompt("Nombre del grupo:", g.name);
    if (name === null) return;
    g.name = name.trim().slice(0, 80) || defaultGroupName(g.players);
    saveGroups();
    renderSetup();
  });
  $("btn-group-delete").addEventListener("click", () => {
    const g = currentGroup();
    if (!g) return;
    if (!confirm(`¿Eliminar el grupo "${g.name}" con su historial y marcador? (Puedes exportarlo antes)`)) return;
    groups = groups.filter((x) => x.id !== g.id);
    dropSave(g.id);
    saveGroups();
    selectedGroupId = NEW_GROUP;
    settingsFromUI();
    renderSetup();
  });
  el.groupModalBody.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.export) doExport(t.dataset.export);
    else if (t.dataset.import === "file") el.importFile.click();
    else if (t.dataset.import === "text") importData(($("import-text") || {}).value || "");
    else if (t.hasAttribute("data-reset-heard")) {
      const g = currentGroup();
      if (g && confirm("¿Olvidar las canciones escuchadas? Podrán volver a salir en las próximas partidas.")) {
        g.heard = {};
        saveGroups();
        openHistory();
        renderDeckCount();
      }
    } else if (t.dataset.delGame) {
      const g = currentGroup();
      if (g && confirm("¿Borrar esta partida del historial? Se descontará del marcador.")) {
        g.games = g.games.filter((x) => x.id !== t.dataset.delGame);
        saveGroups();
        openHistory();
        renderSetup();
      }
    }
  });
  el.importFile.addEventListener("change", () => {
    const f = el.importFile.files && el.importFile.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => importData(String(reader.result || ""));
    reader.readAsText(f);
    el.importFile.value = "";
  });
  $("btn-close-group-modal").addEventListener("click", () => el.groupModal.classList.add("hidden"));

  el.resumeList.addEventListener("click", (e) => {
    const r = e.target.closest("[data-resume]");
    const d = e.target.closest("[data-discard]");
    if (r) resumeGame(r.dataset.resume);
    if (d && confirm("¿Descartar esta partida en pausa? No contará en el marcador.")) {
      dropSave(d.dataset.discard);
      renderSetup();
    }
  });

  $("btn-start-game").addEventListener("click", startGame);

  document.addEventListener("click", (e) => {
    const h = e.target.closest("[data-help]");
    if (h) {
      e.preventDefault();
      openHelp(h.dataset.help);
    }
  });
  $("btn-help").addEventListener("click", () => openHelp("all"));
  $("btn-close-help").addEventListener("click", () => el.helpModal.classList.add("hidden"));

  // Transmitir a la TV: instrucciones según el dispositivo (abierta la del que se usa).
  function openCast() {
    const ua = navigator.userAgent || "";
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const device = ios ? "iphone" : /Android/i.test(ua) ? "android" : "pc";
    ["android", "iphone", "pc"].forEach((d) => { $(`cast-${d}`).open = d === device; });
    el.toast.classList.add("hidden");
    $("cast-modal").classList.remove("hidden");
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-cast]")) {
      e.preventDefault();
      openCast();
    }
  });
  $("btn-close-cast").addEventListener("click", () => $("cast-modal").classList.add("hidden"));

  el.playPause.addEventListener("click", togglePlay);
  el.restart.addEventListener("click", () => {
    if (!ytReady) return;
    yt.seekTo(songStart(), true);
    yt.playVideo();
  });
  el.skip20.addEventListener("click", () => {
    if (!ytReady) return;
    const t = yt.getCurrentTime() || 0;
    const d = yt.getDuration() || 0;
    yt.seekTo(d ? Math.min(t + 20, Math.max(0, d - 1)) : t + 20, true);
    yt.playVideo();
  });
  el.swap.addEventListener("click", () => replaceSong(SWAP_COST));
  el.errorSkip.addEventListener("click", () => replaceSong(0));
  el.buy.addEventListener("click", buyCard);

  el.timeline.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-slot]");
    if (btn) selectSlot(parseInt(btn.dataset.slot, 10));
  });
  el.revealChecks.addEventListener("click", (e) => {
    if (state.phase !== "reveal" || state.result) return;
    const t = e.target.closest("[data-title]");
    const c = e.target.closest("[data-choice]");
    if (t) {
      const v = t.dataset.title;
      state.titleBy = v === "active" || v === "none" ? v : parseInt(v, 10);
    } else if (c) {
      state[c.dataset.choice] = c.dataset.val === "1";
    } else {
      return;
    }
    save();
    renderReveal();
  });
  el.openSteal.addEventListener("click", openStealModal);
  el.stealsList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-unsteal]");
    if (btn) removeSteal(parseInt(btn.dataset.unsteal, 10));
  });
  $("btn-cancel-steal").addEventListener("click", () => el.stealModal.classList.add("hidden"));
  $("btn-confirm-steal").addEventListener("click", confirmSteal);
  el.reveal.addEventListener("click", revealSong);
  el.nextTurn.addEventListener("click", nextTurn);

  $("btn-pass-ready").addEventListener("click", () => {
    state.awaitingPass = false;
    save();
    showPass();
  });
  $("btn-scoreboard").addEventListener("click", openScoreboard);
  $("btn-close-scoreboard").addEventListener("click", () => el.scoreModal.classList.add("hidden"));
  [el.stealModal, el.scoreModal, el.helpModal, el.groupModal, $("cast-modal")].forEach((m) => m.addEventListener("click", (e) => {
    if (e.target === m) m.classList.add("hidden");
  }));
  $("btn-pause-game").addEventListener("click", () => {
    save();
    leaveGame();
    toast("Partida en pausa: puedes continuarla cuando quieran");
  });
  $("btn-reset-game").addEventListener("click", () => {
    if (!confirm("¿Descartar esta partida? No contará en el marcador del grupo.")) return;
    dropSave(state.groupId);
    leaveGame();
  });
  $("btn-play-again").addEventListener("click", () => {
    state = null;
    show(el.setup);
    renderSetup();
  });

  renderSetup();
})();
