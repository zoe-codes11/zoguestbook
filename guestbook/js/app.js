(function () {
  "use strict";

  /* ------------------------------------------------------------------
     Settings
  ------------------------------------------------------------------ */
  var MAX_NAME_CHARS = 11;
  var MAX_MESSAGES_WORDS = 22;
  var MAX_MESSAGE_CHARS = 22;      // safety net for very long "words"
  var REFRESH_MS = 30000;           // pick up newly approved messages
  var TABLE = "guestbook_messages";
  var LOCAL_KEY = "guestbook_local_messages";

  var cfg = window.GUESTBOOK_CONFIG || {};
  var SUPABASE_URL = String(cfg.SUPABASE_URL || "").replace(/\/+$/, "");
  var SUPABASE_KEY = String(cfg.SUPABASE_ANON_KEY || "");
  var USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_KEY);

  /* ------------------------------------------------------------------
     Elements
  ------------------------------------------------------------------ */
  var $ = function (id) { return document.getElementById(id); };
  var form = $("guestForm");
  var nameInput = $("name");
  var msgInput = $("message");
  nameInput.addEventListener("click", playClickSound);
msgInput.addEventListener("click", playClickSound);

  var honeypot = $("website");
  var nameCount = $("nameCount");
  var msgCount = $("msgCount");
  var submitBtn = $("submitBtn");
  var list = $("messages");
  var emptyState = $("emptyState");

  var modal = $("modal");
  var modalTitle = $("modalTitle");
  var modalText = $("modalText");
  var modalClose = $("modalClose");
  var lastFocus = null;

  /* ------------------------------------------------------------------
     Small helpers
  ------------------------------------------------------------------ */
  function countWords(text) {
    var t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }
  function countChars(text) {
    return Array.from(text).length;
  }
  function tidy(text) {
    // collapse runs of blank lines, trim ends
    return text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ------------------------------------------------------------------
     Pop-up
  ------------------------------------------------------------------ */
  function showModal(title, text) {
    lastFocus = document.activeElement;
    modalTitle.textContent = title;
    modalText.textContent = text;
    modal.hidden = false;
    modalClose.focus();
  }
  function hideModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }
 modalClose.addEventListener("click", function () {
  playClickSound();
  hideModal();
});
  modal.addEventListener("click", function (e) { if (e.target === modal) hideModal(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hideModal();
    // keep focus inside the pop-up while it is open
    if (e.key === "Tab" && !modal.hidden) { e.preventDefault(); modalClose.focus(); }
  });

  /* ------------------------------------------------------------------
     Data layer (Supabase REST API, or local demo storage)
  ------------------------------------------------------------------ */
  function headers(extra) {
    var h = { "apikey": SUPABASE_KEY, "Content-Type": "application/json" };
    // legacy anon keys are JWTs and go in Authorization too; new publishable keys are not JWTs
    if (SUPABASE_KEY.indexOf("eyJ") === 0) h["Authorization"] = "Bearer " + SUPABASE_KEY;
    for (var k in extra) h[k] = extra[k];
    return h;
  }

  function loadMessages() {
    if (!USE_SUPABASE) {
      try { return Promise.resolve(JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]")); }
      catch (e) { return Promise.resolve([]); }
    }
    var url = SUPABASE_URL + "/rest/v1/" + TABLE +
      "?select=id,name,message,created_at&approved=eq.true&order=created_at.desc&limit=300";
    return fetch(url, { headers: headers({}) }).then(function (res) {
      if (!res.ok) throw new Error("Load failed (" + res.status + ")");
      return res.json();
    });
  }

  function saveMessage(name, message) {
    if (!USE_SUPABASE) {
      // Demo mode: stored in this browser only, shown straight away.
      var all = [];
      try { all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch (e) {}
      all.unshift({ id: "local-" + Date.now(), name: name, message: message, created_at: new Date().toISOString() });
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(all.slice(0, 300))); } catch (e) {}
      return Promise.resolve();
    }
    // approved is NOT sent: the database default (false) applies, and the
    // database rules reject anything else from public visitors.
    return fetch(SUPABASE_URL + "/rest/v1/" + TABLE, {
      method: "POST",
      headers: headers({ "Prefer": "return=minimal" }),
      body: JSON.stringify({ name: name, message: message })
    }).then(function (res) {
      if (!res.ok) throw new Error("Save failed (" + res.status + ")");
    });
  }

  /* ------------------------------------------------------------------
     Rendering
  ------------------------------------------------------------------ */
  var shownIds = null;

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function render(messages) {
    var ids = messages.map(function (m) { return m.id; }).join(",");
    if (ids === shownIds) return;           // nothing new: don't disturb the scroll position
    shownIds = ids;

    list.textContent = "";
    if (!messages.length) {
      var p = document.createElement("p");
      p.className = "board__empty";
      p.textContent = "no messages yet. be the first to sign!";
      list.appendChild(p);
    } else {
      var frag = document.createDocumentFragment();
      messages.forEach(function (m) {
        var entry = document.createElement("article");
        entry.className = "entry";

        var head = document.createElement("div");
        head.className = "entry__name";
        var who = document.createElement("span");
        who.textContent = m.name;                    // textContent: no HTML injection
        var when = document.createElement("span");
        when.className = "entry__date";
        when.textContent = formatDate(m.created_at);
        head.appendChild(who);
        head.appendChild(when);

        var body = document.createElement("p");
        body.className = "entry__text";
        body.textContent = m.message;

        entry.appendChild(head);
        entry.appendChild(body);
        frag.appendChild(entry);
      });
      list.appendChild(frag);
    }
    updateScrollbar();
  }
function refresh(showError) {
  return loadMessages().then(render).catch(function (error) {
    console.error("GUESTBOOK LOADING ERROR:", error);

    if (showError) {
      list.textContent = "";
      var p = document.createElement("p");
      p.className = "board__empty";
      p.textContent = "couldn't load messages. try refreshing the page.";
      list.appendChild(p);
      updateScrollbar();
    }
  });
}
  /* ------------------------------------------------------------------
     Live counters
  ------------------------------------------------------------------ */
  function updateCounters() {
    var n = countChars(nameInput.value);
    nameCount.textContent = n + "/" + MAX_NAME_CHARS;
    nameCount.classList.toggle("is-over", n > MAX_NAME_CHARS);

    var w = countChars(msgInput.value);
msgCount.textContent = w + "/" + MAX_MESSAGE_CHARS;
msgCount.classList.toggle("is-over", w > MAX_MESSAGE_CHARS);
  }
  nameInput.addEventListener("input", updateCounters);
  msgInput.addEventListener("input", updateCounters);

  /* ------------------------------------------------------------------
     Submit
  ------------------------------------------------------------------ */
function validate(name, message) {
  if (!name)
    return { field: nameInput, title: "name needed", text: "please enter a name or nickname." };

  if (countChars(name) > MAX_NAME_CHARS)
    return { field: nameInput, title: "name too long", text: "your name can be up to " + MAX_NAME_CHARS + " characters." };

  if (!message)
    return { field: msgInput, title: "message needed", text: "please write a message before submitting." };

  if (countChars(message) > MAX_MESSAGE_CHARS)
    return { field: msgInput, title: "message too long", text: "your message can be up to " + MAX_MESSAGE_CHARS + " characters." };

  return null;
}

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;

    playClickSound();

    var name = nameInput.value.trim().replace(/\s+/g, " ");
    var message = tidy(msgInput.value);

    var problem = validate(name, message);
    if (problem) {
      showModal(problem.title, problem.text);
      lastFocus = problem.field;            // return focus to the field that needs fixing
      return;
    }

    // Honeypot: bots fill hidden fields. Pretend it worked, send nothing.
    if (honeypot.value) {
      form.reset(); updateCounters();
      showModal("thanks for signing my guestbook!\nyour message is waiting for zopproval:)");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "sending...";

    saveMessage(name, message).then(function () {
      form.reset();
      updateCounters();
      if (USE_SUPABASE) {
        showModal("thanks for signing my guestbook!\nyour message is waiting for zopproval:)");
      } else {
       showModal("thanks for signing my guestbook!\nyour message is waiting for zopproval:)");
        return refresh(false).then(function () { list.scrollTop = 0; updateScrollbar(); });
      }
    }).catch(function () {
      showModal("not sent", "something went wrong while sending. please check your connection and try again.");
    }).then(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "submit";
    });
  });

  /* ------------------------------------------------------------------
     Custom scrollbar (lives inside the rectangle)
  ------------------------------------------------------------------ */
  var sb = $("scrollbar");
  var sbTrack = $("sbTrack");
  var sbThumb = $("sbThumb");
  var sbUp = $("sbUp");
  var sbDown = $("sbDown");

  function updateScrollbar() {
    var sh = list.scrollHeight, ch = list.clientHeight;
    var trackH = sbTrack.clientHeight;
    var scrollable = sh > ch + 1;
    sb.classList.toggle("sb--off", !scrollable);
    if (!scrollable || !trackH) {
      sbThumb.style.height = trackH + "px";
      sbThumb.style.transform = "translateY(0)";
      return;
    }
    var thumbH = Math.max(26, Math.round(trackH * ch / sh));
    var maxTop = trackH - thumbH;
    var top = Math.round((list.scrollTop / (sh - ch)) * maxTop);
    sbThumb.style.height = thumbH + "px";
    sbThumb.style.transform = "translateY(" + top + "px)";
  }

  list.addEventListener("scroll", updateScrollbar, { passive: true });
  window.addEventListener("resize", updateScrollbar);
  if ("ResizeObserver" in window) new ResizeObserver(updateScrollbar).observe(list);

  // drag the thumb
  var drag = null;
  sbThumb.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    sbThumb.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, top: list.scrollTop };
  });
  sbThumb.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var trackH = sbTrack.clientHeight, thumbH = sbThumb.offsetHeight;
    var range = trackH - thumbH;
    if (range <= 0) return;
    list.scrollTop = drag.top + (e.clientY - drag.y) * ((list.scrollHeight - list.clientHeight) / range);
  });
  function endDrag() { drag = null; }
  sbThumb.addEventListener("pointerup", endDrag);
  sbThumb.addEventListener("pointercancel", endDrag);

  // click the track to page up/down
  sbTrack.addEventListener("pointerdown", function (e) {
    if (e.target !== sbTrack) return;
    var r = sbThumb.getBoundingClientRect();
    var dir = e.clientY < r.top ? -1 : 1;
    list.scrollBy({ top: dir * list.clientHeight * 0.85, behavior: "smooth" });
  });

  // arrow buttons (hold to keep scrolling)
  function holdButton(btn, dir) {
    var timer = null;
    function stop() { clearInterval(timer); timer = null; }
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      list.scrollBy({ top: dir * 50 });
      stop();
      timer = setInterval(function () { list.scrollBy({ top: dir * 30 }); }, 60);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { btn.addEventListener(ev, stop); });
  }
  holdButton(sbUp, -1);
  holdButton(sbDown, 1);

  // keyboard: arrow keys work when the list is focused (native behaviour), nothing extra needed

  /* ------------------------------------------------------------------
     Start
  ------------------------------------------------------------------ */
  updateCounters();
  refresh(true);
  if (USE_SUPABASE) {
    setInterval(function () { if (!document.hidden) refresh(false); }, REFRESH_MS);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(false); });
  }
})();
var clickSound = new Audio("/assets/click.mp3");
clickSound.volume = 0.25;

function playClickSound() {
  clickSound.currentTime = 0;
  clickSound.play();
}
