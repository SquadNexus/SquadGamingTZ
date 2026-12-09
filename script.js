const FALLBACK_IMG = "./assets/placeholder.jpg";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getReleaseYear(releaseDate = "") {
  const match = String(releaseDate).match(/\d{4}/);
  return match ? match[0] : "";
}

async function fetchGames() {
  const res = await fetch("./games.json");
  if (!res.ok) throw new Error("Could not load games.json");
  const data = await res.json();
  return Array.isArray(data) ? data : [data];
}

/* ---------------- CATALOG PAGE (index.html) ---------------- */
async function initCatalogPage() {
  const gridEl = document.getElementById("gamesGrid");
  if (!gridEl) return;

  const searchInput = document.getElementById("searchInput");
  const countEl = document.getElementById("gamesCount");
  const headingEl = document.getElementById("catalogHeading");
  const genreButtons = Array.from(document.querySelectorAll(".genre-pill"));

  const params = new URLSearchParams(window.location.search);
  let activeGenre = params.get("genre") || "All";
  let activePlatform = params.get("platform") || "All";
  let searchQuery = "";

  let allGames = [];
  try {
    allGames = await fetchGames();
  } catch (err) {
    gridEl.innerHTML = `<p style="color:#fca5a5;">Failed to load games.json: ${escapeHtml(err.message)}</p>`;
    return;
  }

  function syncActivePills() {
    genreButtons.forEach((btn) => {
      const g = btn.dataset.genre;
      btn.classList.toggle("active", g.toLowerCase() === activeGenre.toLowerCase());
    });
  }

  function render() {
    const filtered = allGames.filter((game) => {
      const catText = String(game.category || "").toLowerCase();
      const platText = String(game.platform || "").toLowerCase();
      const titleText = String(game.title || "").toLowerCase();
      const verText = String(game.version || "").toLowerCase();

      const matchesGenre =
        activeGenre.toLowerCase() === "all" || catText.includes(activeGenre.toLowerCase());

      const matchesPlatform =
        activePlatform.toLowerCase() === "all" || platText.includes(activePlatform.toLowerCase());

      const matchesSearch =
        !searchQuery ||
        titleText.includes(searchQuery) ||
        catText.includes(searchQuery) ||
        verText.includes(searchQuery);

      return matchesGenre && matchesPlatform && matchesSearch;
    });

    const label =
      activeGenre !== "All"
        ? `${activeGenre} Games`
        : activePlatform !== "All"
        ? `${activePlatform} Games`
        : "All Games";

    headingEl.innerHTML = `Browse <span>${escapeHtml(label)}</span>`;
    countEl.textContent = `${filtered.length} Game${filtered.length === 1 ? "" : "s"}`;

    if (!filtered.length) {
      gridEl.innerHTML = `<p style="color:var(--muted); grid-column:1/-1;">No games matched your filter.</p>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((game) => {
        const poster = game.image && game.image.trim() ? game.image.trim() : FALLBACK_IMG;
        const year = getReleaseYear(game.releaseDate);
        const primaryGenre = String(game.category || "Game").split(",")[0].trim();

        return `
          <a class="game-card" href="./details.html?id=${encodeURIComponent(game.id)}">
            <div class="poster-wrap">
              <img src="${escapeHtml(poster)}" alt="${escapeHtml(game.title)}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
              <span class="badge-top-left">${escapeHtml(game.version || game.platform || "PC")}</span>
              ${game.badge ? `<span class="badge-top-right">${escapeHtml(game.badge)}</span>` : ""}
              ${year ? `<span class="badge-bottom-left">${escapeHtml(year)}</span>` : ""}
              ${game.size ? `<span class="badge-bottom-right">${escapeHtml(game.size)}</span>` : ""}
            </div>
            <div class="card-body">
              <div class="card-title" title="${escapeHtml(game.title)}">${escapeHtml(game.title)}</div>
              <div class="card-meta">
                <span>${escapeHtml(primaryGenre)}</span>
                <span>${escapeHtml(game.price || "Free")}</span>
              </div>
            </div>
          </a>
        `;
      })
      .join("");
  }

  genreButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeGenre = btn.dataset.genre;
      activePlatform = "All";
      syncActivePills();
      render();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      render();
    });
  }

  syncActivePills();
  render();
}

/* ---------------- GAME DETAILS PAGE (details.html) ---------------- */
async function initGameDetailPage() {
  const root = document.getElementById("detailsRoot") || document.getElementById("gameDetailContainer");
  if (!root) return;

  const bgBlur = document.getElementById("pageBgBlur") || document.getElementById("gamePageBg");
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get("id");

  let games = [];
  try {
    games = await fetchGames();
  } catch (err) {
    root.innerHTML = `<p style="padding:36px 0;color:#fca5a5;">Error loading games.json: ${escapeHtml(err.message)}</p>`;
    return;
  }

  const game = games.find((g) => String(g.id) === String(idParam)) || games[0];
  if (!game) {
    root.innerHTML = `<p style="padding:36px 0;">Game not found.</p>`;
    return;
  }

  document.title = `${game.title || "Game"} — SquadGames`;

  const poster = game.image && game.image.trim() ? game.image.trim() : FALLBACK_IMG;
  const bgUrl = (game.backgroundImage && game.backgroundImage.trim()) || poster;
  if (bgBlur) {
    bgBlur.style.backgroundImage = `url("${bgUrl.replace(/"/g, "%22")}")`;
  }

  const shots = Array.isArray(game.screenshots)
    ? game.screenshots.map((s) => (s || "").trim()).filter(Boolean).slice(0, 3)
    : [];

  const genres = String(game.category || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const req = game.requirements || {};
  const direct = Array.isArray(game.downloads?.direct) ? game.downloads.direct[0] : null;
  const torrent = game.downloads?.torrent || {};
  const parts = Array.isArray(game.downloads?.parts) ? game.downloads.parts : [];
  const notes = Array.isArray(game.installNotes) ? game.installNotes : [];

  const torrentHref = torrent.fileDataUrl || torrent.filePath || torrent.torrentFile || torrent.magnet || "";
  const torrentText = torrent.fileName || (torrent.magnet ? "Torrent Magnet" : "Download .Torrent");

  const related = games
    .filter((g) => String(g.id) !== String(game.id))
    .slice(0, 6);

  root.innerHTML = `
    <section class="hero-panel">
      <div class="hero-banner-bg" style="background-image:url('${escapeHtml(bgUrl)}')"></div>
      <div class="hero-content">
        <div class="poster-col">
          <img class="hero-poster" src="${escapeHtml(poster)}" alt="${escapeHtml(game.title)}" onerror="this.src='${FALLBACK_IMG}'" />
          <div class="side-meta-box">
            <div class="side-meta-row"><span>Platform</span><strong>${escapeHtml(game.platform || "PC")}</strong></div>
            <div class="side-meta-row"><span>Size</span><strong>${escapeHtml(game.size || "N/A")}</strong></div>
            <div class="side-meta-row"><span>Price</span><strong>${escapeHtml(game.price || "Free")}</strong></div>
          </div>
        </div>

        <div>
          <div class="game-title-row">
            <h1>${escapeHtml(game.title)}</h1>
            ${game.badge ? `<span class="status-chip">${escapeHtml(game.badge)}</span>` : ""}
          </div>

          <div class="info-strip">
            ${game.version ? `<span>Version: <strong>${escapeHtml(game.version)}</strong></span>` : ""}
            ${game.developer ? `<span>Developer: <strong>${escapeHtml(game.developer)}</strong></span>` : ""}
            ${game.releaseDate ? `<span>Release: <strong>${escapeHtml(game.releaseDate)}</strong></span>` : ""}
            ${game.updatedAt ? `<span>Updated: <strong>${escapeHtml(game.updatedAt)}</strong></span>` : ""}
          </div>

          <div class="genre-chips">
            ${genres
              .map(
                (g) =>
                  `<a class="genre-chip" href="./index.html?genre=${encodeURIComponent(g)}">${escapeHtml(g)}</a>`
              )
              .join("")}
          </div>

          <p class="about-text" style="margin-bottom:14px;">${escapeHtml(game.description || "")}</p>

          <div class="dl-bar">
            ${
              direct && direct.url
                ? `<a class="btn-direct" href="${escapeHtml(direct.url)}" target="_blank" rel="noopener noreferrer">
                    ⚡ ${escapeHtml(direct.host || "Direct Download")} ${direct.size ? `(${escapeHtml(direct.size)})` : ""}
                  </a>`
                : ""
            }
            ${
              torrentHref
                ? `<a class="btn-torrent" href="${escapeHtml(torrentHref)}" ${
                    torrent.fileName ? `download="${escapeHtml(torrent.fileName)}"` : ""
                  }>
                    🧲 ${escapeHtml(torrentText)} ${torrent.seeders ? `• ${escapeHtml(torrent.seeders)}` : ""}
                  </a>`
                : ""
            }
            ${parts
              .filter((p) => p.url)
              .map(
                (p) =>
                  `<a class="btn-mirror" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                    p.label || "Mirror"
                  )}</a>`
              )
              .join("")}
          </div>
        </div>
      </div>
    </section>

    <section class="section-card">
      <div class="section-heading"><span>About This Game</span></div>
      <p class="about-text">${escapeHtml(game.description || "No description provided.")}</p>
    </section>

    ${
      shots.length
        ? `<section class="section-card">
            <div class="section-heading"><span>Screenshots</span></div>
            <div class="shots-row">
              ${shots
                .map(
                  (src, idx) =>
                    `<img class="shot-thumb" src="${escapeHtml(src)}" alt="Screenshot ${idx + 1}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" onclick="openLightbox('${escapeHtml(src)}')" />`
                )
                .join("")}
            </div>
          </section>`
        : ""
    }

    <div class="two-col-panels">
      <section class="section-card" style="margin-top:0;">
        <div class="section-heading"><span>Installation Notes</span></div>
        ${
          notes.length
            ? `<ol class="install-steps">${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ol>`
            : `<p class="about-text">Extract files and run the installer or game executable.</p>`
        }
      </section>

      <section class="section-card" style="margin-top:0;">
        <div class="section-heading"><span>Game Information</span></div>
        <div class="game-info-table">
          <div class="game-info-line"><span>Title</span><strong>${escapeHtml(game.title || "—")}</strong></div>
          <div class="game-info-line"><span>Version</span><strong>${escapeHtml(game.version || "—")}</strong></div>
          <div class="game-info-line"><span>Developer</span><strong>${escapeHtml(game.developer || "—")}</strong></div>
          <div class="game-info-line"><span>Platform</span><strong>${escapeHtml(game.platform || "—")}</strong></div>
          <div class="game-info-line"><span>Release Date</span><strong>${escapeHtml(game.releaseDate || "—")}</strong></div>
          <div class="game-info-line"><span>Size</span><strong>${escapeHtml(game.size || "—")}</strong></div>
        </div>
      </section>
    </div>

    <section class="section-card">
      <div class="section-heading"><span>System Specifications</span></div>
      <div class="specs-grid">
        <div class="spec-box"><small>Operating System</small>${escapeHtml(req.os || "Not specified")}</div>
        <div class="spec-box"><small>Processor (CPU)</small>${escapeHtml(req.cpu || "Not specified")}</div>
        <div class="spec-box"><small>Memory (RAM)</small>${escapeHtml(req.ram || "Not specified")}</div>
        <div class="spec-box"><small>Graphics (GPU)</small>${escapeHtml(req.gpu || "Not specified")}</div>
        <div class="spec-box" style="grid-column: 1 / -1;"><small>Storage Required</small>${escapeHtml(req.storage || game.size || "Not specified")}</div>
      </div>
    </section>

    ${
      related.length
        ? `<section class="section-card">
            <div class="section-heading"><span>More Games</span></div>
            <div class="similar-grid">
              ${related
                .map((item) => {
                  const relPoster = item.image && item.image.trim() ? item.image.trim() : FALLBACK_IMG;
                  return `
                    <a class="similar-card" href="./details.html?id=${encodeURIComponent(item.id)}">
                      <img src="${escapeHtml(relPoster)}" alt="${escapeHtml(item.title)}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
                      <div class="similar-card-title">${escapeHtml(item.title)}</div>
                    </a>
                  `;
                })
                .join("")}
            </div>
          </section>`
        : ""
    }
  `;
}

initCatalogPage();
initGameDetailPage();
