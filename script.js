const $ = (id) => document.getElementById(id);

const storage = {
  read(key) {
    try { return JSON.parse(localStorage.getItem(`yuniverse-${key}`) || "[]"); }
    catch { return []; }
  },
  write(key, value) {
    localStorage.setItem(`yuniverse-${key}`, JSON.stringify(value));
  }
};

function renderList(key, targetId) {
  const target = $(targetId);
  const items = storage.read(key);
  target.replaceChildren();

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "아직 기록이 없어. 첫 번째 기록을 남겨봐! ♡";
    target.append(empty);
    return;
  }

  items.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "entry";
    const content = document.createElement("span");
    content.textContent = item;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "삭제";
    remove.setAttribute("aria-label", `${index + 1}번째 기록 삭제`);
    remove.style.cssText = "float:right;border:0;background:transparent;color:#b36f92;cursor:pointer;font:inherit";
    remove.addEventListener("click", () => {
      const updated = storage.read(key);
      updated.splice(index, 1);
      storage.write(key, updated);
      renderList(key, targetId);
    });
    row.append(content, remove);
    target.append(row);
  });
}

function addForm(formId, key, targetId, formatter) {
  $(formId).addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = formatter(data);
    if (!value.trim()) return;
    const items = storage.read(key);
    items.unshift(value);
    storage.write(key, items);
    event.currentTarget.reset();
    renderList(key, targetId);
  });
}

addForm("historyForm", "history", "historyList", d => `${d.get("year")}년 · ${d.get("text")}`);
addForm("awardForm", "awards", "awardList", d => `${d.get("date")} · ${d.get("name")}`);
addForm("turtleForm", "turtle", "turtleList", d => d.get("text"));
addForm("gameForm", "games", "gameList", d => `${d.get("name")} · ${d.get("record")}`);
addForm("travelForm", "travel", "travelList", d => `${d.get("place")} · ${d.get("memo")}`);
addForm("guestForm", "guests", "guestList", d => `${d.get("name")}: ${d.get("message")}`);

["history", "awards", "turtle", "games", "travel", "guests"].forEach(key => {
  const ids = {history:"historyList", awards:"awardList", turtle:"turtleList", games:"gameList", travel:"travelList", guests:"guestList"};
  renderList(key, ids[key]);
});

$("myComment").value = localStorage.getItem("yuniverse-comment") || "";
$("saveComment").addEventListener("click", () => {
  localStorage.setItem("yuniverse-comment", $("myComment").value);
  $("installMessage").textContent = "메모를 이 브라우저에 저장했어.";
});

$("menuToggle").addEventListener("click", () => {
  const isOpen = $("nav").classList.toggle("open");
  $("menuToggle").setAttribute("aria-expanded", String(isOpen));
});
$("nav").querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  $("nav").classList.remove("open");
  $("menuToggle").setAttribute("aria-expanded", "false");
}));

let installPrompt = null;
const installButton = $("installButton");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});
window.addEventListener("appinstalled", () => {
  $("installMessage").textContent = "YUNIVERSE가 설치됐어. 환영해! ♡";
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      console.error("서비스 워커 등록 실패:", error);
    });
  });
}
