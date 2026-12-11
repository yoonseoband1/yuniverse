// 본인 비밀번호를 SHA-256으로 바꾼 값(지금은 비워둠 — 아래 안내대로 넣으세요)
const OWNER_PASS_HASH = "";

const DEFAULT_DATA = {
  entries: [
    {
      id: "1",
      title: "헤드셋 끼고 멍때리기",
      date: "2026.12.11",
      image: "cover.gif",
      body: "연핑크 방에 불 켜두고 음악만 틀어둔 날. awards는 위 메뉴를 눌러야만 들어갈 수 있게 분리했다."
    }
  ],
  awards: [
    {
      id: "a1",
      year: "2026",
      title: "Best Headphones Pose",
      body: "아무 생각 없이 턴테이블 앞에 앉아 있던 펭구에게 수여."
    }
  ]
};

const STORAGE_KEY = "yuniverse_cache_v1";
const SESSION_KEY = "yuniverse_unlocked";
const PAT_KEY = "yuniverse_pat";
const REPO_KEY = "yuniverse_repo";

let state = { data: structuredClone(DEFAULT_DATA), sha: null };

const $ = (s) => document.querySelector(s);

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function isOwner() {
  return sessionStorage.getItem(SESSION_KEY) === "1";
}

function setRoute(route) {
  const target = route === "awards" ? "awards" : "home";
  location.hash = `#${target}`;
  $("#view-home").classList.toggle("active", target === "home");
  $("#view-awards").classList.toggle("active", target === "awards");
  document.querySelectorAll(".nav-link").forEach((a) => {
    a.classList.toggle("active", a.dataset.route === target);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  observeReveals();
}

function observeReveals() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("is-visible")),
    { threshold: 0.08 }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
}

function escapeHtml(str = "") {
  return str.replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

function render() {
  const owner = isOwner();
  $("#authTrigger").textContent = owner ? "owner ✓" : "owner";
  $("#footerEditBtn").classList.toggle("hidden", !owner);

  const { entries, awards } = state.data;
  $("#entryCount").textContent = String(entries.length);

  $("#entriesList").innerHTML = entries.map((item, idx) => `
    <article class="entry reveal">
      <div class="entry-meta">
        <span>#${String(entries.length - idx).padStart(2, "0")}</span>
        <time>${escapeHtml(item.date || "")}</time>
      </div>
      <h3 class="entry-title">${escapeHtml(item.title)}</h3>
      ${item.image ? `<img class="entry-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />` : ""}
      <p class="entry-body">${escapeHtml(item.body)}</p>
      ${owner ? `
        <div class="owner-actions">
          <button class="ghost-btn" data-del="entries:${item.id}">삭제</button>
        </div>` : ""}
    </article>
  `).join("");

  $("#awardsList").innerHTML = awards.map((aw) => `
    <article class="award-card reveal">
      <div class="award-year">${escapeHtml(aw.year || "AWARD")}</div>
      <h3 class="award-title">${escapeHtml(aw.title)}</h3>
      <p class="award-body">${escapeHtml(aw.body)}</p>
      ${owner ? `
        <div class="owner-actions">
          <button class="ghost-btn" data-del="awards:${aw.id}">삭제</button>
        </div>` : ""}
    </article>
  `).join("");

  observeReveals();
}

async function loadData() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    try { state.data = JSON.parse(cached); } catch {}
  }
  const repo = localStorage.getItem(REPO_KEY) || "yoonseoband1/yuniverse";
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/data.json`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      state.sha = json.sha;
      const decoded = JSON.parse(decodeURIComponent(escape(atob(json.content.replace(/\n/g, "")))));
      state.data = decoded;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    }
  } catch {}
  render();
}

async function publishToGitHub() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  const pat = localStorage.getItem(PAT_KEY);
  const repo = ($("#repoInput").value || localStorage.getItem(REPO_KEY) || "yoonseoband1/yuniverse").trim();
  if (!pat) {
    $("#saveStatus").textContent = "이 기기에는 저장됨 (GitHub PAT 입력 시 전체 공개 반영)";
    render();
    return;
  }
  $("#saveStatus").textContent = "GitHub에 반영 중...";
  const content = btoa(unescape(encodeURIComponent(JSON.stringify(state.data, null, 2))));
  const body = { message: "Update yuniverse data.json", content, ...(state.sha ? { sha: state.sha } : {}) };
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/data.json`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${pat}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    $("#saveStatus").textContent = "저장 실패: PAT 권한이나 저장소 이름을 확인하세요.";
    return;
  }
  const updated = await res.json();
  state.sha = updated.content.sha;
  $("#saveStatus").textContent = "공개 반영 완료!";
  render();
}

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => $("#introCurtain").classList.add("done"), 650);
  setRoute(location.hash.replace("#", "") || "home");
  loadData();

  window.addEventListener("hashchange", () => setRoute(location.hash.replace("#", "")));
  document.querySelectorAll("[data-route]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      setRoute(el.dataset.route);
    });
  });

  $("#authTrigger").addEventListener("click", () => {
    const owner = isOwner();
    $("#tokenBox").classList.toggle("hidden", !owner);
    $("#logoutBtn").classList.toggle("hidden", !owner);
    $("#repoInput").value = localStorage.getItem(REPO_KEY) || "yoonseoband1/yuniverse";
    $("#authDialog").showModal();
  });

  $("#logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    $("#authDialog").close();
    render();
  });

  $("#authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pass = $("#passInput").value;
    if (!OWNER_PASS_HASH) {
      alert("script.js의 OWNER_PASS_HASH를 먼저 설정해 주세요.");
      return;
    }
    const digest = await sha256(pass);
    if (digest !== OWNER_PASS_HASH) {
      alert("암호가 맞지 않아요.");
      return;
    }
    sessionStorage.setItem(SESSION_KEY, "1");
    const pat = $("#patInput").value.trim();
    const repo = $("#repoInput").value.trim();
    if (pat) localStorage.setItem(PAT_KEY, pat);
    if (repo) localStorage.setItem(REPO_KEY, repo);
    $("#passInput").value = "";
    $("#authDialog").close();
    render();
  });

  $("#footerEditBtn").addEventListener("click", () => {
    $("#saveStatus").textContent = "";
    $("#editorForm").reset();
    $("#editorDialog").showModal();
  });

  $("#editorForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isOwner()) return;
    const type = $("#itemType").value;
    const title = $("#itemTitle").value.trim();
    const date = $("#itemDate").value.trim() || new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    const image = $("#itemImage").value.trim();
    const body = $("#itemBody").value.trim();

    if (type === "award") {
      state.data.awards.unshift({ id: String(Date.now()), year: date.slice(0, 4), title, body });
    } else {
      state.data.entries.unshift({ id: String(Date.now()), title, date, image, body });
    }
    await publishToGitHub();
    $("#editorDialog").close();
  });

  document.addEventListener("click", async (e) => {
    const closeId = e.target.dataset?.close;
    if (closeId) $(`#${closeId}`).close();

    const del = e.target.dataset?.del;
    if (del && isOwner()) {
      const [bucket, id] = del.split(":");
      state.data[bucket] = state.data[bucket].filter((x) => x.id !== id);
      await publishToGitHub();
    }
  });
});
