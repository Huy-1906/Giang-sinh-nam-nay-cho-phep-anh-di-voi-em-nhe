// Story flow: the film starts on load (~20 s, music) -> the question -> card composer.
// Test hooks: ?t=12 starts the film at 12 s, ?freeze=1 holds that frame, ?ask=1 / ?card=1 open those screens.
import { createWorld } from "./scenes.js";
import { createCard } from "./card.js";

gsap.registerPlugin(SplitText, CustomEase);
const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);

const CAPTIONS = {
  title: { title: true, line: "Giáng sinh năm nay…", sub: "anh có chuyện này muốn nói với em nè" },
  t18: { chip: "18:00", line: "Anh qua nhà đón em" },
  road: { chip: "18:00", line: "Đường đông lắm, anh đi sớm nha" },
  hem: { chip: "18:00", line: "Vào hẻm, tới nhà bé Thy" },
  t19: { chip: "19:00", line: "Mình đi ăn nhà hàng Âu nha" },
  place: { chip: "19:00", line: "Ngồi trên cao, ngắm Nhà thờ Đức Bà" },
  after: { chip: "Sau đó…", line: "Tới đó rồi em sẽ biết" },
};
// Same cue times as scenes.js, used only when WebGL is missing.
const FALLBACK_CUES = [[3.0, "title"], [7.0, "clear"], [9.0, "t18"], [10.2, "road"], [12.2, "hem"], [17.2, "t19"], [20.4, "place"], [27.2, "after"]];

const fade = $("fade");
const world = createWorld($("gl"));
const cap = $("caption"), chip = $("chip"), line = $("line");
let split = null, lastChip = "", sayN = 0;

function say(id) {
  if (id === "clear") return clearCaption();
  const c = CAPTIONS[id];
  if (!c) return;
  const n = ++sayN;
  const show = () => {
    if (n !== sayN) return; // a newer cue came in (seek or replay): only the latest one shows
    gsap.killTweensOf(line);
    if (split) split.revert();
    cap.classList.toggle("title", !!c.title);
    line.innerHTML = "";
    line.textContent = c.line;
    if (c.sub) {
      const s = document.createElement("span");
      s.className = "sub";
      s.textContent = c.sub;
      line.append(s);
    }
    gsap.set(line, { opacity: 1 });
    split = new SplitText(line, { type: "lines,words,chars", mask: "lines" });
    gsap.from(split.chars, { yPercent: 110, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.022 });
    const ch = c.chip || "";
    if (ch !== lastChip) {
      chip.textContent = ch;
      gsap.fromTo(chip, { opacity: 0, y: 8 }, { opacity: ch ? 1 : 0, y: 0, duration: 0.5, ease: "back.out(1.4)" });
      lastChip = ch;
    }
  };
  if (line.textContent) gsap.to(line, { opacity: 0, y: -6, duration: 0.25, ease: "power2.in", onComplete: () => { gsap.set(line, { y: 0 }); show(); } });
  else show();
}
function clearCaption() {
  sayN++;
  gsap.killTweensOf(line);
  gsap.to([line, chip], { opacity: 0, duration: 0.4 });
  lastChip = "";
}

function buildFilm() {
  if (world) return world.film(fade, say);
  const tl = gsap.timeline({ paused: true });
  for (const [t, id] of FALLBACK_CUES) tl.call(say, [id], t);
  tl.to({}, { duration: 0.01 }, 30.0);
  return tl;
}
let film = buildFilm();

// ---------- music ----------
const music = $("music"), muteBtn = $("mute");
music.addEventListener("error", () => { muteBtn.hidden = true; });
// Song analysis (243 s, ~64 BPM): intro 0–19 s, verse 19–70 s, build 70–74 s, first chorus
// 73.9–112 s, second 149–192 s, last 192–227 s. The owner wants the song from its very start,
// so the film runs over the intro; the song keeps looping on the question and the card.
const SONG_START = 0;
let synced = false;
// play() runs in the same task as the tap (iOS Safari only allows audio from a gesture).
function startMusic(from) {
  const t = SONG_START + from;
  if (music.readyState >= 1) music.currentTime = t;
  else music.addEventListener("loadedmetadata", () => { music.currentTime = t; }, { once: true });
  music.volume = 0;
  const p = music.play() || Promise.resolve();
  return p.then(() => {
    muteBtn.hidden = false;
    gsap.to(music, { volume: 0.9, duration: 1.2, ease: "sine.out" }); // starts mid-song: fade in
    return true;
  }).catch(() => false);
}
gsap.ticker.add(() => {
  if (!synced || music.paused || !film.isActive()) return;
  const t = music.currentTime - SONG_START;
  if (Math.abs(film.time() - t) > 0.12 && t > 0 && t < film.duration()) film.seek(t, false);
});
muteBtn.addEventListener("click", () => {
  music.muted = !music.muted;
  muteBtn.textContent = music.muted ? "♪̸" : "♪";
  muteBtn.setAttribute("aria-label", music.muted ? "Bật tiếng" : "Tắt tiếng");
});

