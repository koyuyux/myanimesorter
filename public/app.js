const COOKIE_USER = 'mal_ptw_user';
const COOKIE_LIST_PREFIX = 'mal_ptw_list_';
const COOKIE_LIST_CHUNKS = 'mal_ptw_chunks';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 dias
const CHUNK_SIZE = 3200;

const searchForm = document.getElementById('search-form');
const usernameInput = document.getElementById('username-input');
const fetchBtn = document.getElementById('fetch-btn');
const statusMessage = document.getElementById('status-message');
const emptyState = document.getElementById('empty-state');

const pageHeading = document.getElementById('page-heading');
const headerMeta = document.getElementById('header-meta');

const workspace = document.getElementById('workspace');
const avatarInitial = document.getElementById('avatar-initial');
const sidebarCoverLink = document.getElementById('sidebar-cover-link');
const sidebarCoverImg = document.getElementById('sidebar-cover-img');
const sidebarCoverCaption = document.getElementById('sidebar-cover-caption');
const displayUsername = document.getElementById('display-username');
const animeCount = document.getElementById('anime-count');
const avgScoreEl = document.getElementById('avg-score');
const visibleCountEl = document.getElementById('visible-count');
const malListLink = document.getElementById('mal-list-link');

const randomBtn = document.getElementById('random-btn');
const topScoreBtn = document.getElementById('top-score-btn');

const filterInput = document.getElementById('filter-input');
const genreSelect = document.getElementById('genre-select');
const sortSelect = document.getElementById('sort-select');

const spotlightCard = document.getElementById('spotlight-card');
const spotlightTag = document.getElementById('spotlight-tag');
const spotlightImg = document.getElementById('spotlight-img');
const spotlightTitleLink = document.getElementById('spotlight-title-link');
const spotlightScore = document.getElementById('spotlight-score');
const spotlightEpisodes = document.getElementById('spotlight-episodes');
const spotlightLink = document.getElementById('spotlight-link');
const animeGrid = document.getElementById('anime-grid');

let currentAnimes = [];
let selectedAnimeId = null;

