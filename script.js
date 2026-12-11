const OWNER_HASH = ""; // 원하시면 SHA-256 해시 입력
const REPO = "yoonseoband1/yuniverse";

const SEED = {
  entries: [
    { id: "1", date: "2026.12.11", title: "정원에 바람이 분 날", body: "꽃잎 몇 장이 분수 위로 떨어졌다." }
  ],
  awards: [
    { id: "a1", title: "Garden Breeze Award", body: "풍경이 다 해준 날에 수여." }
  ]
};

const $ = (s) => document.querySelector(s);
let db = structuredClone(SEED);
let sha = null;

async function hashText(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const isOwner = () => sessionStorage.getItem("yu_owner") === "1";

function startPetals() {
  const canvas = $("#petalsCanvas");
  const ctx = canvas.getContext("2d");
  const resize = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  };
  resize();
  addEventListener("resize", resize);

  const colors = ["rgba(244, 194, 208, 0.85)", "rgba(253, 232, 238, 0.9)", "rgba(227, 173, 190, 0.75)"];
  const petals = Array.from({ length: 22 }, () => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: 4 + Math.random() * 5,
    vy: 0.45 + Math.random() * 0.75,
    vx: -0.25 + Math.random() * 0.65,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.03,
    phase: Math.random() * Math.PI * 2,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of petals) {
      p.phase += 0.015;
      p.x += p.vx + Math.sin(p.phase) * 0.35;
      p.y += p.vy;
      p.angle += p.spin;
      if (p.y > canvas.height + 20) {
        p.y = -20;
        p.x = Math.random() * canvas.width;
      }
      if (p.x > canvas.width + 20) p.x = -20;
      if (p.x < -20) p.x = canvas.width + 20;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.2, p.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    requestAnimationFrame(tick);
  }
  tick();
}

function go(page) {
  const target = page === "awards" ? "awards" : "home";
  location.hash = `#${target}`;
  $("#page-home").classList.toggle("is-on", target === "home");
  $("#page-awards").classList.toggle("is-on", target === "awards");
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-on", b.dataset.go === target));
}

function esc(s = "") {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function render() {
  const owner = isOwner();
  $("#loginBtn").textContent = owner ? "owner ✓" : "login";
  $(".stamp").textContent = owner ? "owner mode" : "visitor mode";
  $("#writeBtn").classList.toggle("hidden", !owner);

  $("#feed").innerHTML = db.entries.map((e) => `
    <article class="memo">
      <div class="memo-top"><span>garden note</span><time>${esc(e.date || "")}</time></div>
      <h3 class="memo-title">${esc(e.title)}</h3>
      <p class="memo-body">${esc(e.body)}</p>
      ${owner ? `<button class="del-btn" data-del="entries:${e.id}">삭제</button>` : ""}
    </article>
  `).join("");

  $("#awards").innerHTML = db.awards.map((a) => `
    <article class="trophy">
      <h3 class="trophy-title">★ ${esc(a.title)}</h3>
      <p class="memo-body">${esc(a.body)}</p>
      ${owner ? `<button class="del-btn" data-del="awards:${a.id}">삭제</button>` : ""}
    </article>
  `).join("");
}

async function load() {
  const cached = localStorage.getItem("yu_db");
  if (cached) try { db = JSON.parse(cached); } catch {}
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      sha = j.sha;
      db = JSON.parse(decodeURIComponent(escape(atob(j.content.replace(/\n/g, "")))));
      localStorage.setItem("yu_db", JSON.stringify(db));
    }
  } catch {}
  render();
}

async function save() {
  localStorage.setItem("yu_db", JSON.stringify(db));
  const pat = localStorage.getItem("yu_pat");
  if (!pat) { $("#msg").textContent = "이 기기에만 저장됨 (PAT 넣으면 전체 반영)"; render(); return; }
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(db, null, 2))));
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${pat}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "update data.json", content, ...(sha ? { sha } : {}) })
  });
  if (r.ok) {
    const j = await r.json();
    sha = j.content.sha;
    $("#msg").textContent = "저장 완료!";
  } else {
    $("#msg").textContent = "PAT 권한 확인 필요";
  }
  render();
}

document.addEventListener("DOMContentLoaded", () => {
  startPetals();
  $("#enterBtn").addEventListener("click", () => $("#gate").classList.add("open"));
  document.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => go(el.dataset.go)));
  window.addEventListener("hashchange", () => go(location.hash.replace("#", "")));

  $("#loginBtn").addEventListener("click", () => {
    if (isOwner()) { sessionStorage.removeItem("yu_owner"); render(); return; }
    $("#loginModal").showModal();
  });
  $("#closeLogin").addEventListener("click", () => $("#loginModal").close());

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pass = $("#passInput").value;
    if (!OWNER_HASH) { alert("script.js의 OWNER_HASH를 먼저 설정하세요."); return; }
    if ((await hashText(pass)) !== OWNER_HASH) { alert("암호가 달라요."); return; }
    sessionStorage.setItem("yu_owner", "1");
    const pat = $("#patInput").value.trim();
    if (pat) localStorage.setItem("yu_pat", pat);
    $("#passInput").value = "";
    $("#loginModal").close();
    render();
  });

  $("#writeBtn").addEventListener("click", () => { $("#msg").textContent = ""; $("#writeForm").reset(); $("#writeModal").showModal(); });
  $("#closeWrite").addEventListener("click", () => $("#writeModal").close());

  $("#writeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isOwner()) return;
    const kind = $("#kindInput").value;
    const title = $("#titleInput").value.trim();
    const body = $("#bodyInput").value.trim();
    if (kind === "award") db.awards.unshift({ id: String(Date.now()), title, body });
    else db.entries.unshift({ id: String(Date.now()), date: new Date().toISOString().slice(0, 10).replace(/-/g, "."), title, body });
    await save();
    $("#writeModal").close();
  });

  document.addEventListener("click", async (e) => {
    const del = e.target.dataset?.del;
    if (!del || !isOwner()) return;
    const [k, id] = del.split(":");
    db[k] = db[k].filter((x) => x.id !== id);
    await save();
  });

  go(location.hash.replace("#", "") || "home");
  load();
});
