import { sword as plainSword } from "./1-10-sword/1-sword.js";
import { sword as decentSword } from "./1-10-sword/2-sword.js";
import { sword as sturdySword } from "./1-10-sword/3-sword.js";

const SWORDS = [plainSword, decentSword, sturdySword];
const SWORD_BY_ID = new Map(SWORDS.map((item) => [item.id, item]));
const SAVE_KEY = "ascension-the-sword-save-v1";

const $ = (selector) => document.querySelector(selector);
const ui = {
  gold: $("#goldValue"), storageCount: $("#storageCount"), tierBadge: $("#tierBadge"),
  stage: $("#swordStage"), image: $("#swordImage"), fallback: $("#imageFallback"),
  name: $("#swordName"), price: $("#salePrice"), description: $("#swordDescription"),
  tierText: $("#tierText"), rate: $("#successRate"), storedThisCount: $("#storedThisCount"),
  sell: $("#sellButton"), store: $("#storeButton"), enhance: $("#enhanceButton"),
  enhanceSubtext: $("#enhanceSubtext"), message: $("#systemMessage"), log: $("#logList"),
  modal: $("#storageModal"), storageList: $("#storageList"), storageEmpty: $("#storageEmpty"),
  toast: $("#toast")
};

const defaultState = () => ({ currentSwordId: "plain", gold: 0, inventory: [], logs: [] });
let state = loadState();
let toastTimer = null;

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const safeInventory = Array.isArray(parsed.inventory)
      ? parsed.inventory.filter((entry) => SWORD_BY_ID.has(entry?.swordId)).map((entry) => ({
          swordId: entry.swordId,
          count: Math.max(1, Math.floor(Number(entry.count) || 1))
        }))
      : [];
    const currentSwordId = SWORD_BY_ID.has(parsed.currentSwordId) ? parsed.currentSwordId : "plain";
    return {
      currentSwordId,
      gold: Math.max(0, Math.floor(Number(parsed.gold) || 0)),
      inventory: safeInventory,
      logs: Array.isArray(parsed.logs) ? parsed.logs.filter((line) => typeof line === "string").slice(0, 6) : []
    };
  } catch (error) {
    console.warn("Save data could not be loaded. A new game will start.", error);
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Save data could not be stored.", error);
    setMessage("브라우저 저장 공간에 접근할 수 없어 진행 상황이 저장되지 않을 수 있습니다.");
  }
}

function currentSword() {
  return SWORD_BY_ID.get(state.currentSwordId) ?? plainSword;
}

function getInventoryCount(swordId) {
  return state.inventory.find((entry) => entry.swordId === swordId)?.count ?? 0;
}

function addToInventory(swordId) {
  const found = state.inventory.find((entry) => entry.swordId === swordId);
  if (found) found.count += 1;
  else state.inventory.push({ swordId, count: 1 });
}

function removeFromInventory(swordId) {
  const found = state.inventory.find((entry) => entry.swordId === swordId);
  if (!found) return false;
  found.count -= 1;
  if (found.count <= 0) state.inventory = state.inventory.filter((entry) => entry.swordId !== swordId);
  return true;
}

function addLog(message) {
  const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  state.logs.unshift(`${time}|${message}`);
  state.logs = state.logs.slice(0, 6);
}

function setMessage(message) {
  ui.message.textContent = message;
}

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.toast.classList.remove("show"), 2300);
}

function render() {
  const sword = currentSword();
  const storedCount = getInventoryCount(sword.id);
  ui.gold.textContent = state.gold.toLocaleString("ko-KR");
  ui.storageCount.textContent = state.inventory.reduce((sum, item) => sum + item.count, 0);
  ui.tierBadge.textContent = sword.tierLabel;
  ui.stage.dataset.sword = sword.id;
  ui.image.src = encodeURI(sword.image);
  ui.image.alt = sword.name;
  ui.image.classList.remove("hidden");
  ui.name.textContent = sword.name;
  ui.price.textContent = sword.price.toLocaleString("ko-KR");
  ui.description.textContent = sword.description;
  ui.tierText.textContent = `${sword.tier}단계`;
  ui.rate.textContent = sword.nextSwordId ? `${Math.round(sword.successRate * 100)}%` : "MAX";
  ui.storedThisCount.textContent = `${storedCount}개`;
  ui.enhance.disabled = !sword.nextSwordId;
  ui.enhanceSubtext.textContent = sword.nextSwordId
    ? `성공률 ${Math.round(sword.successRate * 100)}% · 다음 단계에 도전`
    : "최고 단계 · 더 이상 강화할 수 없음";
  renderLogs();
  if (ui.modal.classList.contains("open")) renderInventory();
  saveState();
}

