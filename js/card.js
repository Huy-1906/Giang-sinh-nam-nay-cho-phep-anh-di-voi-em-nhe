// The reply card: 1080×1350 (Instagram portrait), drawn on a canvas from her words and an
// optional photo, then saved to the phone (share sheet) or downloaded.
const W = 1080, H = 1350;
const DISPLAY = '"Playfair Display", Georgia, serif';
const BODY = '"Be Vietnam Pro", system-ui, sans-serif';
const GOLD = "#ffcf86", INK = "#f6ecdc", DIM = "#c9bda9", BERRY = "#c9344a";

function wrap(g, text, maxW) {
  const out = [];
  for (const para of text.split(/\n/)) {
    let cur = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? cur + " " + w : w;
      if (g.measureText(next).width > maxW && cur) { out.push(cur); cur = w; } else cur = next;
    }
    out.push(cur);
  }
  return out;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
// Nhà thờ Đức Bà in gold line art with little LED dots, centred at (cx, base).
function cathedral(g, cx, base, s) {
  g.save();
  g.translate(cx, base);
  g.scale(s, s);
  g.strokeStyle = GOLD;
  g.lineWidth = 2.2 / s * 1.2;
  g.lineJoin = "round";
  g.shadowColor = GOLD;
  g.shadowBlur = 14;
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, -y) : g.moveTo(x, -y))); g.stroke(); };
  // 2026: each tower is a netted scaffold, a square shaft, sloped shoulders, a thin top, a neon cross
  for (const sx of [-1, 1]) {
    const x = sx * 11;
    P([[x - 4.6, 0], [x - 4.6, 40], [x - 2, 49], [x - 2, 54], [x + 2, 54], [x + 2, 49], [x + 4.6, 40], [x + 4.6, 0]]);
    P([[x, 54], [x, 59]]);
    P([[x - 1.5, 57.6], [x + 1.5, 57.6]]);
    g.save(); // vertical LED stripes of the net
    g.globalAlpha = 0.45;
    g.lineWidth *= 0.5;
    for (const dx of [-2.3, 0, 2.3]) P([[x + dx, 2], [x + dx, 39]]);
    g.restore();
  }
  P([[-7, 0], [-7, 21], [0, 27], [7, 21], [7, 0]]);
  g.beginPath(); g.arc(0, -15.5, 2.6, 0, Math.PI * 2); g.stroke();
  for (const x of [-4.5, 0, 4.5]) {
    const h = x === 0 ? 5.2 : 4.2;
    P([[x - 1.2, 0], [x - 1.2, h - 1.2], [x, h], [x + 1.2, h - 1.2], [x + 1.2, 0]]);
  }
  g.restore();
}

