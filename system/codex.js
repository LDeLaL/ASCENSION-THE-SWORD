/**
 * ASCENSION THE SWORD - Sword Codex
 * Full-screen, non-scrolling collection view with a separate sword detail view.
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

function createImage(imagePath, name, className) {
  const image = createElement("img", className);
  image.src = encodeURI(imagePath);
  image.alt = name;
  image.loading = "eager";
  image.draggable = false;
  image.addEventListener("error", () => image.classList.add("image-load-failed"));
  return image;
}

function buildKnownCard(sword, onSelect) {
  const card = createElement("button", "codex-card codex-card-known");
  card.type = "button";
  card.setAttribute("aria-label", `${sword.tier}단계 ${sword.name} 상세 정보 보기`);
  card.addEventListener("click", () => onSelect(sword));

  const topLine = createElement("div", "codex-card-topline");
  topLine.append(
    createElement("span", "codex-tier", `TIER ${String(sword.tier).padStart(2, "0")}`),
    createElement("span", "codex-card-view-hint", "기록 열기 ↗")
  );

  const imageArea = createElement("div", "codex-image-area");
  imageArea.append(createImage(sword.image, sword.name, "codex-sword-image"));

  const footer = createElement("div", "codex-card-footer");
  footer.append(
    createElement("strong", "codex-sword-name", sword.name),
    createElement("span", "codex-card-price", `판매 ${formatGold(sword.price)}`)
  );

  card.append(topLine, imageArea, footer);
  return card;
}

function buildUnknownCard(sword) {
  const card = createElement("div", "codex-card codex-card-unknown");
  card.setAttribute("aria-label", `${sword.tier}단계 미발견 검`);
  card.append(
    createElement("span", "codex-unknown-tier", `TIER ${String(sword.tier).padStart(2, "0")}`),
    createElement("span", "codex-question", "?"),
    createElement("span", "codex-unknown-caption", "미발견 기록")
  );
  return card;
}

function createStat(label, value, modifier = "") {
  const stat = createElement("div", `codex-detail-stat ${modifier}`.trim());
  stat.append(
    createElement("span", "codex-detail-stat-label", label),
    createElement("strong", "codex-detail-stat-value", value)
  );
  return stat;
}

function createChance(label, value, type) {
  const row = createElement("div", `codex-detail-chance codex-detail-chance-${type}`);
  const heading = createElement("div", "codex-detail-chance-heading");
  heading.append(
    createElement("span", "codex-detail-chance-label", label),
    createElement("strong", "codex-detail-chance-value", formatRate(value))
  );
  const track = createElement("div", "codex-detail-chance-track");
  const fill = createElement("span", "codex-detail-chance-fill");
  fill.style.width = `${Math.max(0, Math.min(100, Number(value) || 0))}%`;
  track.append(fill);
  row.append(heading, track);
  return row;
}

function createOutcome(label, value, modifier = "") {
  const outcome = createElement("div", `codex-outcome ${modifier}`.trim());
  outcome.append(
    createElement("span", "codex-outcome-label", label),
    createElement("strong", "codex-outcome-value", value)
  );
  return outcome;
}

export function createCodex({ swords, getDiscoveredSwordIds }) {
  const modal = $("#codexModal");
  const grid = $("#codexGrid");
  const listView = $("#codexListView");
  const detailView = $("#codexDetailView");
  const detailContent = $("#codexDetailContent");
  const progress = $("#codexProgress");
  const buttonCount = $("#codexCount");
  const openButton = $("#openCodexButton");
  const closeButton = $("#closeCodexButton");
  const backButton = $("#codexBackButton");

  if (!modal || !grid || !listView || !detailView || !detailContent || !openButton || !closeButton || !backButton) {
    console.warn("Codex elements are missing from index.html.");
    return { open() {}, close() {}, refresh() {} };
  }

  const knownSwords = [...swords].sort((a, b) => a.tier - b.tier);
  const swordById = new Map(knownSwords.map((sword) => [sword.id, sword]));
  let selectedSwordId = null;

  function showList() {
    selectedSwordId = null;
    detailView.hidden = true;
    listView.hidden = false;
    backButton.hidden = true;
    openButton.focus();
  }

  function showDetails(sword) {
    selectedSwordId = sword.id;
    renderDetails(sword);
    listView.hidden = true;
    detailView.hidden = false;
    backButton.hidden = false;
    backButton.focus();
  }

  function renderDetails(sword) {
    detailContent.replaceChildren();

    const artPanel = createElement("div", "codex-detail-art-panel");
    const artLabel = createElement("span", "codex-detail-art-label", `TIER ${String(sword.tier).padStart(2, "0")} · SWORD ARCHIVE`);
    const artFrame = createElement("div", "codex-detail-art-frame");
    artFrame.append(createImage(sword.image, sword.name, "codex-detail-image"));
    artPanel.append(artLabel, artFrame);

    const infoPanel = createElement("div", "codex-detail-info");
    infoPanel.append(
      createElement("p", "codex-detail-eyebrow", "DISCOVERED WEAPON RECORD"),
      createElement("h3", "codex-detail-name", sword.name),
      createElement("p", "codex-detail-description", sword.description)
    );

    const statGrid = createElement("div", "codex-detail-stat-grid");
    const canEnhance = Boolean(sword.nextSwordId || sword.transcendSwordId);
    statGrid.append(
      createStat("판매 가격", formatGold(sword.price), "codex-stat-price"),
      createStat("강화 비용", canEnhance ? formatGold(sword.enhanceCost) : "MAX", "codex-stat-cost")
    );
    infoPanel.append(statGrid);

    const chanceSection = createElement("section", "codex-detail-section");
    chanceSection.append(createElement("h4", "codex-detail-section-title", "강화 확률"));
    if (canEnhance) {
      const chanceGrid = createElement("div", "codex-detail-chance-grid");
      chanceGrid.append(
        createChance("성공", sword.successRate, "success"),
        createChance("초월", sword.transcendRate, "transcend"),
        createChance("실패", sword.failRate, "fail")
      );
      chanceSection.append(chanceGrid);
    } else {
      chanceSection.append(createElement("p", "codex-max-note", "최고 단계에 도달한 검입니다. 더 이상 강화할 수 없습니다."));
    }
    infoPanel.append(chanceSection);

    const outcomeSection = createElement("section", "codex-detail-section codex-outcome-section");
    outcomeSection.append(createElement("h4", "codex-detail-section-title", "강화 결과"));
    const nextSword = sword.nextSwordId ? swordById.get(sword.nextSwordId) : null;
    const transcendSword = sword.transcendSwordId ? swordById.get(sword.transcendSwordId) : null;
    const outcomeGrid = createElement("div", "codex-outcome-grid");
    outcomeGrid.append(
      createOutcome("성공", nextSword ? `${nextSword.name} (${nextSword.tier}단계)` : "해당 없음", "outcome-success"),
      createOutcome("초월", transcendSword ? `${transcendSword.name} (${transcendSword.tier}단계)` : "해당 없음", "outcome-transcend"),
      createOutcome("실패", canEnhance ? "1단계로 초기화 · 보상 없음" : "강화 불가", "outcome-fail")
    );
    outcomeSection.append(outcomeGrid);
    infoPanel.append(outcomeSection);

    detailContent.append(artPanel, infoPanel);
  }

  function refresh() {
    const discovered = new Set(getDiscoveredSwordIds());
    const count = knownSwords.filter((sword) => discovered.has(sword.id)).length;
    if (progress) progress.textContent = `${count} / ${knownSwords.length} 발견`;
    if (buttonCount) buttonCount.textContent = `${count}/${knownSwords.length}`;

    grid.replaceChildren();
    for (const sword of knownSwords) {
      grid.append(discovered.has(sword.id)
        ? buildKnownCard(sword, showDetails)
        : buildUnknownCard(sword));
    }

    if (selectedSwordId) {
      const selectedSword = swordById.get(selectedSwordId);
      if (selectedSword && discovered.has(selectedSwordId)) renderDetails(selectedSword);
      else showList();
    }
  }

  function open() {
    showList();
    refresh();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    closeButton.focus();
  }

  function close() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    showList();
    openButton.focus();
  }

  openButton.addEventListener("click", open);
  closeButton.addEventListener("click", close);
  backButton.addEventListener("click", showList);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("open")) {
      if (!detailView.hidden) showList();
      else close();
    }
  });

  refresh();
  return { open, close, refresh };
}
