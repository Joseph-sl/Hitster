/* Hitster Web — Pass & Play en un solo celular */
(function () {
  "use strict";

  const SAVE_KEY = "hitster-web-save-v1";
  const PLAYERS_KEY = "hitster-web-players-v1";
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

  const $ = (id) => document.getElementById(id);
  const el = {
    setup: $("setup-screen"),
    game: $("game-screen"),
    winner: $("winner-screen"),
    resumeBanner: $("resume-banner"),
    mode: $("mode-select"),
    deck: $("deck-select"),
    deckCount: $("deck-count"),
    target: $("target-select"),
    playersList: $("players-list"),
    playersCardTitle: document.querySelector("#players-setup-card h2"),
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
    revealSummary: $("reveal-summary"),
    nextTurn: $("btn-next-turn"),
    winnerTitle: $("winner-title"),
    winnerSubtitle: $("winner-subtitle"),
    standings: $("final-standings"),
    stealModal: $("steal-modal"),
    stealPlayer: $("steal-player-select"),
    stealSlot: $("steal-slot-select"),
    scoreModal: $("scoreboard-modal"),
    scoreBody: $("scoreboard-body"),
    toast: $("toast"),
  };

  const DECKS = {
    chile: { name: "Chile", icon: "🇨🇱", songs: () => window.SONGS_CHILE },
    intl: { name: "Original", icon: "🌎", songs: () => window.SONGS },
    latino: { name: "Latino", icon: "💃", songs: () => window.SONGS_LATINO },
  };

  // Junta las categorías elegidas y quita repetidas (mismo video).
  function deckSongs(keys) {
    const seen = new Set();
    const out = [];
    keys.forEach((k) => {
      (DECKS[k] && DECKS[k].songs() || []).forEach((s) => {
        if (s && s.youtubeId && s.year && !seen.has(s.youtubeId)) {
          seen.add(s.youtubeId);
          out.push(s);
        }
      });
    });
    return out;
  }

  function selectedDecks() {
    return Array.from(el.deck.querySelectorAll("input:checked")).map((i) => i.value);
  }

  function renderDeckChips() {
    el.deck.querySelectorAll("label").forEach((l) => l.classList.toggle("checked", l.querySelector("input").checked));
    const keys = selectedDecks();
    el.deckCount.textContent = keys.length
      ? `${deckSongs(keys).length} canciones en el mazo`
      : "Elige al menos una categoría";
  }

  function decksLabel(keys) {
    return (keys || []).map((k) => DECKS[k] ? DECKS[k].icon : "").join("");
  }

  let setupPlayers = loadJSON(PLAYERS_KEY) || [];
  let state = null;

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
    } catch (e) {
      /* almacenamiento lleno o modo privado: el juego sigue sin guardar */
    }
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2600);
  }

  function show(screen) {
    [el.setup, el.game, el.winner].forEach((s) => s.classList.toggle("hidden", s !== screen));
    window.scrollTo(0, 0);
  }

  function save() {
    if (state) saveJSON(SAVE_KEY, state);
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nada */ }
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
    original: "Basta con ubicar bien la canción. Decir título y artista da +1 🪙. Empiezan con 2 🪙.",
    pro: "Para quedarse la carta hay que ubicarla bien y decir título y artista.",
    expert: "Como Pro, y además hay que decir el año exacto.",
    coop: "Todos juntos con una sola línea de tiempo y 5 🪙. Cada fallo cuesta 1 🪙.",
  };

  function renderSetup() {
    const coop = el.mode.value === "coop";
    $("mode-help").textContent = MODE_HELP[el.mode.value] || "";
    $("title-rule-field").classList.toggle("hidden", coop);
    el.playersCardTitle.textContent = coop ? "Integrantes del equipo" : "Jugadores o equipos";
    el.playersList.innerHTML = setupPlayers.length
      ? setupPlayers.map((name, i) => `
          <div class="player-row">
            <span>${escapeHTML(name)}</span>
            <button type="button" data-remove="${i}" aria-label="Quitar ${escapeHTML(name)}">✕</button>
          </div>`).join("")
      : `<p class="hint">Agrega al menos ${coop ? "1 integrante" : "2 jugadores"}.</p>`;
    const saved = loadJSON(SAVE_KEY);
    el.resumeBanner.classList.toggle("hidden", !(saved && !saved.finished));
  }

  function addPlayer() {
    const name = el.newPlayer.value.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (setupPlayers.some((p) => p.toLowerCase() === name.toLowerCase())) {
      toast("Ese nombre ya está en la lista");
      return;
    }
    if (setupPlayers.length >= 10) {
      toast("Máximo 10 jugadores");
      return;
    }
    setupPlayers.push(name);
    saveJSON(PLAYERS_KEY, setupPlayers);
    el.newPlayer.value = "";
    el.newPlayer.focus();
    renderSetup();
  }

  function startGame() {
    const mode = el.mode.value;
    const target = parseInt(el.target.value, 10);
    const coop = mode === "coop";

    if (!coop && setupPlayers.length < 2) {
      toast("Necesitas al menos 2 jugadores (o usa el modo Cooperativo)");
      return;
    }
    if (coop && setupPlayers.length < 1) {
      toast("Agrega al menos 1 integrante");
      return;
    }
    const decks = selectedDecks();
    if (!decks.length) {
      toast("Elige al menos una categoría de canciones");
      return;
    }
    const songs = deckSongs(decks);
    const entities = coop ? 1 : setupPlayers.length;
    if (songs.length < entities + 5) {
      toast("No hay suficientes canciones en este mazo");
      return;
    }

    const deck = shuffle(songs);
    const players = (coop ? ["Equipo"] : setupPlayers).map((name) => ({
      name,
      tokens: MODE_TOKENS[mode],
      timeline: [deck.pop()],
    }));

    state = {
      mode,
      target,
      titleRule: coop ? "active" : $("title-rule-select").value,
      decks,
      players,
      members: coop ? setupPlayers.slice() : [],
      memberTurn: 0,
      turn: Math.floor(Math.random() * players.length),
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
    drawSong();
    state.awaitingPass = true;
    save();
    show(el.game);
    renderGame();
    cueCurrent();
    showPass();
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
      toast("Ya hay robos registrados: no puedes canjear ahora");
      return;
    }
    if (p.tokens < BUY_COST) {
      toast(`Necesitas ${BUY_COST} fichas para canjear`);
      return;
    }
    if (!confirm(`¿Gastar ${BUY_COST} fichas para colocar esta canción automáticamente?`)) return;
    p.tokens -= BUY_COST;
    insertSorted(p.timeline, state.current);
    state.phase = "reveal";
    state.result = {
      badge: "ok",
      badgeText: "Carta canjeada",
      applied: true,
      lines: [`<b>${escapeHTML(activeName())}</b> canjeó ${BUY_COST} 🪙 y la carta se colocó en su línea de tiempo.`],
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

  function checkEnd() {
    if (isCoop()) {
      const team = state.players[0];
      if (team.timeline.length >= state.target) return { win: true };
      if (team.tokens <= 0) return { win: false, reason: "Se acabaron las fichas del equipo." };
      if (!state.deck.length) return { win: false, reason: "Se acabó el mazo de canciones." };
      return null;
    }
    const reached = state.players.some((p) => p.timeline.length >= state.target);
    if (reached || !state.deck.length) return { reason: reached ? null : "Se acabó el mazo de canciones." };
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
    const end = checkEnd();
    if (end) {
      finishGame(end);
      return;
    }
    state.turn = (state.turn + 1) % state.players.length;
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
    clearSave();
    const ranked = state.players
      .map((p, i) => ({ ...p, i }))
      .sort((a, b) => b.timeline.length - a.timeline.length || b.tokens - a.tokens);

    if (isCoop()) {
      el.winnerTitle.textContent = end.win ? "¡Victoria del equipo! 🎉" : "Derrota 😢";
      el.winnerSubtitle.textContent = end.win
        ? `Completaron ${state.target} cartas juntos.`
        : `${end.reason} Lograron ${ranked[0].timeline.length} de ${state.target} cartas.`;
    } else {
      const top = ranked[0];
      const tied = ranked.filter((p) => p.timeline.length === top.timeline.length && p.tokens === top.tokens);
      el.winnerTitle.textContent = tied.length > 1
        ? "¡Empate!"
        : `¡Ganó ${top.name}! 🏆`;
      el.winnerSubtitle.textContent = (end.reason ? end.reason + " " : "") +
        (tied.length > 1
          ? `Empatan ${tied.map((p) => p.name).join(" y ")} con ${top.timeline.length} cartas.`
          : `Con ${top.timeline.length} cartas en su línea de tiempo.`);
    }
    el.standings.innerHTML = ranked.map((p, pos) => scorePlayerHTML(p, isCoop() ? "" : `${pos + 1}. `)).join("");
    show(el.winner);
  }

  /* ---------------- Robos ---------------- */

  function openStealModal() {
    if (state.phase !== "guess" || state.selectedSlot === null) return;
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
    el.stealPlayer.innerHTML = candidates
      .map(({ p, i }) => `<option value="${i}">${escapeHTML(p.name)} (🪙 ${p.tokens})</option>`).join("");
    el.stealSlot.innerHTML = freeSlots
      .map((s) => `<option value="${s}">${escapeHTML(slotLabel(tl, s))}</option>`).join("");
    el.stealModal.classList.remove("hidden");
  }

  function confirmSteal() {
    const player = parseInt(el.stealPlayer.value, 10);
    const slot = parseInt(el.stealSlot.value, 10);
    if (Number.isNaN(player) || Number.isNaN(slot)) return;
    const p = state.players[player];
    if (p.tokens < STEAL_COST) return;
    p.tokens -= STEAL_COST;
    state.steals.push({ player, slot });
    el.stealModal.classList.add("hidden");
    save();
    renderGame();
    toast(`${p.name} apuesta: ${slotLabel(activePlayer().timeline, slot).toLowerCase()}`);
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
    const show = state.phase === "guess" && state.selectedSlot !== null;
    el.actionPanel.classList.toggle("hidden", !show);
    if (!show) return;
    const tl = activePlayer().timeline;
    const mode = state.mode;
    el.slotLabel.textContent = `📍 ${activeName()} apuesta: ${slotLabel(tl, state.selectedSlot)}`;
    el.sayHint.textContent = mode === "expert"
      ? "🗣️ Antes de revelar, digan en voz alta el título, el artista y el año exacto."
      : "🗣️ Antes de revelar, digan en voz alta el título y el artista.";
    el.stealsSection.classList.toggle("hidden", isCoop());
    el.stealsList.innerHTML = state.steals.length
      ? state.steals.map((s, i) => `
          <div class="steal-item">
            <span>🕵️ <b>${escapeHTML(state.players[s.player].name)}</b> · ${escapeHTML(slotLabel(tl, s.slot))}</span>
            <button type="button" class="btn-link danger-text" data-unsteal="${i}">Quitar</button>
          </div>`).join("")
      : `<p class="hint">Los rivales pueden gritar "¡HITSTER!" y apostar otro hueco.</p>`;
  }

  function renderReveal() {
    const show = state.phase === "reveal";
    el.revealPanel.classList.toggle("hidden", !show);
    if (!show) return;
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
      : pending ? "Confirmar y siguiente turno" : (checkEnd() ? "Ver resultados" : "Siguiente turno");
    if (!ytReady || yt.getPlayerState() !== YT.PlayerState.PLAYING) setStatus("Canción revelada · puedes seguir escuchándola");
  }

  function answersMissing() {
    const titleMissing = state.titleBy === null || state.titleBy === undefined;
    // El año exacto solo importa en Experto y si el jugador en turno ubicó bien y dijo el título.
    const exactMissing = state.mode === "expert" && state.titleBy === "active" &&
      state.exactYear !== true && state.exactYear !== false;
    return titleMissing || exactMissing;
  }

  function youtubeURL(song) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(song.youtubeId)}`;
  }

  function renderGame() {
    const p = activePlayer();
    const guessing = state.phase === "guess";
    el.turnName.textContent = isCoop() ? `${activeName()} (Equipo)` : p.name;
    el.turnCards.textContent = `${p.timeline.length}/${state.target}`;
    el.turnTokens.textContent = `🪙 ${p.tokens}`;
    const deckLabel = decksLabel(state.decks);
    el.deckRemaining.textContent = `${deckLabel} Quedan ${state.deck.length} · Modo ${MODE_NAMES[state.mode]}`;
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
    el.scoreBody.innerHTML = state.players.map((p) => scorePlayerHTML(p)).join("") +
      (isCoop() && state.members.length ? `<p class="hint">Integrantes: ${escapeHTML(state.members.join(", "))}</p>` : "");
    el.scoreModal.classList.remove("hidden");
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
      el.errorActions.classList.remove("hidden");
      el.errorSkip.classList.toggle("hidden", state.phase !== "guess");
    }
  }

  /* ---------------- Eventos ---------------- */

  el.mode.addEventListener("change", renderSetup);
  try {
    const saved = JSON.parse(localStorage.getItem("hitster-web-decks") || "null");
    if (Array.isArray(saved) && saved.length) {
      el.deck.querySelectorAll("input").forEach((i) => { i.checked = saved.includes(i.value); });
    }
  } catch (e) { /* nada */ }
  try {
    const tr = localStorage.getItem("hitster-web-title-rule");
    if (tr === "all" || tr === "active") $("title-rule-select").value = tr;
  } catch (e) { /* nada */ }
  $("title-rule-select").addEventListener("change", () => {
    try { localStorage.setItem("hitster-web-title-rule", $("title-rule-select").value); } catch (e) { /* nada */ }
  });
  renderDeckChips();
  el.deck.addEventListener("change", () => {
    renderDeckChips();
    try { localStorage.setItem("hitster-web-decks", JSON.stringify(selectedDecks())); } catch (e) { /* nada */ }
  });
  $("btn-add-player").addEventListener("click", addPlayer);
  el.newPlayer.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPlayer();
  });
  el.playersList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    setupPlayers.splice(parseInt(btn.dataset.remove, 10), 1);
    saveJSON(PLAYERS_KEY, setupPlayers);
    renderSetup();
  });
  $("btn-start-game").addEventListener("click", () => {
    const saved = loadJSON(SAVE_KEY);
    if (saved && !saved.finished && !confirm("Hay una partida guardada. ¿Empezar una nueva y descartarla?")) return;
    startGame();
  });
  $("btn-resume").addEventListener("click", () => {
    const saved = loadJSON(SAVE_KEY);
    if (!saved || !saved.players || !saved.current) {
      clearSave();
      renderSetup();
      toast("La partida guardada no es válida");
      return;
    }
    state = saved;
    if (state.titleBy === undefined) {
      state.titleBy = state.bonusTitle === true ? "active" : state.bonusTitle === false ? "none" : null;
    }
    delete state.bonusTitle;
    if (!state.titleRule) state.titleRule = "all";
    if (!Array.isArray(state.decks)) state.decks = [state.deckName === "chile" ? "chile" : "intl"];
    state.awaitingPass = state.phase === "guess";
    show(el.game);
    renderGame();
    cueCurrent();
    showPass();
  });
  $("btn-discard-save").addEventListener("click", () => {
    clearSave();
    renderSetup();
  });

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
  [el.stealModal, el.scoreModal].forEach((m) => m.addEventListener("click", (e) => {
    if (e.target === m) m.classList.add("hidden");
  }));
  $("btn-reset-game").addEventListener("click", () => {
    if (!confirm("¿Terminar esta partida y volver a la configuración?")) return;
    stopAudio();
    state = null;
    clearSave();
    el.passModal.classList.add("hidden");
    show(el.setup);
    renderSetup();
  });
  $("btn-play-again").addEventListener("click", () => {
    state = null;
    show(el.setup);
    renderSetup();
  });

  renderSetup();
})();