export function createCard({ cv, imgEl, msg, photoInput, nameEl, saveBtn, hintEl }) {
  const g = cv.getContext("2d");
  let photo = null;
  let fontsReady = false;
  const fontsLoaded = Promise.all([
    document.fonts.load(`600 80px ${DISPLAY}`, "Giáng sinh"),
    document.fonts.load(`italic 400 52px ${DISPLAY}`, "Em đồng ý"),
    document.fonts.load(`500 28px ${BODY}`, "Sài Gòn"),
  ]).catch(() => {}).then(() => document.fonts.ready).then(() => { fontsReady = true; render(); });
  // Fixed star field so the card does not change on every keystroke.
  const stars = Array.from({ length: 90 }, (_, i) => [((i * 7919) % 1000) / 1000 * W, ((i * 104729) % 1000) / 1000 * H * 0.7, 0.6 + ((i * 31) % 10) / 8]);

  function draw() {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#070a1c");
    bg.addColorStop(0.55, "#17143a");
    bg.addColorStop(1, "#3a1e3c");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,240,220,.7)";
    for (const [x, y, r] of stars) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillStyle = GOLD;
    g.font = `500 28px ${BODY}`;
    g.letterSpacing = "8px";
    g.fillText("25 · 12 · SÀI GÒN", W / 2, 120);
    g.letterSpacing = "0px";
    g.fillStyle = INK;
    g.font = `600 78px ${DISPLAY}`;
    g.fillText("Giáng sinh năm nay", W / 2, 215);

    // photo, or the cathedral drawing when there is none
    let y = 270;
    if (photo) {
      const bw = 820, bh = 640, bx = (W - bw) / 2;
      g.save();
      roundRect(g, bx, y, bw, bh, 34);
      g.clip();
      const k = Math.max(bw / photo.width, bh / photo.height);
      const pw = photo.width * k, ph = photo.height * k;
      g.drawImage(photo, bx + (bw - pw) / 2, y + (bh - ph) / 2, pw, ph);
      g.restore();
      g.strokeStyle = "rgba(255,207,134,.6)";
      g.lineWidth = 3;
      roundRect(g, bx, y, bw, bh, 34);
      g.stroke();
      y += bh + 90;
    } else {
      cathedral(g, W / 2, 800, 8.2);
      y = 900;
    }

    // her words
    const text = (msg.value || msg.placeholder).trim();
    g.fillStyle = msg.value ? INK : "rgba(246,236,220,.45)";
    let size = 54;
    g.font = `italic 400 ${size}px ${DISPLAY}`;
    let lines = wrap(g, text, 860);
    while (lines.length > (photo ? 3 : 4) && size > 34) {
      size -= 4;
      g.font = `italic 400 ${size}px ${DISPLAY}`;
      lines = wrap(g, text, 860);
    }
    const lh = size * 1.3;
    const room = H - 150 - y;
    let ty = y + Math.max(0, (room - lines.length * lh) / 2) + size * 0.8;
    for (const l of lines) { g.fillText(l, W / 2, ty); ty += lh; }

    // footer
    g.fillStyle = DIM;
    g.font = `500 26px ${BODY}`;
    g.fillText("18:00 anh đón em  ·  19:00 ăn tối, ngắm Nhà thờ Đức Bà", W / 2, H - 92);
    g.fillStyle = BERRY;
    g.font = `italic 500 34px ${DISPLAY}`;
    g.fillText("Nhã Thy ❤", W / 2, H - 42);
  }

  // The preview is a real <img>, so on a phone she can long-press it and save it to Photos.
  const isPhone = matchMedia("(pointer: coarse)").matches;
  let timer = 0;
  function render() {
    draw();
    imgEl.src = cv.toDataURL("image/jpeg", 0.92);
  }
  const renderSoon = () => { clearTimeout(timer); timer = setTimeout(render, 220); };

  msg.addEventListener("input", renderSoon);
  if (photoInput) photoInput.addEventListener("change", () => {
    const f = photoInput.files && photoInput.files[0];
    nameEl.textContent = f ? f.name : "Chưa có ảnh";
    if (!f) { photo = null; render(); return; }
    const img = new Image();
    img.onload = () => { photo = img; render(); };
    img.src = URL.createObjectURL(f);
  });

  // Phone: the button opens the share sheet (iOS / Android show "Lưu hình ảnh").
  // Computer: the button downloads the file straight away.
  saveBtn.textContent = isPhone ? "Lưu ảnh" : "Tải ảnh về";
  hintEl.textContent = isPhone ? "Giữ lâu vào ảnh để lưu, hoặc bấm nút. Lưu xong gửi anh qua IG nha" : "Ảnh tải về máy rồi thì gửi anh qua IG nha";
  saveBtn.addEventListener("click", async () => {
    await fontsLoaded;
    clearTimeout(timer);
    render();
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.92));
    if (!blob) return;
    const file = new File([blob], "gui-cho-anh-ne.jpg", { type: "image/jpeg" });
    if (isPhone && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });

  return { draw: () => (fontsReady ? render() : fontsLoaded) };
}
