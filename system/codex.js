/**
 * ASCENSION THE SWORD - Sword Codex
 * Renders the book-style collection from the sword data supplied by script.js.
 */

const $ = (selector, root = document) => root.querySelector(selector);

function formatGold(value) {
  return `${Number(value ?? 0).toLocaleString("ko-KR")}G`;
}

function formatRate(value) {
  const rate = Number(value ?? 0);
  return `${rate.toLocaleString("ko-KR", { maximumFractionDigits: 1 })}%`;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function buildKnownCard(sword) {
  const card = createElement("article", "codex-card codex-card-known");
  card.setAttribute("aria-label", `${sword.tier}단계 ${sword.name}`);

  const cardHeading = createElement("div", "codex-card-heading");
  cardHeading.append(
    createElement("span", "codex-tier", `TIER ${String(sword.tier).padStart(2, "0")}`),
    createElement("strong", "codex-sword-name", sword.name)
  );

  const imageArea = createElement("div", "codex-image-area");
  const image = createElement("img", "codex-sword-image");
  image.src = encodeURI(sword.image);
  image.alt = sword.name;
  image.loading = "lazy";
  image.draggable = false;
  image.addEventListener("error", () => imageArea.classList.add("image-missing"));
  imageArea.append(image);

  const priceGrid = createElement("div", "codex-price-grid");
  const priceItem = createElement("div", "codex-data-item");
  priceItem.append(createElement("span", "codex-data-label", "판매 가격"), createElement("strong", "", formatGold(sword.price)));
  const costItem = createElement("div", "codex-data-item");
  const canEnhance = Boolean(sword.nextSwordId || sword.transcendSwordId);
  costItem.append(
    createElement("span", "codex-data-label", "강화 비용"),
    createElement("strong", "", canEnhance ? formatGold(sword.enhanceCost) : "MAX")
  );
  priceGrid.append(priceItem, costItem);

  const chanceRow = createElement("div", "codex-chance-row");
  if (canEnhance) {
    const chances = [
      ["성공", sword.successRate, "success"],
      ["초월", sword.transcendRate, "transcend"],
      ["실패", sword.failRate, "fail"]
    ];
    for (const [label, value, type] of chances) {
      const chance = createElement("div", `codex-chance codex-chance-${type}`);
      chance.append(createElement("span", "", label), createElement("strong", "", formatRate(value)));
      chanceRow.append(chance);
    }
  } else {
    chanceRow.append(createElement("span", "codex-max-label", "최고 단계 · 강화 불가"));
  }

  const description = createElement("p", "codex-description", sword.description);
  card.append(cardHeading, imageArea, priceGrid, chanceRow, description);
  return card;
}

function buildUnknownCard() {
  const card = createElement("article", "codex-card codex-card-unknown");
  card.setAttribute("aria-label", "아직 발견하지 못한 검");
  card.append(createElement("span", "codex-question", "?"));
  return card;
}

export function createCodex({ swords, getDiscoveredSwordIds }) {
  const modal = $("#codexModal");
  const leftGrid = $("#codexLeftPage");
  const rightGrid = $("#codexRightPage");
  const progress = $("#codexProgress");
  const buttonCount = $("#codexCount");
  const openButton = $("#openCodexButton");
  const closeButton = $("#closeCodexButton");

  if (!modal || !leftGrid || !rightGrid || !openButton || !closeButton) {
    console.warn("Codex elements are missing from index.html.");
    return { open() {}, close() {}, refresh() {} };
  }

  const knownSwords = [...swords].sort((a, b) => a.tier - b.tier);
  const splitAt = Math.ceil(knownSwords.length / 2);

  function renderPage(container, pageSwords, discovered) {
    container.replaceChildren();
    for (const sword of pageSwords) {
      container.append(discovered.has(sword.id) ? buildKnownCard(sword) : buildUnknownCard());
    }
  }

  function refresh() {
    const discovered = new Set(getDiscoveredSwordIds());
    const count = knownSwords.filter((sword) => discovered.has(sword.id)).length;
    if (progress) progress.textContent = `${count} / ${knownSwords.length} 발견`;
    if (buttonCount) buttonCount.textContent = `${count}/${knownSwords.length}`;

    renderPage(leftGrid, knownSwords.slice(0, splitAt), discovered);
    renderPage(rightGrid, knownSwords.slice(splitAt), discovered);
  }

  function open() {
    refresh();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    closeButton.focus();
  }

  function close() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    openButton.focus();
  }

  openButton.addEventListener("click", open);
  closeButton.addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("open")) close();
  });

  refresh();
  return { open, close, refresh };
}
