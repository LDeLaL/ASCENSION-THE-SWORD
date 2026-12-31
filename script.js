import { sword as plainSword } from "./1-10-sword/1-sword.js";
import { sword as decentSword } from "./1-10-sword/2-sword.js";
import { sword as sturdySword } from "./1-10-sword/3-sword.js";
import { sword as ascendedSword } from "./1-10-sword/4-sword.js";
import { sword as fireSword } from "./1-10-sword/5-sword.js";
import { sword as blackIronSword } from "./1-10-sword/6-sword.js";
import { sword as frostSword } from "./1-10-sword/7-sword.js";
import { sword as flintDagger } from "./1-10-sword/8-sword.js";
import { createCodex } from "./system/codex.js";

const SWORDS = [plainSword, decentSword, sturdySword, ascendedSword, fireSword, blackIronSword, frostSword, flintDagger];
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
  reset: $("#resetGameButton"),
  enhanceSubtext: $("#enhanceSubtext"), message: $("#systemMessage"),
  modal: $("#storageModal"), storageList: $("#storageList"), storageEmpty: $("#storageEmpty"),
  toast: $("#toast")
};

const defaultState = () => ({ currentSwordId: "plain", gold: 500, inventory: [], discoveredSwordIds: ["plain"] });
let state = loadState();
let toastTimer = null;
let isShattering = false;
let shatterDisplaySwordId = null;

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
    const discoveredSwordIds = new Set(
      Array.isArray(parsed.discoveredSwordIds)
        ? parsed.discoveredSwordIds.filter((id) => SWORD_BY_ID.has(id))
        : []
    );
    // 이전 버전의 저장 데이터도 현재 검과 보관 중인 검은 발견한 것으로 복구합니다.
    discoveredSwordIds.add("plain");
    discoveredSwordIds.add(currentSwordId);
    safeInventory.forEach((entry) => discoveredSwordIds.add(entry.swordId));
    return {
      currentSwordId,
      gold: Math.max(0, Math.floor(Number(parsed.gold) || 0)),
      inventory: safeInventory,
      discoveredSwordIds: [...discoveredSwordIds]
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
  // 파손 연출이 끝날 때까지는 기존 검을 화면에 남기되, 저장 데이터는 이미 1단계로 초기화합니다.
  return SWORD_BY_ID.get(shatterDisplaySwordId ?? state.currentSwordId) ?? plainSword;
}

function getInventoryCount(swordId) {
  return state.inventory.find((entry) => entry.swordId === swordId)?.count ?? 0;
}

function markDiscovered(swordId) {
  if (!state.discoveredSwordIds.includes(swordId)) state.discoveredSwordIds.push(swordId);
}