// --- Cookie Helpers ---
function setCookie(name, value, maxAge = COOKIE_MAX_AGE) {
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax${secureFlag}`;
}

function getCookie(name) {
  const prefix = `${name}=`;
  const parts = document.cookie.split('; ');
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
}

function deleteCookie(name) {
  document.cookie = `${name}=; max-age=0; path=/; SameSite=Lax`;
}

function saveListToCookies(username, animes) {
  clearListCookies();
  setCookie(COOKIE_USER, username);

  const compact = animes.map((a) => ({
    id: a.id,
    t: a.title,
    m: a.mean,
    e: a.episodes,
    i: a.image,
    g: a.genres || [],
  }));

  const serialized = JSON.stringify(compact);
  const totalChunks = Math.ceil(serialized.length / CHUNK_SIZE);
  setCookie(COOKIE_LIST_CHUNKS, String(totalChunks));

  for (let i = 0; i < totalChunks; i += 1) {
    const chunk = serialized.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    setCookie(`${COOKIE_LIST_PREFIX}${i}`, chunk);
  }
}

function loadListFromCookies() {
  const username = getCookie(COOKIE_USER);
  const chunksCount = Number(getCookie(COOKIE_LIST_CHUNKS) || 0);
  if (!username || !chunksCount) return null;

  let combined = '';
  for (let i = 0; i < chunksCount; i += 1) {
    const chunk = getCookie(`${COOKIE_LIST_PREFIX}${i}`);
    if (chunk === null) return null;
    combined += chunk;
  }

  try {
    const parsed = JSON.parse(combined);
    const animes = parsed
      .filter((a) => Number.isInteger(Number(a.id)) && Number(a.id) > 0)
      .map((a) => ({
        id: Number(a.id),
        title: String(a.t || ''),
        mean: typeof a.m === 'number' ? a.m : null,
        episodes: typeof a.e === 'number' ? a.e : 0,
        image: typeof a.i === 'string' && a.i.startsWith('https://') ? a.i : '',
        genres: Array.isArray(a.g) ? a.g.map(String) : [],
      }));
    return { username, animes };
  } catch {
    return null;
  }
}

function clearListCookies() {
  const oldChunks = Number(getCookie(COOKIE_LIST_CHUNKS) || 0);
  for (let i = 0; i < oldChunks; i += 1) {
    deleteCookie(`${COOKIE_LIST_PREFIX}${i}`);
  }
  deleteCookie(COOKIE_LIST_CHUNKS);
  deleteCookie(COOKIE_USER);
}

// --- UI Helpers ---
function showStatus(text, type = 'info') {
  statusMessage.textContent = text;
  statusMessage.className = `mal-status ${type}`;
}

function populateGenres(animes) {
  const counts = new Map();
  for (const anime of animes) {
    for (const genre of anime.genres || []) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  const sortedGenres = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  genreSelect.innerHTML = '<option value="">Todos os gêneros</option>';
  for (const [genre, count] of sortedGenres) {
    const opt = document.createElement('option');
    opt.value = genre;
    opt.textContent = `${genre} (${count})`;
    genreSelect.append(opt);
  }
}

function getVisibleAnimes() {
  const query = filterInput.value.trim().toLowerCase();
  const genre = genreSelect.value;
  const sortBy = sortSelect.value;

  let list = currentAnimes.filter((a) => {
    const matchesTitle = !query || a.title.toLowerCase().includes(query);
    const matchesGenre = !genre || (a.genres || []).includes(genre);
    return matchesTitle && matchesGenre;
  });

  if (sortBy === 'score-desc') {
    list.sort((a, b) => (b.mean ?? -1) - (a.mean ?? -1));
  } else if (sortBy === 'score-asc') {
    list.sort((a, b) => (a.mean ?? 99) - (b.mean ?? 99));
  } else if (sortBy === 'episodes-asc') {
    list.sort((a, b) => (a.episodes || 9999) - (b.episodes || 9999));
  }

  return list;
}

function renderEmptyMessage(text) {
  const p = document.createElement('p');
  p.className = 'mal-muted';
  p.textContent = text;
  animeGrid.replaceChildren(p);
}

function renderGrid() {
  const visible = getVisibleAnimes();
  visibleCountEl.textContent = String(visible.length);
  animeGrid.replaceChildren();

  if (currentAnimes.length === 0) {
    renderEmptyMessage('Nenhum anime encontrado no Plan to Watch deste usuário.');
    return;
  }

  if (visible.length === 0) {
    renderEmptyMessage('Nenhum anime corresponde ao filtro atual.');
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const anime of visible) {
    const card = document.createElement('article');
    card.className = 'anime-card';
    if (anime.id === selectedAnimeId) {
      card.classList.add('highlighted');
    }
    card.dataset.id = String(anime.id);

    const img = document.createElement('img');
    img.src = anime.image || '';
    img.alt = anime.title;
    img.loading = 'lazy';

    const heading = document.createElement('h3');
    const titleLink = document.createElement('a');
    titleLink.className = 'card-link';
    titleLink.href = `https://myanimelist.net/anime/${anime.id}`;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    titleLink.textContent = anime.title;
    heading.append(titleLink);

    const meta = document.createElement('div');
    meta.className = 'anime-meta';

    const scoreSpan = document.createElement('span');
    scoreSpan.className = 'score-badge';
    scoreSpan.textContent = anime.mean !== null ? `★ ${anime.mean.toFixed(2)}` : 'N/A';

    const epSpan = document.createElement('span');
    epSpan.textContent = anime.episodes ? `${anime.episodes} ep` : '? ep';

    meta.append(scoreSpan, epSpan);
    card.append(img, heading, meta);
    fragment.append(card);
  }

  animeGrid.append(fragment);
}

function setWorkspaceData(username, animes) {
  currentAnimes = animes;
  selectedAnimeId = null;
  filterInput.value = '';
  populateGenres(animes);
  genreSelect.value = '';
  sortSelect.value = 'default';
  spotlightCard.classList.add('hidden');
  emptyState.classList.add('hidden');
  workspace.classList.remove('hidden');

  pageHeading.textContent = `${username}'s Plan to Watch`;
  headerMeta.textContent = `${animes.length} animes em Plan to Watch`;

  avatarInitial.textContent = username.slice(0, 2).toUpperCase();
  avatarInitial.classList.remove('hidden');
  sidebarCoverLink.classList.add('hidden');
  displayUsername.textContent = username;
  animeCount.textContent = String(animes.length);
  malListLink.href = `https://myanimelist.net/animelist/${encodeURIComponent(username)}?status=6`;

  const scored = animes.filter((a) => typeof a.mean === 'number');
  if (scored.length > 0) {
    const avg = scored.reduce((sum, a) => sum + a.mean, 0) / scored.length;
    avgScoreEl.textContent = avg.toFixed(2);
  } else {
    avgScoreEl.textContent = '-';
  }

  const hasItems = animes.length > 0;
  randomBtn.disabled = !hasItems;
  topScoreBtn.disabled = !hasItems;

  renderGrid();
}

