const OWNER_HASH = ""; // 여기에 본인 SHA-256 해시 입력
const REPO = "yoonseoband1/yuniverse";

const SEED = {
  history: [
    { id: "h1", year: "2026", title: "나만의 궁전 아카이브 오픈", body: "수채화 정원 위에 내 이야기를 차곡차곡 쌓기 시작한 날." }
  ],
  turtle: [
    { id: "t1", date: "2026.12.11", title: "거북이 일기", body: "오늘도 느긋하게 일광욕 중." }
  ],
  awards: [
    { id: "a1", year: "2026", title: "Garden Breeze Award", body: "풍경이 다 해준 날에 수여." }
  ],
  hobby: [
    { id: "b1", date: "2026.12", title: "요즘 빠진 것", body: "수채화 그림 모으기, 조용히 기록 남기기." }
  ],
  who: {
    bio: "천천히, 하지만 나만의 속도로 걷는 사람. 아래에 내가 어떤 사람인지 한 줄 남겨주세요!"
  },
  comments: [
    { id: "c1", author: "첫 방문자", date: "2026.12.11", text: "궁전 정원 분위기 너무 좋다! 거북이 소식도 기대할게." }
  ]
};

const PAGES = ["history", "turtle", "awards", "hobby", "who"];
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
  const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  resize();
  addEventListener("resize", resize);

  const colors = ["rgba(255, 250, 235, 0.85)", "rgba(252, 235, 210, 0.8)", "rgba(235, 245, 255, 0.8)"];
  const petals = Array.from({ length: 20 }, () => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    r: 3.5 + Math.random() * 4.5,
    vy: 0.4 + Math.random() * 0.7,
    vx: -0.2 + Math.random() * 0.6,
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
      if (p.y > canvas.height + 20) { p.y = -20; p.x = Math.random() * canvas.width; }
      if (p.x > canvas.width + 20) p.x = -20;
      if (p.x < -20) p.x = canvas.width + 20;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.2, p.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    requestAnimationFrame(tick);
  }
  tick();
}

function go(page) {
  const target = PAGES.includes(page) ? page : "history";
  location.hash = `#${target}`;
  PAGES.forEach((p) => {
    $(`#page-${p}`).classList.toggle("is-on", p === target);
  });
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-on", b.dataset.go === target));
}

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderList(elId, items, bucket, extraClass = "") {
  const owner = isOwner();
  $(elId).innerHTML = (items || []).map((item) => `
    <article class="card ${extraClass}">
      <div class="card-meta">${esc(item.year || item.date || "")}</div>
      <h3 class="card-title">${esc(item.title)}</h3>
      <p class="card-body">${esc(item.body)}</p>
      ${owner ? `<button class="del-btn" data-del="${bucket}:${item.id}">삭제</button>` : ""}
    </article>
  `).join("");
}

function render() {
  const owner = isOwner();
  $("#loginBtn").textContent = owner ? "owner ✓" : "login";
  $("#writeBtn").classList.toggle("hidden", !owner);

  renderList("#list-history", db.history, "history");
  renderList("#list-turtle", db.turtle, "turtle", "turtle-style");
  renderList("#list-awards", db.awards, "awards", "award-style");
  renderList("#list-hobby", db.hobby, "hobby");

  $("#whoBio").textContent = db.who?.bio || SEED.who.bio;
  $("#list-comments").innerHTML = (db.comments || []).map((c) => `
    <article class="comment-item">
      <div class="comment-top">
        <span>${esc(c.author)}</span>
        <time>${esc(c.date || "")}</time>
      </div>
      <p class="card-body">${esc(c.text)}</p>
      ${owner ? `<button class="del-btn" data-del="comments:${c.id}">삭제</button>` : ""}
    </article>
  `).join("");
}

async function load() {
  const cached = localStorage.getItem("yu_db_v2");
  if (cached) try { db = { ...structuredClone(SEED), ...JSON.parse(cached) }; } catch {}
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      sha = j.sha;
      const parsed = JSON.parse(decodeURIComponent(escape(atob(j.content.replace(/\n/g, "")))));
      db = { ...structuredClone(SEED), ...parsed };
      localStorage.setItem("yu_db_v2", JSON.stringify(db));
    }
  } catch {}
  render();
}

async function save() {
  localStorage.setItem("yu_db_v2", JSON.stringify(db));
  const pat = localStorage.getItem("yu_pat");
  if (!pat) {
    if ($("#msg")) $("#msg").textContent = "이 기기에 저장됨 (PAT 로그인 시 전체 공개 반영)";
    render();
    return;
  }
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(db, null, 2))));
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${pat}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "update data.json", content, ...(sha ? { sha } : {}) })
  });
  if (r.ok) {
    const j = await r.json();
    sha = j.content.sha;
    if ($("#msg")) $("#msg").textContent = "저장 완료!";
  } else if ($("#msg")) {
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

  $("#writeBtn").addEventListener("click", () => {
    $("#msg").textContent = "";
    $("#writeForm").reset();
    $("#writeModal").showModal();
  });
  $("#closeWrite").addEventListener("click", () => $("#writeModal").close());

  $("#writeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isOwner()) return;
    const kind = $("#kindInput").value;
    const dateVal = $("#dateInput").value.trim() || new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    const title = $("#titleInput").value.trim();
    const body = $("#bodyInput").value.trim();

    if (kind === "whoBio") {
      db.who = { bio: body };
    } else if (kind === "history" || kind === "awards") {
      db[kind].unshift({ id: String(Date.now()), year: dateVal, title: title || "기록", body });
    } else {
      db[kind].unshift({ id: String(Date.now()), date: dateVal, title: title || "기록", body });
    }
    await save();
    $("#writeModal").close();
  });

  // 방문자 코멘트 등록
  $("#commentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const author = $("#commentAuthor").value.trim();
    const text = $("#commentText").value.trim();
    if (!author || !text) return;
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    db.comments.unshift({ id: String(Date.now()), author, date, text });
    $("#commentForm").reset();
    await save();
  });

  // 관리자 삭제
  document.addEventListener("click", async (e) => {
    const del = e.target.dataset?.del;
    if (!del || !isOwner()) return;
    const [bucket, id] = del.split(":");
    db[bucket] = (db[bucket] || []).filter((x) => x.id !== id);
    await save();
  });

  go(location.hash.replace("#", "") || "history");
  load();
});