function addToInventory(swordId) {
  markDiscovered(swordId);
  const found = state.inventory.find((entry) => entry.swordId === swordId);
  if (found) found.count += 1;
  else state.inventory.push({ swordId, count: 1 });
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
  ui.cost.textContent = (sword.nextSwordId || sword.transcendSwordId) ? `${sword.enhanceCost}G` : "MAX";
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

  ui.enhance.disabled = isShattering || !canEnhance || !enoughGold;
  ui.sell.disabled = isShattering;
  ui.store.disabled = isShattering;
  ui.reset.disabled = isShattering;
  if (!canEnhance) {
    ui.enhanceSubtext.textContent = "최고 단계 · 더 이상 강화할 수 없습니다";
  } else if (!enoughGold) {
    ui.enhanceSubtext.textContent = `비용 ${sword.enhanceCost}G · 골드가 부족합니다`;
  } else {
    ui.enhanceSubtext.textContent = `비용 ${sword.enhanceCost}G · 성공 ${formatRate(sword.successRate)} · 초월 ${formatRate(sword.transcendRate)}`;
  }

  if (ui.modal.classList.contains("open")) renderInventory();
  codex.refresh();
  saveState();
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

function animateShatter(onComplete) {
  ui.stage.classList.remove("is-animating", "is-shattering");
  ui.stage.querySelector(".shatter-debris")?.remove();

  const debris = document.createElement("div");
  debris.className = "shatter-debris";

  // 칼 조각 대신, 칼 주변에서 시작해 회색 먼지처럼 퍼지는 파티클을 생성합니다.
  const particleCount = 32;
  for (let i = 0; i < particleCount; i += 1) {
    const angle = (Math.PI * 2 * i) / particleCount + Math.sin(i * 2.17) * 0.18;
    const distance = 75 + ((i * 37) % 105);
    const startX = Math.sin(i * 1.73) * 78;
    const startY = Math.cos(i * 2.31) * 33;
    const particle = document.createElement("span");
    particle.className = "shatter-particle";
    particle.style.setProperty("--sx", `${startX.toFixed(1)}px`);
    particle.style.setProperty("--sy", `${startY.toFixed(1)}px`);
    particle.style.setProperty("--dx", `${(Math.cos(angle) * distance).toFixed(1)}px`);
    particle.style.setProperty("--dy", `${(Math.sin(angle) * distance * 0.72).toFixed(1)}px`);
    particle.style.setProperty("--size", `${5 + ((i * 7) % 8)}px`);
    particle.style.setProperty("--delay", `${(i % 8) * 22}ms`);
    debris.append(particle);
  }

  ui.stage.append(debris);
  void ui.stage.offsetWidth;
  ui.stage.classList.add("is-shattering");

  window.setTimeout(() => {
    ui.stage.classList.remove("is-shattering");
    debris.remove();
    if (typeof onComplete === "function") onComplete();
  }, 1050);
}

function sellCurrentSword() {
  if (isShattering) return;
  const sword = currentSword();
  markDiscovered(sword.id);
  state.gold += sword.price;
  state.currentSwordId = "plain";
  setMessage(`${sword.name}을(를) 판매했습니다. 새 1-sword를 받았습니다.`);
  render();
  animateSword();
  showToast(sword.price > 0 ? `+${sword.price} GOLD 획득!` : "판매 완료 · +0 GOLD");
}

function storeCurrentSword() {
  if (isShattering) return;
  const sword = currentSword();
  addToInventory(sword.id);
  state.currentSwordId = "plain";
  setMessage(`${sword.name}을(를) 보관했습니다. 새 1-sword로 다시 시작합니다.`);
  render();
  animateSword();
  showToast(`${sword.name} 보관 완료`);
}

function resetGame() {
  if (isShattering) return;
  const confirmed = window.confirm(
    "정말 처음부터 다시 시작할까요?\n보유 골드와 현재 검, 보관함 기록이 모두 초기화됩니다."
  );
  if (!confirmed) return;

  state = defaultState();
  ui.modal.classList.remove("open");
  ui.modal.setAttribute("aria-hidden", "true");
  codex.close();
  render();
  setMessage("새로운 여정을 시작합니다. 첫 번째 검부터 다시 도전해 보세요!");
  animateSword();
  showToast("게임이 처음부터 다시 시작되었습니다.");
}

function enhanceCurrentSword() {
  if (isShattering) return;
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
    markDiscovered(nextSword.id);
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
    markDiscovered(ascended.id);
    const tierJump = ascended.tier - sword.tier;
    setMessage(tierJump > 1
      ? `초월 성공! 두 단계를 뛰어넘어 ${ascended.name}(으)로 진화했습니다! (-${sword.enhanceCost}G)`
      : `초월 판정 성공! ${ascended.name}을(를) 획득했습니다. (-${sword.enhanceCost}G)`);
    showToast(`✦ 초월 성공! ${ascended.name} ✦`);
  } else {
    // 실패하면 추가 보상이나 보관 처리 없이 현재 검을 파괴하고 1단계로 초기화합니다.
    state.currentSwordId = plainSword.id;
    shatterDisplaySwordId = sword.id;
    isShattering = true;
    setMessage(`강화 실패! ${sword.name}이(가) 파괴됩니다. 1단계 검으로 돌아갑니다. (-${sword.enhanceCost}G)`);
    showToast("강화 실패 · 검이 파괴되었습니다.");
    render(); // 현재 화면은 기존 검을 보여주지만 저장 데이터는 1단계로 바뀝니다.
    animateShatter(() => {
      shatterDisplaySwordId = null;
      isShattering = false;
      render();
      setMessage(`강화 실패로 ${sword.name}이(가) 깨졌습니다. 1단계 검으로 초기화되었으며 별도 보상은 없습니다.`);
      animateSword();
    });
    return;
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

const codex = createCodex({
  swords: SWORDS,
  getDiscoveredSwordIds: () => state.discoveredSwordIds
});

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
ui.reset.addEventListener("click", resetGame);
$("#openStorageButton").addEventListener("click", openStorage);
$("#closeStorageButton").addEventListener("click", closeStorage);
ui.modal.addEventListener("click", (event) => { if (event.target === ui.modal) closeStorage(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && ui.modal.classList.contains("open")) closeStorage(); });

render();
