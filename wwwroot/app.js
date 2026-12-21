let moves = ["Rock", "Paper", "Scissors"];
let roundId = null;

const movesEl = document.getElementById("moves");
const movesSection = document.getElementById("movesSection");
const hmacEl = document.getElementById("hmac");
const resultEl = document.getElementById("result");
const moveListEl = document.getElementById("moveList");
const rulesEl = document.getElementById("rulesList");

// ---------- Emoji (every move gets a different one) ----------
const knownEmoji = { rock: "\u270A", paper: "\u270B", scissors: "\u270C\uFE0F" };
const emojiPool = [
  "\uD83D\uDD25", "\u26A1", "\uD83D\uDC09", "\uD83D\uDC41\uFE0F", "\uD83D\uDEE1\uFE0F",
  "\u2694\uFE0F", "\uD83C\uDF0A", "\uD83D\uDC80", "\uD83C\uDF19", "\u2604\uFE0F",
  "\uD83D\uDC19", "\uD83E\uDD85", "\uD83D\uDDFF", "\uD83C\uDF2A\uFE0F", "\u2744\uFE0F",
  "\uD83E\uDE90", "\uD83E\uDD82", "\uD83D\uDC3A", "\uD83E\uDD81", "\uD83D\uDC0D",
  "\uD83D\uDD77\uFE0F", "\uD83E\uDD87", "\uD83C\uDF0B", "\u2600\uFE0F", "\uD83C\uDF1F",
  "\uD83D\uDC8E", "\uD83C\uDFF9", "\uD83D\uDD2E", "\uD83E\uDE93", "\uD83E\uDD88",
  "\uD83D\uDC3B", "\uD83E\uDD8A", "\uD83D\uDC51", "\uD83E\uDDFF", "\uD83C\uDF08"
];
const emojiMap = {};

function pruneEmoji() {
  const names = new Set(moves.map(m => m.trim().toLowerCase()));
  Object.keys(emojiMap).forEach(k => {
    if (!names.has(k)) delete emojiMap[k];
  });
}

function emojiFor(name) {
  const key = name.trim().toLowerCase();
  if (knownEmoji[key]) return knownEmoji[key];
  if (emojiMap[key]) return emojiMap[key];
  const used = new Set(Object.values(emojiMap));
  const free = emojiPool.find(e => !used.has(e));
  if (free) {
    emojiMap[key] = free;
    return free;
  }
  let sum = 0;
  for (const ch of key) sum += ch.charCodeAt(0);
  return emojiPool[sum % emojiPool.length];
}

// ---------- Rules ----------
// Each move beats the moves right before it in the list (wrapping around).
function beatsList(i) {
  const n = moves.length;
  const half = (n - 1) / 2;
  const out = [];
  for (let k = 1; k <= half; k++) out.push(moves[(i - k + n) % n]);
  return out;
}

function renderRules() {
  rulesEl.innerHTML = "";
  moves.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "rule-row";

    const who = document.createElement("span");
    who.className = "rule-chip rule-winner";
    who.textContent = emojiFor(name) + " " + name;

    const arrow = document.createElement("span");
    arrow.className = "rule-arrow";
    arrow.textContent = "\u2192";

    row.append(who, arrow);

    beatsList(i).forEach(v => {
      const chip = document.createElement("span");
      chip.className = "rule-chip rule-loser";
      chip.textContent = emojiFor(v) + " " + v;
      row.appendChild(chip);
    });

    rulesEl.appendChild(row);
  });
}

// ---------- API ----------
async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ---------- Game ----------
function renderMoves(enabled) {
  movesEl.innerHTML = "";
  moves.forEach((name, i) => {
    const btn = document.createElement("button");
    btn.className = "move-btn";
    btn.disabled = !enabled;

    const emoji = document.createElement("span");
    emoji.className = "move-emoji";
    emoji.textContent = emojiFor(name);

    const label = document.createElement("span");
    label.className = "move-name";
    label.textContent = name;
    label.title = name;

    btn.append(emoji, label);
    btn.addEventListener("click", () => play(i));
    movesEl.appendChild(btn);
  });
}

async function startRound() {
  resultEl.className = "result-card d-none";
  movesSection.classList.remove("d-none");
  document.getElementById("verifyResult").textContent = "";
  hmacEl.textContent = "...";
  pruneEmoji();
  renderRules();
  renderMoves(false);
  try {
    const data = await post("/api/start", { moves });
    roundId = data.roundId;
    hmacEl.textContent = data.hmac;
    renderMoves(true);
  } catch (e) {
    hmacEl.textContent = "Error: " + e.message;
  }
}