// ---------- flow ----------
const bars = document.querySelectorAll(".bar");
function play(from = 0, withMusic = false) {
  synced = false;
  // The film starts at once (the gift opens under her finger); the music joins as soon as it
  // plays and the ticker keeps the two together. Blocked: any later touch brings it in.
  if (withMusic) startMusic(from).then((ok) => { synced = ok; if (!ok) armSoundTap(); });
  $("ask").hidden = true;
  $("card").hidden = true;
  gsap.to(bars, { scaleY: 1, duration: 1.2, ease: "expo.inOut" });
  film.eventCallback("onComplete", ask);
  if (world) world.idle(false);
  film.seek(from, false);
  if (qs.has("freeze")) film.pause();
  else film.play();
}
function ask() {
  clearCaption();
  const el = $("ask");
  el.hidden = false;
  const q = $("askq");
  if (q._split) q._split.revert();
  q._split = new SplitText(q, { type: "lines,words,chars", mask: "lines" });
  gsap.timeline()
    .from(q._split.chars, { yPercent: 110, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.02 })
    .from(".ask-row .btn", { y: 16, opacity: 0, duration: 0.6, ease: "back.out(1.4)", stagger: 0.1 }, "-=0.3");
}
// Silent: listens for the first touch, click, scroll or key anywhere (iOS counts touchend / click).
const UNLOCK = ["pointerdown", "touchend", "click", "keydown"];
let armed = false;
function armSoundTap() {
  if (armed) return;
  armed = true;
  const go = () => {
    if (!armed) return;
    armed = false;
    UNLOCK.forEach((e) => removeEventListener(e, go, true));
    const t = film.isActive() ? film.time() : 0;
    startMusic(t).then((ok) => { synced = ok; if (!ok) armSoundTap(); }); // still blocked: wait for the next touch
  };
  UNLOCK.forEach((e) => addEventListener(e, go, true));
}

// "Để em nghĩ đã" runs away a few times, then gives in.
const lines = ["Nghĩ lẹ lẹ nha em bé 🙈", "Bé Thy ơi, nút kia nè…", "Thôi đi với anh đi mà"];
let dodges = 0;
$("maybe").addEventListener("click", (e) => {
  const b = e.currentTarget;
  $("asknote").textContent = lines[Math.min(dodges, lines.length - 1)];
  dodges++;
  if (dodges >= 4) { b.hidden = true; return; }
  const dx = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 60);
  const dy = 20 + Math.random() * 70; // downward, so it never covers the question
  b.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 12}deg)`;
});

const card = createCard({ cv: $("cardcv"), imgEl: $("cardimg"), msg: $("msg"), photoInput: $("photo"), nameEl: $("photoname"), saveBtn: $("save"), hintEl: $("savehint") });
function openCard() {
  $("ask").hidden = true;
  const c = $("card");
  c.hidden = false;
  gsap.from(".card-inner > *", { y: 20, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.06 });
  gsap.to(bars, { scaleY: 0, duration: 0.8, ease: "expo.inOut" });
  card.draw();
}
$("yes").addEventListener("click", () => {
  confetti();
  setTimeout(openCard, 900);
});
$("replay").addEventListener("click", () => {
  $("maybe").hidden = false;
  $("maybe").style.transform = "";
  $("asknote").textContent = "";
  dodges = 0;
  play(0, true);
});

// Snow of small hearts and stars over the question when she says yes.
function confetti() {
  const glyphs = ["❤", "✦", "❄", "❤"];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement("span");
    s.textContent = glyphs[i % glyphs.length];
    s.style.cssText = `position:fixed;z-index:10;left:50%;top:55%;font-size:${14 + Math.random() * 18}px;color:${i % 2 ? "#ffcf86" : "#ff6b7d"};pointer-events:none`;
    document.body.append(s);
    gsap.to(s, {
      x: (Math.random() - 0.5) * innerWidth * 0.9, y: -innerHeight * (0.2 + Math.random() * 0.4),
      rotation: (Math.random() - 0.5) * 300, opacity: 0, duration: 1.4 + Math.random() * 0.6, ease: "power2.out",
      onComplete: () => s.remove(),
    });
  }
}

// ---------- test hooks ----------
if (qs.has("card")) openCard();
else if (qs.has("ask")) { gsap.set(bars, { scaleY: 1 }); ask(); }
else if (qs.has("t")) play(+qs.get("t") || 0);
else showGift(); // the present first: opening it is the touch iPhone needs before it plays sound

// Opening gift. play() is called inside the tap, so music.play() runs in the gesture (iOS rule).
function showGift() {
  const g = $("gift");
  g.hidden = false;
  if (world) world.idle(true); // the 3D present turns slowly behind the words
  gsap.from(g.children, { y: 24, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.12 });
  g.addEventListener("click", () => {
    if (g.classList.contains("open")) return;
    g.classList.add("open");
    play(0, true);
    confetti();
    gsap.to(g, { opacity: 0, duration: 0.6, ease: "power2.out", onComplete: () => { g.hidden = true; } });
  });
}
window.__film = () => film;
window.__stats = () => world && world.stats();
if (qs.has("debug")) setInterval(() => console.log("film", film.time().toFixed(2), "song", music.currentTime.toFixed(2)), 2000);
