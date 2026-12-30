import { sword as plainSword } from "./1-10-sword/1-sword.js";
import { sword as decentSword } from "./1-10-sword/2-sword.js";
import { sword as sturdySword } from "./1-10-sword/3-sword.js";
import { sword as ascendedSword } from "./1-10-sword/4-sword.js";

const SWORDS = [plainSword, decentSword, sturdySword, ascendedSword];
const SWORD_BY_ID = new Map(SWORDS.map((item) => [item.id, item]));
const SAVE_KEY = "ascension-the-sword-save-v1";

const $ = (selector) => document.querySelector(selector);
const ui = {
  gold: $("#goldValue"), storageCount: $("#storageCount"), tierBadge: $("#tierBadge"),
  stage: $("#swordStage"), image: $("#swordImage"), fallback: $("#imageFallback"),
  name: $("#swordName"), price: $("#salePrice"), description: $("#swordDescription"),
  tierText: $("#tierText"), cost: $("#enhanceCost"), successRateCompact: $("#successRateCompact"),
  successRate: $("#successRate"), transcendRate: $("#transcendRate"), failRate: $("#failRate"),
  successBar: $("#successBar"), transcendBar: $("#transcendBar"), failBar: $("#failBar"),
  chanceSummary: $("#chanceSummary"), storedThisCount: $("#storedThisCount"),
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

function formatRate(rate) {
  return `${Number(rate).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}%`;
}

function renderChance(sword) {
  const hasUpgrade = Boolean(sword.nextSwordId || sword.transcendSwordId);
  const success = hasUpgrade ? sword.successRate : 0;
  const transcend = hasUpgrade ? sword.transcendRate : 0;
  const fail = hasUpgrade ? sword.failRate : 0;

  ui.successRate.textContent = formatRate(success);
  ui.transcendRate.textContent = formatRate(transcend);
  ui.failRate.textContent = formatRate(fail);
  ui.successRateCompact.textContent = hasUpgrade ? formatRate(success) : "MAX";
  ui.successBar.style.width = `${success}%`;
  ui.transcendBar.style.width = `${transcend}%`;
  ui.failBar.style.width = `${fail}%`;
  ui.chanceSummary.textContent = hasUpgrade
    ? `성공 ${formatRate(success)} · 초월 ${formatRate(transcend)} · 실패 ${formatRate(fail)}`
    : "최고 단계 · 더 이상 강화할 수 없음";
  ui.cost.textContent = `${sword.enhanceCost}G`;
}

function render() {
  const sword = currentSword();
  const storedCount = getInventoryCount(sword.id);
  const canEnhance = Boolean(sword.nextSwordId || sword.transcendSwordId);
  const enoughGold = state.gold >= sword.enhanceCost;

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
  ui.storedThisCount.textContent = `${storedCount}개`;
  renderChance(sword);

  ui.enhance.disabled = !canEnhance || !enoughGold;
  if (!canEnhance) {
    ui.enhanceSubtext.textContent = `최고 단계 · 강화 불가 (기준 비용 ${sword.enhanceCost}G)`;
  } else if (!enoughGold) {
    ui.enhanceSubtext.textContent = `비용 ${sword.enhanceCost}G · 골드가 부족합니다`;
  } else {
    ui.enhanceSubtext.textContent = `비용 ${sword.enhanceCost}G · 성공 ${formatRate(sword.successRate)} · 초월 ${formatRate(sword.transcendRate)}`;
  }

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

    const card = document.createElement("article");
    card.className = "storage-entry";

    const imageWrap = document.createElement("div");
    imageWrap.className = "storage-image-wrap";
    const image = document.createElement("img");
    image.src = encodeURI(sword.image);
    image.alt = sword.name;
    image.onerror = () => { image.style.visibility = "hidden"; };
    imageWrap.append(image);

    const info = document.createElement("div");
    info.className = "entry-info";
    const name = document.createElement("strong");
    name.textContent = sword.name;
    const details = document.createElement("small");
    details.textContent = `${sword.tier}단계 · ${entry.count}개 보관 중`;
    const description = document.createElement("p");
    description.textContent = sword.description;
    info.append(name, details, description);

    card.append(imageWrap, info);
    ui.storageList.append(card);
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
  if (!sword.nextSwordId && !sword.transcendSwordId) return;
  if (state.gold < sword.enhanceCost) {
    setMessage(`강화하려면 ${sword.enhanceCost}G가 필요합니다. 현재 골드: ${state.gold}G`);
    showToast("골드가 부족합니다.");
    return;
  }

  // 강화 시도에는 성공/초월/실패 결과와 관계없이 비용이 소모됩니다.
  state.gold -= sword.enhanceCost;
  const roll = Math.random() * 100;
  const successLimit = sword.successRate;
  const transcendLimit = successLimit + sword.transcendRate;

  if (roll < successLimit) {
    const nextSword = SWORD_BY_ID.get(sword.nextSwordId);
    if (!nextSword) {
      state.gold += sword.enhanceCost;
      setMessage("다음 단계 검 데이터가 없어 강화 비용을 돌려드렸습니다.");
      render();
      return;
    }
    state.currentSwordId = nextSword.id;
    addLog(`강화 성공 · ${nextSword.name} 획득 · -${sword.enhanceCost}G`);
    setMessage(`강화 성공! ${nextSword.name}(으)로 성장했습니다. (-${sword.enhanceCost}G)`);
    showToast(`강화 성공! ${nextSword.name}`);
  } else if (roll < transcendLimit && sword.transcendSwordId) {
    const ascended = SWORD_BY_ID.get(sword.transcendSwordId);
    if (!ascended) {
      state.gold += sword.enhanceCost;
      setMessage("초월 검 데이터가 없어 강화 비용을 돌려드렸습니다.");
      render();
      return;
    }
    state.currentSwordId = ascended.id;
    addLog(`초월 성공 · ${ascended.name} 획득 · -${sword.enhanceCost}G`);
    setMessage(`초월 성공! 두 단계를 뛰어넘어 ${ascended.name}(으)로 진화했습니다! (-${sword.enhanceCost}G)`);
    showToast(`✦ 초월 성공! ${ascended.name} ✦`);
  } else {
    addLog(`${sword.name} 강화 실패 · 검 유지 · -${sword.enhanceCost}G`);
    setMessage(`강화에 실패했습니다. 검은 그대로 유지됩니다. (-${sword.enhanceCost}G)`);
    showToast("강화 실패… 검은 안전하게 유지됐습니다.");
  }

  render();
  animateSword();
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
