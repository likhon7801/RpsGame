// Help button and chat panel for the game.
(function () {
  "use strict";

  var css = [
    "#hb-toggle{position:fixed;right:18px;bottom:18px;z-index:1040;border:1px solid rgba(192,132,252,.7);border-radius:999px;padding:12px 18px;",
    "font-weight:800;letter-spacing:.5px;color:#fff;background:linear-gradient(135deg,#6d28d9,#a855f7);",
    "box-shadow:0 0 18px rgba(168,85,247,.65);cursor:pointer;transition:transform .15s ease,box-shadow .15s ease}",
    "#hb-toggle:hover{transform:translateY(-3px) scale(1.04);box-shadow:0 8px 26px rgba(168,85,247,.85)}",
    "#hb-panel{position:fixed;right:18px;bottom:76px;z-index:1040;width:min(380px,calc(100vw - 36px));height:min(520px,calc(100vh - 110px));",
    "display:none;flex-direction:column;background:rgba(18,8,31,.94);color:#f3e8ff;border:1px solid rgba(168,85,247,.5);border-radius:16px;overflow:hidden;",
    "backdrop-filter:blur(6px);box-shadow:0 0 30px rgba(124,58,237,.45);font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}",
    "#hb-panel.hb-open{display:flex;animation:hbpop .25s ease}",
    "@keyframes hbpop{0%{transform:translateY(12px) scale(.96);opacity:0}100%{transform:none;opacity:1}}",
    "#hb-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:rgba(168,85,247,.18);",
    "border-bottom:1px solid rgba(168,85,247,.35);font-weight:800;letter-spacing:1px;text-transform:uppercase;text-shadow:0 0 10px #a855f7}",
    "#hb-close{background:none;border:0;color:#d8b4fe;font-size:22px;cursor:pointer;line-height:1}",
    "#hb-close:hover{color:#fff}",
    "#hb-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}",
    ".hb-msg{max-width:88%;padding:8px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word}",
    ".hb-bot{align-self:flex-start;background:rgba(255,255,255,.08);border:1px solid rgba(168,85,247,.3)}",
    ".hb-me{align-self:flex-end;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff}",
    ".hb-err{align-self:flex-start;background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.5);color:#fecaca}",
    "#hb-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}",
    ".hb-chip{border:1px solid rgba(168,85,247,.55);background:transparent;color:#e9d5ff;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}",
    ".hb-chip:hover{background:rgba(168,85,247,.22);border-color:#c084fc}",
    "#hb-form{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(168,85,247,.35)}",
    "#hb-input{flex:1;min-width:0;border:1px solid rgba(168,85,247,.5);background:rgba(255,255,255,.07);color:#fff;border-radius:10px;padding:8px 10px;outline:none}",
    "#hb-input:focus{border-color:#c084fc;box-shadow:0 0 0 3px rgba(168,85,247,.3)}",
    "#hb-input::placeholder{color:#b9a3d6}",
    "#hb-send{border:0;border-radius:10px;padding:8px 14px;background:linear-gradient(135deg,#6d28d9,#a855f7);color:#fff;font-weight:800;cursor:pointer}",
    "#hb-send:disabled{opacity:.5;cursor:default}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var toggle = document.createElement("button");
  toggle.id = "hb-toggle";
  toggle.type = "button";
  toggle.textContent = "\uD83E\uDD16 Help";
  toggle.setAttribute("aria-label", "Open the help bot");

  var panel = document.createElement("div");
  panel.id = "hb-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Game help bot");
  panel.innerHTML =
    '<div id="hb-head"><span>\uD83E\uDD16 Game help</span><button id="hb-close" type="button" aria-label="Close">\u00D7</button></div>' +
    '<div id="hb-log" aria-live="polite"></div>' +
    '<div id="hb-chips"></div>' +
    '<form id="hb-form" autocomplete="off">' +
    '<input id="hb-input" type="text" maxlength="300" placeholder="Ask about the rules or strategy..." aria-label="Your question">' +
    '<button id="hb-send" type="submit">Ask</button></form>';

  document.body.appendChild(toggle);
  document.body.appendChild(panel);

  var log = panel.querySelector("#hb-log");
  var chips = panel.querySelector("#hb-chips");
  var input = panel.querySelector("#hb-input");
  var send = panel.querySelector("#hb-send");
  var greeted = false;
  var busy = false;

  // The game keeps its current moves in the global variable "moves" (app.js).
  function currentMoves() {
    var list = (typeof moves !== "undefined" && Array.isArray(moves)) ? moves : ["Rock", "Paper", "Scissors"];
    return list.map(function (m) { return String(m).trim(); }).filter(function (m) { return m.length > 0; });
  }

  function add(text, cls) {
    var div = document.createElement("div");
    div.className = "hb-msg " + cls;
    div.textContent = text; // textContent is safe from HTML injection
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function renderChips() {
    var m = currentMoves();
    chips.innerHTML = "";
    if (m.length < 3) return;
    var samples = [
      "What wins against " + m[0] + "?",
      "Does " + m[1] + " beat " + m[0] + "?",
      "What is the best strategy?",
      "How do I check the computer is fair?"
    ];
    samples.forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hb-chip";
      b.textContent = q;
      b.addEventListener("click", function () { ask(q); });
      chips.appendChild(b);
    });
  }

  function open() {
    panel.classList.add("hb-open");
    renderChips();
    if (!greeted) {
      greeted = true;
      add("Hi! Ask me about the rules, what beats what, or the best strategy.", "hb-bot");
    }
    input.focus();
  }

  function close() {
    panel.classList.remove("hb-open");
    toggle.focus();
  }

  async function ask(question) {
    question = (question || "").trim();
    if (!question || busy) return;
    busy = true;
    send.disabled = true;
    add(question, "hb-me");
    input.value = "";
    var pending = add("Thinking...", "hb-bot");
    try {
      var res = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question, moves: currentMoves() })
      });
      var data = null;
      try { data = await res.json(); } catch (e) { /* not JSON */ }
      if (res.ok && data && data.answer) {
        pending.textContent = data.answer;
      } else {
        pending.className = "hb-msg hb-err";
        pending.textContent = (data && data.answer) || "The help bot is not available right now.";
      }
    } catch (e) {
      pending.className = "hb-msg hb-err";
      pending.textContent = "Could not reach the server. Please try again.";
    } finally {
      busy = false;
      send.disabled = false;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
  }

  toggle.addEventListener("click", function () {
    if (panel.classList.contains("hb-open")) close(); else open();
  });
  panel.querySelector("#hb-close").addEventListener("click", close);
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  panel.querySelector("#hb-form").addEventListener("submit", function (e) {
    e.preventDefault();
    ask(input.value);
  });
})();