function showSpotlight(anime, label) {
  selectedAnimeId = anime.id;

  const url = `https://myanimelist.net/anime/${anime.id}`;
  spotlightTag.textContent = label;
  spotlightImg.src = anime.image || '';
  spotlightImg.alt = anime.title;
  spotlightTitleLink.textContent = anime.title;
  spotlightTitleLink.href = url;
  spotlightLink.href = url;
  spotlightScore.textContent = anime.mean !== null ? `Score: ★ ${anime.mean.toFixed(2)}` : 'Score: N/A';
  spotlightEpisodes.textContent = anime.episodes ? `Episodes: ${anime.episodes}` : 'Episodes: ?';

  avatarInitial.classList.add('hidden');
  sidebarCoverImg.src = anime.image || '';
  sidebarCoverImg.alt = anime.title;
  sidebarCoverCaption.textContent = anime.title;
  sidebarCoverLink.href = url;
  sidebarCoverLink.classList.remove('hidden');

  spotlightCard.classList.remove('hidden');
  const row = spotlightCard.querySelector('.mal-spotlight-row');
  row.classList.remove('is-revealing');
  void row.offsetWidth;
  row.classList.add('is-revealing');

  const cards = animeGrid.querySelectorAll('.anime-card');
  for (const card of cards) {
    const isMatch = Number(card.dataset.id) === anime.id;
    card.classList.toggle('highlighted', isMatch);
  }
}

function pickRandomAnime() {
  const candidates = getVisibleAnimes();
  if (candidates.length === 0) return;

  let pool = candidates;
  if (candidates.length > 1 && selectedAnimeId !== null) {
    pool = candidates.filter((a) => a.id !== selectedAnimeId);
  }
  const winner = pool[Math.floor(Math.random() * pool.length)];

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || candidates.length < 3) {
    showSpotlight(winner, 'Sorteado para assistir');
    return;
  }

  randomBtn.disabled = true;
  topScoreBtn.disabled = true;

  // ~3 segundos com desaceleração progressiva (roleta)
  const delays = [
    ...Array(10).fill(70),
    ...Array(8).fill(120),
    ...Array(4).fill(200),
    280,
    280,
  ];
  let step = 0;

  function nextSpin() {
    if (step < delays.length) {
      const preview = candidates[Math.floor(Math.random() * candidates.length)];
      showSpotlight(preview, 'Sorteando...');
      const wait = delays[step];
      step += 1;
      setTimeout(nextSpin, wait);
      return;
    }

    randomBtn.disabled = false;
    topScoreBtn.disabled = false;
    showSpotlight(winner, 'Sorteado para assistir');
  }

  nextSpin();
}

function pickTopScoreAnime() {
  const candidates = getVisibleAnimes();
  if (candidates.length === 0) return;
  const ranked = [...candidates].sort((a, b) => (b.mean ?? -1) - (a.mean ?? -1));
  showSpotlight(ranked[0], 'Maior nota da lista');
}

// --- Events ---
searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;

  fetchBtn.disabled = true;
  showStatus(`Buscando Plan to Watch de "${username}"...`, 'info');

  try {
    const res = await fetch(`/api/plan-to-watch?username=${encodeURIComponent(username)}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Erro ao buscar lista.');
    }

    saveListToCookies(data.username, data.animes);
    setWorkspaceData(data.username, data.animes);
    showStatus(`Lista de "${data.username}" carregada (${data.total} animes).`, 'success');
  } catch (err) {
    showStatus(err.message, 'error');
  } finally {
    fetchBtn.disabled = false;
  }
});

randomBtn.addEventListener('click', pickRandomAnime);
topScoreBtn.addEventListener('click', pickTopScoreAnime);

filterInput.addEventListener('input', renderGrid);
genreSelect.addEventListener('change', renderGrid);
sortSelect.addEventListener('change', renderGrid);

// --- Init ---
function init() {
  const cached = loadListFromCookies();
  if (cached) {
    usernameInput.value = cached.username;
    setWorkspaceData(cached.username, cached.animes);
    showStatus(`Lista de "${cached.username}" restaurada dos cookies.`, 'info');
  }
}

init();
