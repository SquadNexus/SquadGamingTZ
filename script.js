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
          <a class="game-card" href="./game.html?id=${encodeURIComponent(game.id)}">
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

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    render();
  });

  syncActivePills();
  render();
}

/* ---------------- GAME DETAILS PAGE (game.html) ---------------- */
async function initGameDetailPage() {
  const container = document.getElementById("gameDetailContainer");
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const idParam = params.get("id");

  let games = [];
  try {
    games = await fetchGames();
  } catch (err) {
    container.innerHTML = `<p style="padding:30px 0;color:#fca5a5;">Error loading games.json: ${escapeHtml(err.message)}</p>`;
    return;
  }

  const game = games.find((g) => String(g.id) === String(idParam)) || games[0];
  if (!game) {
    container.innerHTML = `<p style="padding:30px 0;">Game not found.</p>`;
    return;
  }

  document.title = `${game.title} — SquadGames`;
  const poster = game.image && game.image.trim() ? game.image.trim() : FALLBACK_IMG;
  const shots = Array.isArray(game.screenshots) ? game.screenshots.filter(Boolean).slice(0, 3) : [];
  const req = game.requirements || {};
  const direct = Array.isArray(game.downloads?.direct) ? game.downloads.direct[0] : null;
  const torrent = game.downloads?.torrent || {};
  const parts = Array.isArray(game.downloads?.parts) ? game.downloads.parts : [];
  const notes = Array.isArray(game.installNotes) ? game.installNotes : [];

  container.innerHTML = `
    <section class="detail-hero">
      <img class="detail-poster" src="${escapeHtml(poster)}" alt="${escapeHtml(game.title)}" onerror="this.src='${FALLBACK_IMG}'" />
      <div>
        <div class="tag-list" style="margin-top:0;">
          ${game.badge ? `<span class="pill-tag cyan">${escapeHtml(game.badge)}</span>` : ""}
          <span class="pill-tag">${escapeHtml(game.platform || "PC")}</span>
          <span class="pill-tag">${escapeHtml(game.price || "Free")}</span>
          ${game.size ? `<span class="pill-tag">${escapeHtml(game.size)}</span>` : ""}
        </div>
        <h1 style="font-size:1.85rem; margin-bottom:6px;">${escapeHtml(game.title)}</h1>
        <p style="color:var(--muted); font-size:0.86rem; margin-bottom:12px;">
          ${escapeHtml(game.version || "")} • Developer: <strong>${escapeHtml(game.developer || "Unknown")}</strong> • Released: ${escapeHtml(game.releaseDate || "N/A")}
        </p>
        <div class="tag-list">
          ${String(game.category || "")
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
            .map((c) => `<a class="pill-tag" href="./index.html?genre=${encodeURIComponent(c)}">${escapeHtml(c)}</a>`)
            .join("")}
        </div>
        <p style="color:var(--text); font-size:0.94rem; margin-top:12px;">${escapeHtml(game.description || "")}</p>
      </div>
    </section>

    ${
      shots.length
        ? `<section class="detail-section">
            <h2>Screenshots</h2>
            <div class="screenshots-grid">
              ${shots
                .map(
                  (src, idx) =>
                    `<img src="${escapeHtml(src)}" alt="Screenshot ${idx + 1}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />`
                )
                .join("")}
            </div>
          </section>`
        : ""
    }

    <section class="detail-section">
      <h2>System Specifications</h2>
      <div class="specs-table">
        <div class="spec-item"><span>OS</span>${escapeHtml(req.os || "Not specified")}</div>
        <div class="spec-item"><span>Processor (CPU)</span>${escapeHtml(req.cpu || "Not specified")}</div>
        <div class="spec-item"><span>Memory (RAM)</span>${escapeHtml(req.ram || "Not specified")}</div>
        <div class="spec-item"><span>Graphics (GPU)</span>${escapeHtml(req.gpu || "Not specified")}</div>
        <div class="spec-item"><span>Storage</span>${escapeHtml(req.storage || game.size || "Not specified")}</div>
      </div>
    </section>

    <section class="detail-section">
      <h2>Download Links</h2>
      <div class="download-actions">
        ${
          direct && direct.url
            ? `<a class="dl-btn direct" href="${escapeHtml(direct.url)}" target="_blank" rel="noopener noreferrer">
                ⚡ ${escapeHtml(direct.host || "Direct Download")} ${direct.size ? `(${escapeHtml(direct.size)})` : ""}
              </a>`
            : ""
        }
        ${
          torrent.magnet
            ? `<a class="dl-btn torrent" href="${escapeHtml(torrent.magnet)}">
                🧲 Torrent Magnet ${torrent.seeders ? `(${escapeHtml(torrent.seeders)})` : ""}
              </a>`
            : ""
        }
        ${
          torrent.torrentFile
            ? `<a class="dl-btn mirror" href="${escapeHtml(torrent.torrentFile)}" target="_blank" rel="noopener noreferrer">
                ⬇ .Torrent File
              </a>`
            : ""
        }
        ${parts
          .filter((p) => p.url)
          .map(
            (p) =>
              `<a class="dl-btn mirror" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                p.label || "Mirror Link"
              )}</a>`
          )
          .join("")}
      </div>
    </section>

    ${
      notes.length
        ? `<section class="detail-section">
            <h2>Installation Notes</h2>
            <ol class="notes-list">
              ${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
            </ol>
          </section>`
        : ""
    }
  `;
}

initCatalogPage();
initGameDetailPage();