function renderLogs() {
  if (state.logs.length === 0) {
    ui.log.innerHTML = '<p class="empty-log">아직 기록이 없습니다. 첫 번째 행동을 시작해 보세요.</p>';
    return;
  }
  ui.log.replaceChildren();
  for (const entry of state.logs) {
    const [time, ...messageParts] = entry.split("|");
    const row = document.createElement("div");
    row.className = "log-item";
    const timeNode = document.createElement("time");
    timeNode.textContent = time;
    const textNode = document.createElement("span");
    textNode.textContent = messageParts.join("|");
    row.append(timeNode, textNode);
    ui.log.append(row);
  }
}

function renderInventory() {
  ui.storageList.replaceChildren();
  const entries = state.inventory.filter((entry) => entry.count > 0);
  ui.storageEmpty.classList.toggle("visible", entries.length === 0);
  for (const entry of entries) {
    const sword = SWORD_BY_ID.get(entry.swordId);
    if (!sword) continue;
    const row = document.createElement("article");
    row.className = "storage-entry";
    const image = document.createElement("img");
    image.src = encodeURI(sword.image);
    image.alt = "";
    image.onerror = () => { image.style.visibility = "hidden"; };
    const info = document.createElement("div");
    info.className = "entry-info";
    const name = document.createElement("strong");
    name.textContent = sword.name;
    const details = document.createElement("small");
    details.textContent = `${sword.tier}단계 · ${entry.count}개 보관 중`;
    info.append(name, details);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "equip-button";
    button.textContent = "교체 장착";
    button.addEventListener("click", () => equipStoredSword(sword.id));
    row.append(image, info, button);
    ui.storageList.append(row);
  }
}

function animateSword() {
  ui.stage.classList.remove("is-animating");
  void ui.stage.offsetWidth;
  ui.stage.classList.add("is-animating");
  window.setTimeout(() => ui.stage.classList.remove("is-animating"), 850);
}

function sellCurrentSword() {
  const sword = currentSword();
  state.gold += sword.price;
  state.currentSwordId = "plain";
  addLog(`${sword.name} 판매 · +${sword.price}G`);
  setMessage(`${sword.name}을(를) 판매했습니다. 새 1-sword를 받았습니다.`);
  render();
  animateSword();
  showToast(`+${sword.price} GOLD 획득!`);
}

function storeCurrentSword() {
  const sword = currentSword();
  addToInventory(sword.id);
  state.currentSwordId = "plain";
  addLog(`${sword.name} 보관함에 저장`);
  setMessage(`${sword.name}을(를) 보관했습니다. 새 1-sword로 다시 시작합니다.`);
  render();
  animateSword();
  showToast(`${sword.name} 보관 완료`);
}

function enhanceCurrentSword() {
  const sword = currentSword();
  if (!sword.nextSwordId) return;
  const success = Math.random() < sword.successRate;
  if (success) {
    const nextSword = SWORD_BY_ID.get(sword.nextSwordId);
    state.currentSwordId = nextSword.id;
    addLog(`강화 성공 · ${nextSword.name} 획득`);
    setMessage(`강화 성공! ${nextSword.name}(으)로 성장했습니다.`);
    showToast(`강화 성공! ${nextSword.name}`);
  } else {
    addLog(`${sword.name} 강화 실패 · 검 유지`);
    setMessage("강화에 실패했습니다. 다행히 검은 그대로 유지됩니다.");
    showToast("강화 실패… 검은 안전하게 유지됐습니다.");
  }
  render();
  animateSword();
}

function equipStoredSword(swordId) {
  if (!removeFromInventory(swordId)) return;
  const oldSword = currentSword();
  addToInventory(oldSword.id);
  const selectedSword = SWORD_BY_ID.get(swordId);
  state.currentSwordId = swordId;
  addLog(`${selectedSword.name} 장착 · ${oldSword.name} 보관`);
  setMessage(`${selectedSword.name}을(를) 장착했습니다. 기존 검은 보관함에 넣었습니다.`);
  render();
  animateSword();
  showToast(`${selectedSword.name} 장착 완료`);
}

function openStorage() {
  renderInventory();
  ui.modal.classList.add("open");
  ui.modal.setAttribute("aria-hidden", "false");
  $("#closeStorageButton").focus();
}

function closeStorage() {
  ui.modal.classList.remove("open");
  ui.modal.setAttribute("aria-hidden", "true");
  $("#openStorageButton").focus();
}

ui.image.addEventListener("error", () => {
  ui.image.style.display = "none";
  ui.fallback.classList.add("visible");
});
ui.image.addEventListener("load", () => {
  ui.image.style.display = "block";
  ui.fallback.classList.remove("visible");
});
ui.sell.addEventListener("click", sellCurrentSword);
ui.store.addEventListener("click", storeCurrentSword);
ui.enhance.addEventListener("click", enhanceCurrentSword);
$("#openStorageButton").addEventListener("click", openStorage);
$("#closeStorageButton").addEventListener("click", closeStorage);
ui.modal.addEventListener("click", (event) => { if (event.target === ui.modal) closeStorage(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && ui.modal.classList.contains("open")) closeStorage(); });

render();
