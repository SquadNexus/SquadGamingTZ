/**
 * SquadGamingTZ — Core Application Script
 * PungaGames / AnkerGames Layout: Hero Carousel, Popular Sidebar, Category Filters,
 * Favorites, Sign In / Sign Up Modal, and Download Center Routing.
 */

let loadedGamesData = [];
let currentSearchQuery = "";
let currentFeaturedIndex = 0;
let featuredSliderList = [];
let autoSlideTimer = null;
const featuredSlideInterval = 6000;
let catalogVisibleLimit = 18;

// --- Shared Account, Favorites & Toast Helpers ---
(function initSharedHelpers() {
    const USERS_KEY = "sg_users";
    const SESSION_KEY = "sg_current_user";
    let pendingCallback = null;

    function getLocal(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function setLocal(key, val) {
        try {
            localStorage.setItem(key, JSON.stringify(val));
        } catch (_) {}
    }

    function showToast(msg) {
        let el = document.getElementById("sgToast");
        if (!el) {
            el = document.createElement("div");
            el.id = "sgToast";
            el.className = "sg-toast";
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(window.__sgToastTimer);
        window.__sgToastTimer = setTimeout(() => el.classList.remove("show"), 2600);
    }

    function getCurrentUser() {
        return getLocal(SESSION_KEY, null);
    }

    function signOut() {
        localStorage.removeItem(SESSION_KEY);
        renderAuthSlot();
        showToast("Signed out");
        window.dispatchEvent(new CustomEvent("sg:authchange"));
    }

    function ensureAuthModal() {
        if (document.getElementById("sgAuthModal")) return;
        const modal = document.createElement("div");
        modal.id = "sgAuthModal";
        modal.className = "modal-overlay";
        modal.innerHTML = `
            <div class="modal-content" style="max-width:410px;">
                <button type="button" id="sgAuthClose" style="position:absolute; top:14px; right:14px; background:rgba(255,255,255,0.08); border:none; color:#fff; width:32px; height:32px; border-radius:50%; cursor:pointer;">&times;</button>
                <h3 id="sgAuthTitle" style="margin:0 0 8px; font-size:1.15rem;">Sign in to SquadGamingTZ</h3>
                <p id="sgAuthNotice" style="display:none; margin:0 0 12px; padding:9px 12px; border-radius:8px; background:rgba(14,165,233,0.14); border:1px solid rgba(56,189,248,0.35); color:#bae6fd; font-size:0.82rem;"></p>
                <div style="display:flex; gap:6px; margin-bottom:14px; background:#070d18; padding:4px; border-radius:8px;">
                    <button type="button" class="sg-auth-tab active" data-mode="signin" style="flex:1; padding:8px; border:none; border-radius:6px; background:#0ea5e9; color:#fff; font-weight:700; cursor:pointer;">Sign in</button>
                    <button type="button" class="sg-auth-tab" data-mode="signup" style="flex:1; padding:8px; border:none; border-radius:6px; background:transparent; color:#94a3b8; font-weight:700; cursor:pointer;">Sign up</button>
                </div>
                <form id="sgAuthForm" style="display:grid; gap:12px;">
                    <input type="text" id="sgAuthUser" placeholder="Username" minlength="2" required style="padding:11px 13px; border-radius:8px; border:1px solid rgba(148,163,184,0.22); background:#070d18; color:#fff;">
                    <input type="password" id="sgAuthPass" placeholder="Password (min 4 chars)" minlength="4" required style="padding:11px 13px; border-radius:8px; border:1px solid rgba(148,163,184,0.22); background:#070d18; color:#fff;">
                    <button type="submit" id="sgAuthSubmit" class="portal-btn" style="justify-content:center;">Sign in</button>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        let mode = "signin";
        const setMode = (next) => {
            mode = next;
            modal.querySelectorAll(".sg-auth-tab").forEach((btn) => {
                const active = btn.getAttribute("data-mode") === mode;
                btn.style.background = active ? "#0ea5e9" : "transparent";
                btn.style.color = active ? "#fff" : "#94a3b8";
            });
            document.getElementById("sgAuthTitle").textContent =
                mode === "signup" ? "Create SquadGamingTZ Account" : "Sign in to SquadGamingTZ";
            document.getElementById("sgAuthSubmit").textContent =
                mode === "signup" ? "Create Account" : "Sign in";
        };

        modal.querySelectorAll(".sg-auth-tab").forEach((b) =>
            b.addEventListener("click", () => setMode(b.getAttribute("data-mode")))
        );

        document.getElementById("sgAuthClose")?.addEventListener("click", () => {
            modal.classList.remove("active");
            pendingCallback = null;
        });

        modal.addEventListener("click", (e) => {
            if (e.target === modal) {
                modal.classList.remove("active");
                pendingCallback = null;
            }
        });

        document.getElementById("sgAuthForm")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const username = document.getElementById("sgAuthUser")?.value.trim();
            const password = document.getElementById("sgAuthPass")?.value || "";
            if (!username || password.length < 4) return;

            const users = getLocal(USERS_KEY, {});
            const key = username.toLowerCase();

            if (mode === "signup") {
                if (users[key]) {
                    showToast("Username already exists — try Sign in.");
                    return;
                }
                users[key] = { username, password };
                setLocal(USERS_KEY, users);
            } else {
                if (!users[key]) {
                    users[key] = { username, password };
                    setLocal(USERS_KEY, users);
                } else if (users[key].password !== password) {
                    showToast("Incorrect password.");
                    return;
                }
            }

            const session = { username: users[key].username };
            setLocal(SESSION_KEY, session);
            modal.classList.remove("active");
            renderAuthSlot();
            showToast(`Signed in as ${session.username}`);
            window.dispatchEvent(new CustomEvent("sg:authchange"));

            if (typeof pendingCallback === "function") {
                const cb = pendingCallback;
                pendingCallback = null;
                cb(session);
            }
        });

        modal._setMode = setMode;
    }

    function openAuthModal(notice = "", onSuccess = null, startMode = "signin") {
        ensureAuthModal();
        const modal = document.getElementById("sgAuthModal");
        const noticeEl = document.getElementById("sgAuthNotice");
        pendingCallback = onSuccess;
        if (modal._setMode) modal._setMode(startMode);
        if (noticeEl) {
            noticeEl.textContent = notice;
            noticeEl.style.display = notice ? "block" : "none";
        }
        modal.classList.add("active");
    }

    function renderAuthSlot() {
        const slot = document.getElementById("sgAuthSlot");
        if (!slot) return;
        const user = getCurrentUser();
        if (user) {
            slot.innerHTML = `
                <span style="display:inline-flex; align-items:center; gap:8px; padding:6px 12px; border-radius:999px; background:rgba(14,165,233,0.16); border:1px solid rgba(56,189,248,0.35); font-size:0.78rem; font-weight:700;">
                    <span style="color:#38bdf8;">● ${escapeHtml(user.username)}</span>
                    <button type="button" id="sgSignoutBtn" style="background:none; border:none; color:#94a3b8; cursor:pointer; font-size:0.75rem; padding:0;">Sign out</button>
                </span>
            `;
            document.getElementById("sgSignoutBtn")?.addEventListener("click", signOut);
        } else {
            slot.innerHTML = `
                <button type="button" id="sgSigninBtn" class="btn-details" style="padding:8px 13px; font-size:0.78rem;">Sign in</button>
                <button type="button" id="sgSignupBtn" class="btn-action" style="padding:8px 13px; font-size:0.78rem;">Sign up</button>
            `;
            document.getElementById("sgSigninBtn")?.addEventListener("click", () => openAuthModal("", null, "signin"));
            document.getElementById("sgSignupBtn")?.addEventListener("click", () => openAuthModal("", null, "signup"));
        }
    }

    function updateFavBadge() {
        const badge = document.getElementById("headerFavCount");
        if (!badge) return;
        const favs = getLocal("sg_favorites", []);
        badge.textContent = String(favs.length);
        badge.style.display = favs.length > 0 ? "flex" : "none";
    }

    window.SquadTZ = {
        getLocal,
        setLocal,
        showToast,
        getCurrentUser,
        openAuthModal,
        renderAuthSlot,
        updateFavBadge
    };
})();

document.addEventListener("DOMContentLoaded", () => {
    window.SquadTZ.renderAuthSlot();
    window.SquadTZ.updateFavBadge();

    const savedPosition = localStorage.getItem("scrollPosition");
    if (savedPosition !== null) {
        window.scrollTo({ top: parseInt(savedPosition, 10), behavior: "instant" });
        localStorage.removeItem("scrollPosition");
    }

    document.addEventListener("click", function (e) {
        if (e.target.closest(".btn-action") || e.target.closest(".btn-details")) {
            localStorage.setItem("scrollPosition", window.scrollY);
        }
    });

    loadGameCatalog();
});

function getGameSize(game) {
    if (game.size) return game.size;
    if (game.gameSize) return game.gameSize;
    if (game.fileSize) return game.fileSize;
    const textToSearch = (game.description || "") + " " + (game.requirements || "");
    const match = textToSearch.match(/(\d+(\.\d+)?\s*(GB|MB))/i);
    return match ? match[0] : "";
}
window.getGameSize = getGameSize;

async function loadGameCatalog() {
    const pathSegments = window.location.pathname.split("/").filter(Boolean);
    const repoPrefix =
        window.location.hostname.includes("github.io") && pathSegments.length > 0
            ? `/${pathSegments[0]}/`
            : "./";

    const possiblePaths = [repoPrefix + "games.json", "./games.json", "games.json"];
    let rawData = null;

    for (const path of possiblePaths) {
        try {
            const response = await fetch(path);
            if (response.ok) {
                rawData = await response.json();
                break;
            }
        } catch (_) {}
    }

    let gamesArray = [];
    if (Array.isArray(rawData)) {
        gamesArray = rawData;
    } else if (rawData && typeof rawData === "object") {
        gamesArray = rawData.games || rawData.data || rawData.list || Object.values(rawData).find(Array.isArray) || [];
    }

    initStore(gamesArray);
}

function initStore(games) {
    loadedGamesData = games;

    const loaderElements = document.querySelectorAll("#loader, #catalog-loader, .loading-state");
    loaderElements.forEach((el) => (el.style.display = "none"));

    const urlParams = new URLSearchParams(window.location.search);
    const urlCategory = urlParams.get("category");
    const urlFilter = urlParams.get("filter");

    if (urlFilter === "favorites") {
        document.getElementById("nav-all")?.classList.remove("active");
        document.getElementById("nav-favs")?.classList.add("active");
    }

    if (urlCategory || urlFilter) {
        const trendingSection = document.getElementById("trending-games");
        const hardwareBanner = document.querySelector(".hardware-showcase-banner");
        const trustBar = document.querySelector(".trust-bar");
        if (trendingSection) trendingSection.style.display = "none";
        if (hardwareBanner) hardwareBanner.style.display = "none";
        if (trustBar) trustBar.style.display = "none";
    } else {
        const featuredTargetIds = ["60", "59", "54", "8", "56", "12", "46", "26"];
        let featuredGames = [];
        featuredTargetIds.forEach((targetId) => {
            const found = games.find((g) => String(g.id) === String(targetId));
            if (found && !featuredGames.includes(found)) featuredGames.push(found);
        });
        featuredSliderList = featuredGames.length ? featuredGames : games.slice(0, 8);
        renderFeaturedDots();
        if (document.getElementById("heroSliderImg")) {
            updateHeroSlider(0);
            initAutoSlide();
        }
    }

    renderPopularPostsTextSidebar(games);
    applyFilters();

    const searchInput = document.getElementById("gameSearchInput");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            currentSearchQuery = e.target.value.toLowerCase().trim();
            applyFilters();
        });
    }
}

function renderFeaturedDots() {
    const dots = document.getElementById("heroSliderDots");
    if (!dots) return;
    dots.innerHTML = featuredSliderList
        .slice(0, 8)
        .map(
            (game, index) =>
                `<button type="button" class="featured-hero-dot ${index === currentFeaturedIndex ? "active" : ""}" aria-label="Show ${escapeHtml(game.title || "featured game")}" onclick="setFeaturedSlide(${index})"></button>`
        )
        .join("");
}

function setFeaturedSlide(index) {
    updateHeroSlider(index);
    resetAutoSlide();
}
window.setFeaturedSlide = setFeaturedSlide;

function updateHeroSlider(index) {
    if (!featuredSliderList.length) return;
    currentFeaturedIndex = (index + featuredSliderList.length) % featuredSliderList.length;
    const game = featuredSliderList[currentFeaturedIndex];

    const imgEl = document.getElementById("heroSliderImg");
    const titleEl = document.getElementById("heroSliderTitle");
    const descriptionEl = document.getElementById("heroSliderDescription");
    const platformEl = document.getElementById("heroSliderPlatform");
    const categoryEl = document.getElementById("heroSliderCategory");
    const priceEl = document.getElementById("heroSliderPrice");
    const positionEl = document.getElementById("heroSliderPosition");
    const ctaEl = document.getElementById("heroSliderCta");
    const dlEl = document.getElementById("heroSliderDownload");
    const progressEl = document.getElementById("heroSliderProgress");

    if (imgEl) {
        imgEl.onerror = () => {
            imgEl.onerror = null;
            imgEl.src = "images/hardware-banner.svg";
        };
        imgEl.src = String(game.id) === "60" ? "images/cover-60-grand-theft-auto-vi.png" : (game.heroImage || game.image || "images/hardware-banner.svg");
        imgEl.alt = `${game.title || "Featured game"} artwork`;
    }
    if (titleEl) titleEl.textContent = game.title || "Featured game";
    if (descriptionEl) descriptionEl.textContent = game.description || "Explore this featured game.";
    if (platformEl) platformEl.textContent = game.platform || "PC";
    if (categoryEl) categoryEl.textContent = game.category || "Featured";
    if (priceEl) priceEl.textContent = game.price || "FREE";
    if (positionEl) {
        positionEl.textContent = `${String(currentFeaturedIndex + 1).padStart(2, "0")} / ${String(featuredSliderList.length).padStart(2, "0")}`;
    }

    const gameId = encodeURIComponent(game.id || game.title);
    if (ctaEl) ctaEl.href = `details.html?id=${gameId}`;
    if (dlEl) {
        if (game.externalPurchase && game.downloadUrl) {
            dlEl.href = game.downloadUrl;
            dlEl.target = "_blank";
            dlEl.innerHTML = `<i class="fa-solid fa-arrow-up-right-from-square"></i> Official Store`;
        } else {
            dlEl.href = `download.html?id=${gameId}`;
            dlEl.target = "";
            dlEl.innerHTML = `<i class="fa-solid fa-download"></i> Download`;
        }
    }

    document.querySelectorAll(".featured-hero-dot").forEach((dot, dotIndex) => {
        dot.classList.toggle("active", dotIndex === currentFeaturedIndex);
    });
    if (progressEl) {
        progressEl.style.animation = "none";
        void progressEl.offsetWidth;
        progressEl.style.animation = `featuredProgress ${featuredSlideInterval}ms linear forwards`;
    }
}

function moveFeaturedSlide(direction) {
    updateHeroSlider(currentFeaturedIndex + direction);
    resetAutoSlide();
}
window.moveFeaturedSlide = moveFeaturedSlide;

function initAutoSlide() {
    if (autoSlideTimer) clearInterval(autoSlideTimer);
    autoSlideTimer = setInterval(() => updateHeroSlider(currentFeaturedIndex + 1), featuredSlideInterval);
}

function resetAutoSlide() {
    if (autoSlideTimer) clearInterval(autoSlideTimer);
    initAutoSlide();
}

function renderPopularPostsTextSidebar(games) {
    const container = document.getElementById("popularPostsTextList");
    if (!container) return;

    const popularCustomIds = ["59", "12", "2", "46", "8", "1", "27", "51", "19", "39"];
    let popularSubset = [];
    popularCustomIds.forEach((id) => {
        const found = games.find((g) => String(g.id) === String(id));
        if (found && !popularSubset.includes(found)) popularSubset.push(found);
    });
    if (popularSubset.length === 0) popularSubset = games.slice(0, 10);

    container.innerHTML = popularSubset
        .map((game, idx) => {
            const gameId = encodeURIComponent(game.id || game.title);
            const size = getGameSize(game);
            return `
                <a href="details.html?id=${gameId}" class="popular-text-item">
                    <span><span class="popular-rank">#${idx + 1}</span>${escapeHtml(game.title)}</span>
                    ${size ? `<span style="color:#38bdf8; font-size:0.72rem; flex-shrink:0;">${escapeHtml(size)}</span>` : ""}
                </a>
            `;
        })
        .join("");
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function returnToPreviousPage() {
    window.location.href = "index.html";
}
window.returnToPreviousPage = returnToPreviousPage;

function applyFilters() {
    const urlParams = new URLSearchParams(window.location.search);
    const urlCategory = urlParams.get("category");
    const urlFilter = urlParams.get("filter");
    const catalogTitleEl = document.getElementById("catalogSectionTitle");
    const categoryBackButton = document.getElementById("categoryBackButton");

    if (categoryBackButton) {
        categoryBackButton.style.display = urlCategory || urlFilter ? "inline-flex" : "none";
    }

    if (currentSearchQuery) {
        if (catalogTitleEl) catalogTitleEl.innerHTML = `<i class="fa-solid fa-magnifying-glass" style="color:#38bdf8;"></i> Search: "${escapeHtml(currentSearchQuery)}"`;
    } else if (urlFilter === "favorites") {
        if (catalogTitleEl) catalogTitleEl.innerHTML = `<i class="fa-solid fa-heart" style="color:#f43f5e;"></i> Your Favorite Games`;
    } else if (urlCategory) {
        if (catalogTitleEl) catalogTitleEl.innerHTML = `<i class="fa-solid fa-layer-group" style="color:#38bdf8;"></i> Category: ${escapeHtml(urlCategory)}`;
    } else {
        if (catalogTitleEl) catalogTitleEl.innerHTML = `<i class="fa-solid fa-gamepad" style="color:#38bdf8;"></i> All Games (${loadedGamesData.length})`;
    }

    const favorites = window.SquadTZ.getLocal("sg_favorites", []);

    const filteredGames = loadedGamesData.filter((game) => {
        const gameId = String(game.id || game.title);
        const title = (game.title || "").toLowerCase();
        const description = (game.description || "").toLowerCase();
        const category = (game.category || game.Category || "").toLowerCase();
        const platform = (game.platform || "").toLowerCase();

        if (urlFilter === "favorites" && !favorites.includes(gameId)) return false;

        const matchesSearch =
            !currentSearchQuery ||
            title.includes(currentSearchQuery) ||
            description.includes(currentSearchQuery) ||
            category.includes(currentSearchQuery);

        let matchesCategory = true;
        if (urlCategory && urlCategory !== "all_games") {
            const catLow = urlCategory.toLowerCase();
            if (catLow === "mobile") {
                matchesCategory = platform.includes("android") || category.includes("mobile");
            } else {
                matchesCategory = category.includes(catLow) || platform.includes(catLow);
            }
        }

        return matchesSearch && matchesCategory;
    });

    renderGameStore(filteredGames);
}

function renderGameStore(gameList) {
    const container = document.getElementById("games-grid");
    const wrapper = document.getElementById("catalogExpandWrapper");
    if (!container) return;

    container.innerHTML = "";

    if (gameList.length === 0) {
        container.innerHTML = `
            <div class="sidebar-card" style="grid-column: 1 / -1; text-align:center; padding:40px;">
                <p style="margin:0 0 12px; color:#94a3b8;">No games found matching your filter.</p>
                <a href="index.html" class="btn-action" style="padding:10px 18px;">Show All Games</a>
            </div>
        `;
        if (wrapper) wrapper.style.display = "none";
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const isFiltered = Boolean(currentSearchQuery || urlParams.get("category") || urlParams.get("filter"));
    const itemsToShow = isFiltered ? gameList : gameList.slice(0, catalogVisibleLimit);

    itemsToShow.forEach((game) => {
        const gameId = String(game.id || game.title);
        const encodedId = encodeURIComponent(gameId);
        const originalIndex = loadedGamesData.indexOf(game);
        const sizeLabel = getGameSize(game);
        const isPaid = game.price && game.price.toUpperCase() !== "FREE" && game.price.trim() !== "";

        let downloadActionHTML = "";
        if (game.externalPurchase && game.downloadUrl) {
            downloadActionHTML = `<a href="${escapeHtml(game.downloadUrl)}" target="_blank" rel="noopener" class="btn-action" onclick="event.stopPropagation();"><i class="fa-solid fa-arrow-up-right-from-square"></i> Store</a>`;
        } else if (isPaid) {
            downloadActionHTML = `<button type="button" class="btn-action" onclick="event.stopPropagation(); showPaymentOptionsModal(loadedGamesData[${originalIndex}]);"><i class="fa-solid fa-cart-shopping"></i> Get</button>`;
        } else {
            downloadActionHTML = `<a href="download.html?id=${encodedId}" class="btn-action" onclick="event.stopPropagation();"><i class="fa-solid fa-download"></i> Download</a>`;
        }

        const card = document.createElement("div");
        card.className = "game-card";
        card.onclick = () => (window.location.href = `details.html?id=${encodedId}`);

        card.innerHTML = `
            <div class="game-img-wrapper">
                <span class="card-badge">${escapeHtml(game.platform || "PC")}</span>
                ${sizeLabel ? `<span class="card-size-badge">${escapeHtml(sizeLabel)}</span>` : ""}
                <img src="${escapeHtml(game.image || "images/hardware-banner.svg")}" alt="${escapeHtml(game.title)}" class="game-img" loading="lazy" onerror="this.onerror=null; this.src='images/hardware-banner.svg';" />
            </div>
            <div class="game-details">
                <span class="category-tag">${escapeHtml(game.category || "PC Game")}</span>
                <h3>${escapeHtml(game.title)}</h3>
                <p>${escapeHtml(game.description || "")}</p>
                <div class="card-action">
                    <span class="price">${escapeHtml(game.price || "FREE")}</span>
                    <div class="action-group">
                        <a href="details.html?id=${encodedId}" class="btn-details" onclick="event.stopPropagation();">Details</a>
                        ${downloadActionHTML}
                    </div>
                </div>
            </div>
        `;

        container.appendChild(card);
    });

    if (wrapper) {
        if (!isFiltered && gameList.length > catalogVisibleLimit) {
            wrapper.style.display = "block";
            const btn = document.getElementById("toggleCatalogBtn");
            if (btn) btn.innerHTML = `<i class="fa-solid fa-angles-down"></i> Show More Games (${gameList.length - catalogVisibleLimit} left)`;
        } else {
            wrapper.style.display = "none";
        }
    }
}

function toggleGameCatalog() {
    catalogVisibleLimit += 18;
    applyFilters();
}
window.toggleGameCatalog = toggleGameCatalog;

function showPaymentOptionsModal(game) {
    let modal = document.getElementById("payment-options-modal");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "payment-options-modal";
        modal.className = "modal-overlay";
        modal.innerHTML = `
            <div class="modal-content">
                <button type="button" onclick="closePaymentOptionsModal()" style="position:absolute; top:14px; right:14px; background:rgba(255,255,255,0.08); border:none; color:#fff; width:32px; height:32px; border-radius:50%; cursor:pointer;">&times;</button>
                <h3 id="payment-modal-title" style="margin:0 0 8px;">Get Game</h3>
                <p id="payment-modal-subtitle" style="color:#94a3b8; font-size:0.85rem; margin:0 0 18px;"></p>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <a id="selar-pay-btn" href="#" target="_blank" rel="noopener" class="portal-btn" style="justify-content:space-between;">
                        <span><i class="fa-solid fa-credit-card"></i> Pay Online via Selar</span>
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                    <a id="vodacom-pay-btn" href="#" target="_blank" rel="noopener" class="portal-btn" style="background:linear-gradient(135deg,#10b981,#059669); justify-content:space-between;">
                        <span><i class="fa-brands fa-whatsapp"></i> Order via WhatsApp (M-Pesa / Tigo / Airtel)</span>
                        <i class="fa-solid fa-arrow-right"></i>
                    </a>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener("click", (e) => {
            if (e.target === modal) closePaymentOptionsModal();
        });
    }

    document.getElementById("payment-modal-title").textContent = game.title;
    document.getElementById("payment-modal-subtitle").innerHTML = `Choose a payment option for <strong>${escapeHtml(game.price || "Paid Pack")}</strong>:`;
    document.getElementById("selar-pay-btn").href =
        game.downloadUrl && game.downloadUrl.includes("selar") ? game.downloadUrl : "https://selar.co/m/SquadGamesTZ";
    document.getElementById("vodacom-pay-btn").href =
        `https://wa.me/255692752060?text=${encodeURIComponent(`Hello SquadGamingTZ, I want to buy ${game.title} (${game.platform}).`)}`;
    modal.classList.add("active");
}
window.showPaymentOptionsModal = showPaymentOptionsModal;

function closePaymentOptionsModal() {
    document.getElementById("payment-options-modal")?.classList.remove("active");
}
window.closePaymentOptionsModal = closePaymentOptionsModal;

function openFullScreen(imgSrc) {
    const fullModal = document.getElementById("fullscreen-overlay");
    const fullImg = document.getElementById("fullscreen-img");
    if (fullImg) fullImg.src = imgSrc;
    if (fullModal) fullModal.classList.add("active");
}
window.openFullScreen = openFullScreen;

function closeFullScreen() {
    document.getElementById("fullscreen-overlay")?.classList.remove("active");
}
window.closeFullScreen = closeFullScreen;