async function play(index) {
  renderMoves(false);
  try {
    const data = await post("/api/play", { roundId, playerIndex: index });
    const mine = moves[index];
    const theirs = data.computerMove;

    const text = { win: "You win!", lose: "You lose!", draw: "Draw" }[data.result];
    const reason = {
      win: mine + " beats " + theirs,
      lose: theirs + " beats " + mine,
      draw: "Same move, nobody wins",
    }[data.result];

    document.getElementById("outcome").textContent = text;
    document.getElementById("reason").textContent = reason;
    document.getElementById("playerMove").textContent = mine;
    document.getElementById("playerEmoji").textContent = emojiFor(mine);
    document.getElementById("computerMove").textContent = theirs;
    document.getElementById("computerEmoji").textContent = emojiFor(theirs);
    document.getElementById("key").textContent = data.key;
    document.getElementById("formula").textContent = 'HMAC-SHA256(key, "' + theirs + '")';

    movesSection.classList.add("d-none");
    resultEl.className = "result-card " + data.result;
  } catch (e) {
    hmacEl.textContent = "Error: " + e.message;
  }
}

// ---------- Verify ----------
function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

async function verify() {
  const key = document.getElementById("key").textContent;
  const move = document.getElementById("computerMove").textContent;
  const cryptoKey = await crypto.subtle.importKey(
    "raw", hexToBytes(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(move));
  const hex = Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();

  const out = document.getElementById("verifyResult");
  const ok = hex === hmacEl.textContent;
  out.textContent = ok
    ? "Match: the computer did not change its move."
    : "Mismatch: the computer cheated!";
  out.className = "mt-2 fw-bold " + (ok ? "text-success" : "text-danger");
}

// ---------- Settings ----------
const namePool = [
  "Osiris", "Fire", "Borg", "Thor", "Medusa", "Zeus", "Anubis", "Dragon",
  "Phoenix", "Kraken", "Odin", "Titan", "Hydra", "Storm", "Shadow", "Cyclops",
  "Valkyrie", "Loki", "Golem", "Sphinx", "Thunder", "Vortex", "Atlas",
  "Banshee", "Cerberus", "Nebula", "Samurai", "Ninja", "Ice", "Comet"
];

function randomName() {
  const used = new Set(moves.map(m => m.trim().toLowerCase()));
  const free = namePool.filter(n => !used.has(n.toLowerCase()));
  if (free.length > 0) return free[Math.floor(Math.random() * free.length)];
  const pick = () => namePool[Math.floor(Math.random() * namePool.length)];
  let name;
  do { name = pick() + " " + pick(); } while (used.has(name.toLowerCase()));
  return name;
}

function renderSettings() {
  moveListEl.innerHTML = "";
  moves.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "input-group mb-2";

    const handle = document.createElement("span");
    handle.className = "input-group-text drag-handle";
    handle.style.cursor = "grab";
    handle.title = "Drag to reorder";
    handle.textContent = "\u2630";

    const num = document.createElement("span");
    num.className = "input-group-text";
    num.textContent = i + 1;

    const input = document.createElement("input");
    input.className = "form-control";
    input.maxLength = 20;
    input.value = name;
    input.addEventListener("input", () => {
      moves[i] = input.value;
      validate();
    });

    row.append(handle, num, input);
    moveListEl.appendChild(row);
  });
  document.getElementById("removeMoves").disabled = moves.length <= 3;
  document.getElementById("addMoves").disabled = moves.length >= 99;
  validate();
}

function validate() {
  const seen = new Set();
  let ok = true;
  moveListEl.querySelectorAll("input").forEach(inp => {
    const v = inp.value.trim().toLowerCase();
    const bad = v === "" || seen.has(v);
    seen.add(v);
    inp.classList.toggle("is-invalid", bad);
    if (bad) ok = false;
  });
  document.getElementById("doneBtn").disabled = !ok;
}

new Sortable(moveListEl, {
  handle: ".drag-handle",
  animation: 150,
  onEnd: (evt) => {
    if (evt.oldIndex === evt.newIndex) return;
    const [moved] = moves.splice(evt.oldIndex, 1);
    moves.splice(evt.newIndex, 0, moved);
    renderSettings();
  },
});

document.getElementById("addMoves").addEventListener("click", () => {
  moves.push(randomName());
  moves.push(randomName());
  renderSettings();
});

document.getElementById("removeMoves").addEventListener("click", () => {
  if (moves.length > 3) moves.splice(moves.length - 2, 2);
  renderSettings();
});

const settingsModal = document.getElementById("settingsModal");
settingsModal.addEventListener("show.bs.modal", renderSettings);
settingsModal.addEventListener("hidden.bs.modal", () => {
  moves = moves.map(m => m.trim());
  startRound();
});

// ---------- Start ----------
document.getElementById("verify").addEventListener("click", verify);
document.getElementById("next").addEventListener("click", startRound);
startRound();