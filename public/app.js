const CONFIG = Object.freeze({
  appName: "WEMEMBER",
  searchPageSize: 24,
  locationTimeoutMs: 8_000,
  randomDurationMs: 2_500
});

const TASTE_LABELS = Object.freeze({
  spicy: "매콤함",
  warmSoup: "따뜻한 국물",
  hearty: "든든함",
  chewy: "쫄깃한 식감",
  crispy: "바삭함",
  light: "담백함"
});

const FAMILY_LABELS = Object.freeze({
  soup: "국·탕",
  stew: "찌개·전골",
  noodle: "면",
  rice: "밥",
  grilled: "구이",
  fried: "튀김",
  pancake: "전·부침",
  dumpling: "만두",
  riceCake: "떡",
  porridge: "죽",
  meat: "고기",
  seafood: "해산물",
  vegetable: "나물·채소",
  fermented: "발효 음식",
  other: "지역 음식"
});

function assetPath(fileName) {
  return window.WEMEMBER_ASSETS?.[fileName] || `./assets/${fileName}`;
}

const FAMILY_IMAGE = Object.freeze({
  soup: assetPath("food-soup.png"),
  stew: assetPath("food-stew.png"),
  porridge: assetPath("food-soup.png"),
  rice: assetPath("food-rice.png"),
  noodle: assetPath("food-noodle.png"),
  vegetable: assetPath("food-rice.png"),
  fermented: assetPath("food-rice.png"),
  pancake: assetPath("food-jeon.png"),
  fried: assetPath("food-fried.png"),
  dumpling: assetPath("food-dumpling.png"),
  riceCake: assetPath("food-ricecake.png"),
  grilled: assetPath("food-meat.png"),
  meat: assetPath("food-meat.png"),
  seafood: assetPath("food-jeon.png"),
  other: assetPath("food-rice.png")
});

const state = {
  restaurants: [],
  foods: [],
  activeView: "mood",
  lastMood: "",
  lastProfile: null,
  recommendation: null,
  excludedFamilies: new Set(),
  location: {
    status: "idle",
    coords: null,
    region: null
  },
  filters: {
    query: "",
    region: "",
    distance: false
  },
  visibleRestaurantCount: CONFIG.searchPageSize,
  randomSpinning: false
};

const elements = {};
let toastTimer;

document.addEventListener("DOMContentLoaded", init);

async function init() {
  cacheElements();
  applyFoodAssets();
  applyAppName();
  bindNavigation();
  bindMoodForm();
  bindRandom();
  bindSearch();
  bindProfile();
  bindDialog();
  updateLocationUI();

  await loadData();
}

function applyFoodAssets() {
  document.querySelectorAll("[data-food-asset]").forEach((image) => {
    image.src = assetPath(image.dataset.foodAsset);
  });
}

function cacheElements() {
  const ids = [
    "appMain",
    "moodForm",
    "moodInput",
    "moodCount",
    "moodError",
    "moodStatus",
    "recommendButton",
    "recommendationResult",
    "recommendationImage",
    "recommendationRegion",
    "recommendationFood",
    "recommendationDistance",
    "recommendationTags",
    "recommendationReason",
    "recommendationHistory",
    "recommendationPrice",
    "recommendationAllergy",
    "recommendationRestaurant",
    "recommendationAddress",
    "recommendationMap",
    "differentFoodButton",
    "randomReel",
    "reelBefore",
    "reelCurrent",
    "reelAfter",
    "randomButton",
    "randomResult",
    "randomImage",
    "randomRestaurant",
    "randomFood",
    "randomDistance",
    "randomDescription",
    "randomAddress",
    "randomMap",
    "restaurantSearch",
    "distanceFilter",
    "regionFilter",
    "searchCount",
    "distanceNotice",
    "restaurantList",
    "loadMoreButton",
    "permissionStatus",
    "currentRegion",
    "requestLocationButton",
    "restaurantDialog",
    "dialogClose",
    "dialogContent",
    "toast"
  ];

  for (const id of ids) {
    elements[id] = document.getElementById(id);
  }
}

function applyAppName() {
  document.querySelectorAll("[data-app-name]").forEach((node) => {
    node.textContent = CONFIG.appName;
  });
  document.title = `${CONFIG.appName} — 오늘의 지역 한식`;
}

async function loadData() {
  try {
    const embeddedData = window.WEMEMBER_DATA;
    let restaurants;
    let foodData;

    if (embeddedData) {
      restaurants = embeddedData.restaurants;
      foodData = embeddedData.foods;
    } else {
      const [restaurantResponse, foodResponse] = await Promise.all([
        fetch("./data/restaurants.json"),
        fetch("./data/foods.json")
      ]);

      if (!restaurantResponse.ok || !foodResponse.ok) {
        throw new Error("DATA_LOAD_FAILED");
      }

      [restaurants, foodData] = await Promise.all([
        restaurantResponse.json(),
        foodResponse.json()
      ]);
    }

    state.restaurants = Array.isArray(restaurants) ? restaurants : [];
    state.foods = Array.isArray(foodData?.foods) ? foodData.foods : [];

    populateRegionFilter();
    seedRandomReel();
    renderRestaurantList();

    if (!state.restaurants.length) {
      throw new Error("EMPTY_DATA");
    }
  } catch {
    elements.searchCount.textContent = "식당 정보를 불러오지 못했어요.";
    elements.restaurantList.replaceChildren(
      createEmptyState("데이터를 확인해 주세요", "서버를 다시 시작한 뒤 새로고침해 주세요.")
    );
    showToast("식당 데이터를 불러오지 못했어요.");
  }
}

function bindNavigation() {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.target));
  });
}

function switchView(target) {
  if (!target || target === state.activeView) return;
  state.activeView = target;

  document.querySelectorAll(".view").forEach((view) => {
    const isActive = view.dataset.view === target;
    view.hidden = !isActive;
    view.classList.toggle("is-active", isActive);
  });

  document.querySelectorAll(".nav-item").forEach((button) => {
    const isActive = button.dataset.target === target;
    button.classList.toggle("is-active", isActive);
    if (isActive) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function bindMoodForm() {
  elements.moodInput.addEventListener("input", () => {
    elements.moodCount.textContent = `${elements.moodInput.value.length}/300`;
    elements.moodError.textContent = "";
    elements.moodInput.removeAttribute("aria-invalid");
  });

  elements.moodForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const mood = elements.moodInput.value.trim();

    if (mood.length < 2 || mood.length > 300) {
      elements.moodError.textContent = "기분을 2자 이상 300자 이하로 적어 주세요.";
      elements.moodInput.setAttribute("aria-invalid", "true");
      elements.moodInput.focus();
      return;
    }

    elements.moodInput.removeAttribute("aria-invalid");
    state.lastMood = mood;
    state.excludedFamilies.clear();
    requestLocation().catch(() => {});
    await recommendForMood(mood);
  });

  elements.differentFoodButton.addEventListener("click", async () => {
    if (!state.lastMood || !state.recommendation) return;
    state.excludedFamilies.add(state.recommendation.foodFamily);

    const availableFamilies = new Set(
      eligibleRestaurants()
        .filter((restaurant) => !state.excludedFamilies.has(restaurant.foodFamily))
        .map((restaurant) => restaurant.foodFamily)
    );

    if (!availableFamilies.size) {
      state.excludedFamilies.clear();
      state.excludedFamilies.add(state.recommendation.foodFamily);
      showToast("새로운 음식 계열을 다시 찾아볼게요.");
    }

    await recommendForMood(state.lastMood, { preserveResult: true });
  });
}

async function recommendForMood(mood, { preserveResult = false } = {}) {
  setButtonLoading(elements.recommendButton, true);
  elements.differentFoodButton.disabled = true;
  elements.moodStatus.textContent = "마음에 어울리는 지역 한 끼를 찾고 있어요…";
  if (!preserveResult) elements.recommendationResult.hidden = true;

  try {
    const profile = await requestMoodProfile(mood, [...state.excludedFamilies]);
    state.lastProfile = profile;
    const restaurant = chooseRestaurant(profile, state.excludedFamilies);

    if (!restaurant) {
      throw new Error("NO_RECOMMENDATION");
    }

    state.recommendation = restaurant;
    renderRecommendation(restaurant, profile);
    elements.moodStatus.textContent =
      profile.source === "groq"
        ? "AI가 오늘 마음에 어울리는 한 끼를 골랐어요."
        : "상황별 맛 규칙으로 어울리는 한 끼를 골랐어요.";
  } catch {
    elements.moodStatus.textContent = "";
    elements.moodError.textContent =
      "지금 추천을 준비하지 못했어요. 잠시 뒤 다시 눌러 주세요.";
  } finally {
    setButtonLoading(elements.recommendButton, false);
    elements.differentFoodButton.disabled = false;
  }
}

async function requestMoodProfile(mood, excludedFoodFamilies) {
  if (window.location.protocol === "file:") {
    return createClientFallbackProfile(mood, excludedFoodFamilies);
  }

  try {
    const response = await fetch("./api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mood, excludedFoodFamilies })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data?.error || "API_FAILED");
    return normalizeProfile(data, mood, excludedFoodFamilies);
  } catch {
    return createClientFallbackProfile(mood, excludedFoodFamilies);
  }
}

function normalizeProfile(profile, mood, excludedFamilies) {
  const validTags = Array.isArray(profile?.tasteTags)
    ? profile.tasteTags.filter((tag) => tag in TASTE_LABELS).slice(0, 2)
    : [];
  const validFamilies = Array.isArray(profile?.rankedFoodFamilies)
    ? profile.rankedFoodFamilies.filter(
        (family) => family in FAMILY_LABELS && !excludedFamilies.includes(family)
      )
    : [];

  if (!validTags.length || !validFamilies.length) {
    return createClientFallbackProfile(mood, excludedFamilies);
  }

  return {
    tasteTags: validTags,
    rankedFoodFamilies: validFamilies,
    reason:
      typeof profile.reason === "string" && profile.reason.trim()
        ? profile.reason.trim().slice(0, 180)
        : createFriendlyReason(validTags),
    source: profile.source === "groq" ? "groq" : "rule"
  };
}

function createClientFallbackProfile(mood, excludedFamilies = []) {
  const text = mood.toLowerCase();
  const matches = [];
  const rules = [
    {
      tags: ["spicy", "crispy"],
      families: ["stew", "fried", "riceCake", "meat"],
      words: ["화", "짜증", "답답", "스트레스", "지루", "매운", "자극"]
    },
    {
      tags: ["warmSoup", "hearty"],
      families: ["soup", "stew", "porridge", "noodle"],
      words: ["피곤", "지쳐", "비", "추워", "위로", "쓸쓸", "우울", "따뜻"]
    },
    {
      tags: ["hearty", "chewy"],
      families: ["meat", "rice", "noodle", "dumpling"],
      words: ["배고", "운동", "공부", "야근", "든든", "허기"]
    },
    {
      tags: ["chewy", "crispy"],
      families: ["riceCake", "pancake", "dumpling", "fried"],
      words: ["심심", "간식", "재미", "바삭", "쫄깃"]
    },
    {
      tags: ["light", "warmSoup"],
      families: ["porridge", "vegetable", "soup", "fermented"],
      words: ["속", "아파", "편안", "건강", "가볍", "담백"]
    }
  ];

  for (const rule of rules) {
    const score = rule.words.filter((word) => text.includes(word)).length;
    if (score) matches.push({ ...rule, score });
  }

  matches.sort((a, b) => b.score - a.score);
  const selected = matches[0] || {
    tags: ["hearty", "light"],
    families: ["rice", "soup", "noodle", "vegetable"]
  };
  const rankedFoodFamilies = selected.families.filter(
    (family) => !excludedFamilies.includes(family)
  );

  if (!rankedFoodFamilies.length) {
    rankedFoodFamilies.push(
      ...Object.keys(FAMILY_LABELS).filter(
        (family) => family !== "other" && !excludedFamilies.includes(family)
      )
    );
  }

  return {
    tasteTags: selected.tags,
    rankedFoodFamilies,
    reason: createFriendlyReason(selected.tags),
    source: "rule"
  };
}

function createFriendlyReason(tags) {
  const labels = tags.map((tag) => TASTE_LABELS[tag]).filter(Boolean);
  if (labels.includes("따뜻한 국물")) {
    return "따뜻한 온기와 든든한 한 끼가 오늘 마음을 천천히 풀어줄 거예요.";
  }
  if (labels.includes("매콤함")) {
    return "기분 좋은 매콤함으로 답답한 마음을 환기해 보세요.";
  }
  if (labels.includes("담백함")) {
    return "속에 부담을 덜 주는 담백한 한 끼로 편안하게 쉬어가세요.";
  }
  return `${labels.join("과 ")}이 느껴지는 한 끼가 오늘의 기분에 잘 어울려요.`;
}

function chooseRestaurant(profile, excludedFamilies = new Set()) {
  const eligible = eligibleRestaurants();
  if (!eligible.length) return null;

  let pool = eligible.filter((restaurant) => !excludedFamilies.has(restaurant.foodFamily));
  if (!pool.length) pool = eligible;

  const rankMap = new Map(
    profile.rankedFoodFamilies.map((family, index) => [family, index])
  );

  const scored = pool.map((restaurant) => {
    const rank = rankMap.has(restaurant.foodFamily)
      ? rankMap.get(restaurant.foodFamily)
      : 20;
    const tagMatches = (restaurant.tasteTags || []).filter((tag) =>
      profile.tasteTags.includes(tag)
    ).length;
    const distance = distanceToRestaurant(restaurant);
    const distanceScore = Number.isFinite(distance) ? Math.max(0, 12 - distance / 10) : 0;

    return {
      restaurant,
      score: 120 - rank * 20 + tagMatches * 18 + distanceScore,
      distance
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Number.isFinite(a.distance) || Number.isFinite(b.distance)) {
      return normalizeDistance(a.distance) - normalizeDistance(b.distance);
    }
    return a.restaurant.name.localeCompare(b.restaurant.name, "ko");
  });

  const bestScore = scored[0]?.score;
  const finalists = scored.filter((entry) => entry.score >= bestScore - 5).slice(0, 4);
  return finalists[Math.floor(Math.random() * finalists.length)]?.restaurant || scored[0].restaurant;
}

function renderRecommendation(restaurant, profile) {
  const distance = distanceToRestaurant(restaurant);
  const tags = mergeTags(profile.tasteTags, restaurant.tasteTags).slice(0, 3);

  elements.recommendationImage.src = imageForRestaurant(restaurant);
  elements.recommendationImage.alt = `${restaurant.representativeFood} 대표 음식 예시`;
  elements.recommendationRegion.textContent = restaurant.region || "지역 한식";
  elements.recommendationFood.textContent =
    restaurant.representativeFood || FAMILY_LABELS[restaurant.foodFamily] || "지역 한식";
  elements.recommendationDistance.textContent = formatDistance(distance);
  elements.recommendationDistance.hidden = !Number.isFinite(distance);
  elements.recommendationTags.replaceChildren(
    ...tags.map((tag) => {
      const chip = document.createElement("span");
      chip.className = "taste-chip";
      chip.textContent = TASTE_LABELS[tag] || tag;
      return chip;
    })
  );
  elements.recommendationReason.textContent = profile.reason;
  elements.recommendationHistory.textContent = restaurant.culturalNote || "정보 없음";
  elements.recommendationPrice.textContent = restaurant.priceRange || "정보 없음";
  elements.recommendationAllergy.textContent = restaurant.allergens
    ? restaurant.allergens.join(", ")
    : "알레르기 정보는 매장에 확인해 주세요.";
  elements.recommendationRestaurant.textContent = restaurant.name;
  elements.recommendationAddress.textContent = restaurant.address;
  elements.recommendationMap.href = createNaverMapUrl(restaurant);
  elements.recommendationResult.hidden = false;

  requestAnimationFrame(() => {
    elements.recommendationResult.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start"
    });
  });
}

function bindRandom() {
  elements.randomButton.addEventListener("click", startRandomSelection);
}

function seedRandomReel() {
  const names = uniqueFoodNames();
  if (names.length >= 3) {
    setReelValues(names[0], names[1], names[2]);
  }
}

async function startRandomSelection() {
  if (state.randomSpinning) return;
  const pool = eligibleRestaurants();

  if (!pool.length) {
    showToast("랜덤 추천이 가능한 식당이 아직 없어요.");
    return;
  }

  state.randomSpinning = true;
  elements.randomButton.disabled = true;
  elements.randomResult.hidden = true;
  elements.randomReel.classList.add("is-spinning");
  requestLocation().catch(() => {});

  const target = pool[Math.floor(Math.random() * pool.length)];
  const names = uniqueFoodNames();
  const targetName = target.representativeFood;
  const reduced = prefersReducedMotion();

  if (reduced) {
    setReelValues(
      names[(names.indexOf(targetName) - 1 + names.length) % names.length],
      targetName,
      names[(names.indexOf(targetName) + 1) % names.length]
    );
    await delay(180);
  } else {
    await animateReel(names, targetName);
  }

  elements.randomReel.classList.remove("is-spinning");
  renderRandomResult(target);
  elements.randomResult.hidden = false;
  state.randomSpinning = false;
  elements.randomButton.disabled = false;
}

function animateReel(names, targetName) {
  const safeNames = names.length >= 3 ? names : ["비빔밥", "칼국수", "돼지국밥"];
  const start = performance.now();
  let index = 0;

  return new Promise((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      const progress = Math.min(1, elapsed / CONFIG.randomDurationMs);
      index = (index + 1) % safeNames.length;

      setReelValues(
        safeNames[(index - 1 + safeNames.length) % safeNames.length],
        safeNames[index],
        safeNames[(index + 1) % safeNames.length]
      );

      if (progress < 1) {
        window.setTimeout(tick, 46 + Math.pow(progress, 3) * 240);
      } else {
        const targetIndex = Math.max(0, safeNames.indexOf(targetName));
        setReelValues(
          safeNames[(targetIndex - 1 + safeNames.length) % safeNames.length],
          targetName,
          safeNames[(targetIndex + 1) % safeNames.length]
        );
        resolve();
      }
    };

    tick();
  });
}

function setReelValues(before, current, after) {
  elements.reelBefore.textContent = before;
  elements.reelCurrent.textContent = current;
  elements.reelAfter.textContent = after;
}

function renderRandomResult(restaurant) {
  const distance = distanceToRestaurant(restaurant);
  elements.randomImage.src = imageForRestaurant(restaurant);
  elements.randomImage.alt = `${restaurant.representativeFood} 대표 음식 예시`;
  elements.randomRestaurant.textContent = restaurant.name;
  elements.randomFood.textContent = restaurant.representativeFood;
  elements.randomDistance.textContent = Number.isFinite(distance)
    ? `${formatDistance(distance)} · 직선거리`
    : restaurant.region || "거리 정보 없음";
  elements.randomDescription.textContent = restaurant.description;
  elements.randomAddress.textContent = restaurant.address;
  elements.randomMap.href = createNaverMapUrl(restaurant);
}

function bindSearch() {
  elements.restaurantSearch.addEventListener("input", () => {
    state.filters.query = elements.restaurantSearch.value.trim();
    state.visibleRestaurantCount = CONFIG.searchPageSize;
    renderRestaurantList();
  });

  elements.regionFilter.addEventListener("change", () => {
    state.filters.region = elements.regionFilter.value;
    state.visibleRestaurantCount = CONFIG.searchPageSize;
    renderRestaurantList();
  });

  elements.distanceFilter.addEventListener("click", async () => {
    if (!state.location.coords) {
      await requestLocation({ force: true });
    }

    if (!state.location.coords) {
      showToast("위치 권한을 허용하면 거리순으로 볼 수 있어요.");
      return;
    }

    if (!state.restaurants.some(hasCoordinates)) {
      showToast("식당 좌표 정보가 준비되면 거리순을 사용할 수 있어요.");
      return;
    }

    state.filters.distance = !state.filters.distance;
    elements.distanceFilter.setAttribute("aria-pressed", String(state.filters.distance));
    renderRestaurantList();
  });

  elements.loadMoreButton.addEventListener("click", () => {
    state.visibleRestaurantCount += CONFIG.searchPageSize;
    renderRestaurantList();
  });
}

function populateRegionFilter() {
  const regions = [...new Set(state.restaurants.map((restaurant) => restaurant.region).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ko"));

  for (const region of regions) {
    const option = document.createElement("option");
    option.value = region;
    option.textContent = region;
    elements.regionFilter.append(option);
  }
}

function filteredRestaurants() {
  const query = normalizeSearch(state.filters.query);
  let restaurants = state.restaurants.filter((restaurant) => {
    if (state.filters.region && restaurant.region !== state.filters.region) return false;
    if (!query) return true;

    const haystack = normalizeSearch(
      [
        restaurant.name,
        restaurant.representativeFood,
        restaurant.description,
        restaurant.address,
        restaurant.region
      ]
        .filter(Boolean)
        .join(" ")
    );

    return haystack.includes(query);
  });

  restaurants = restaurants.map((restaurant) => ({
    restaurant,
    distance: distanceToRestaurant(restaurant)
  }));

  restaurants.sort((a, b) => {
    if (state.filters.distance) {
      const distanceDelta =
        normalizeDistance(a.distance) - normalizeDistance(b.distance);
      if (distanceDelta) return distanceDelta;
    }
    return a.restaurant.name.localeCompare(b.restaurant.name, "ko");
  });

  return restaurants;
}

function renderRestaurantList() {
  if (!state.restaurants.length) return;
  const matches = filteredRestaurants();
  const visible = matches.slice(0, state.visibleRestaurantCount);

  elements.searchCount.textContent = `식당 ${matches.length.toLocaleString("ko-KR")}곳`;
  elements.distanceNotice.textContent = state.filters.distance ? "직선거리 기준" : "";
  elements.restaurantList.replaceChildren();

  if (!matches.length) {
    elements.restaurantList.append(
      createEmptyState("검색 결과가 없어요", "다른 음식이나 지역으로 검색해 보세요.")
    );
  } else {
    const fragment = document.createDocumentFragment();
    for (const entry of visible) {
      fragment.append(createRestaurantRow(entry.restaurant, entry.distance));
    }
    elements.restaurantList.append(fragment);
  }

  elements.loadMoreButton.hidden = visible.length >= matches.length;
  elements.loadMoreButton.textContent = `더 보기 (${matches.length - visible.length}곳 남음)`;
}

function createRestaurantRow(restaurant, distance) {
  const button = document.createElement("button");
  button.className = "restaurant-row";
  button.type = "button";
  button.addEventListener("click", () => openRestaurantDialog(restaurant));

  const image = document.createElement("img");
  image.src = imageForRestaurant(restaurant);
  image.alt = restaurant.representativeFood
    ? `${restaurant.representativeFood} 대표 음식 예시`
    : "지역 음식 예시";
  image.loading = "lazy";

  const content = document.createElement("div");
  content.className = "restaurant-row-content";
  const heading = document.createElement("h2");
  heading.textContent = restaurant.name;
  const food = document.createElement("p");
  food.className = "representative-food";
  food.textContent = restaurant.representativeFood || "대표 음식 정보 없음";

  const meta = document.createElement("div");
  meta.className = "restaurant-row-meta";
  const distanceLabel = document.createElement("span");
  distanceLabel.textContent = Number.isFinite(distance)
    ? formatDistance(distance)
    : restaurant.region || "지역 정보 없음";
  const infoLabel = document.createElement("span");
  infoLabel.textContent = restaurant.priceRange || "가격 정보 없음";
  meta.append(distanceLabel, infoLabel);

  const address = document.createElement("p");
  address.className = "restaurant-address";
  address.textContent = restaurant.address;
  content.append(heading, food, meta, address);

  const chevron = createSvg("chevron", [
    ["path", { d: "m9 5 7 7-7 7" }]
  ]);
  button.append(image, content, chevron);
  return button;
}

function createEmptyState(title, description) {
  const wrapper = document.createElement("div");
  wrapper.className = "empty-state";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = description;
  wrapper.append(strong, paragraph);
  return wrapper;
}

function bindProfile() {
  elements.requestLocationButton.addEventListener("click", () =>
    requestLocation({ force: true })
  );
}

async function requestLocation({ force = false } = {}) {
  if (state.location.status === "loading") return null;
  if (state.location.coords && !force) return state.location.coords;

  if (!("geolocation" in navigator)) {
    state.location.status = "unsupported";
    updateLocationUI();
    showToast("이 브라우저에서는 위치 기능을 사용할 수 없어요.");
    return null;
  }

  state.location.status = "loading";
  updateLocationUI();

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        state.location = {
          status: "granted",
          coords,
          region: inferBroadRegion(coords)
        };
        updateLocationUI();
        renderRestaurantList();
        resolve(coords);
      },
      (error) => {
        state.location.status = error.code === error.PERMISSION_DENIED ? "denied" : "error";
        state.location.coords = null;
        state.location.region = null;
        updateLocationUI();
        showToast(
          error.code === error.PERMISSION_DENIED
            ? "위치 권한이 없어 거리를 숨겼어요. 지역 필터를 이용해 주세요."
            : "현재 위치를 확인하지 못했어요."
        );
        resolve(null);
      },
      {
        enableHighAccuracy: false,
        timeout: CONFIG.locationTimeoutMs,
        maximumAge: 300_000
      }
    );
  });
}

function inferBroadRegion({ latitude, longitude }) {
  if (latitude >= 37.4 && latitude <= 37.72 && longitude >= 126.75 && longitude <= 127.2) {
    return "서울특별시";
  }
  if (latitude >= 35.0 && latitude <= 35.4 && longitude >= 128.7 && longitude <= 129.35) {
    return "부산광역시";
  }
  if (latitude >= 35.35 && latitude <= 35.75 && longitude >= 129.0 && longitude <= 129.5) {
    return "울산광역시";
  }
  if (latitude >= 34.6 && latitude <= 35.9 && longitude >= 127.5 && longitude <= 129.1) {
    return "경상남도";
  }
  return "현재 위치";
}

function updateLocationUI() {
  const labels = {
    idle: "아직 요청하지 않음",
    loading: "위치 확인 중",
    granted: "허용됨",
    denied: "권한 거부됨",
    unsupported: "지원하지 않음",
    error: "확인하지 못함"
  };

  elements.permissionStatus.textContent = labels[state.location.status] || labels.idle;
  elements.currentRegion.textContent = state.location.region || "위치 확인 전";
  elements.requestLocationButton.disabled = state.location.status === "loading";
}

function bindDialog() {
  elements.dialogClose.addEventListener("click", () => elements.restaurantDialog.close());
  elements.restaurantDialog.addEventListener("click", (event) => {
    if (event.target === elements.restaurantDialog) {
      elements.restaurantDialog.close();
    }
  });
}

function openRestaurantDialog(restaurant) {
  const distance = distanceToRestaurant(restaurant);
  const wrapper = document.createElement("div");

  const image = document.createElement("img");
  image.className = "dialog-food-image";
  image.src = imageForRestaurant(restaurant);
  image.alt = restaurant.representativeFood
    ? `${restaurant.representativeFood} 대표 음식 예시`
    : "지역 음식 예시";

  const label = document.createElement("span");
  label.className = "example-label";
  label.textContent = "대표 음식 예시 이미지";

  const title = document.createElement("h2");
  title.textContent = restaurant.name;
  const food = document.createElement("p");
  food.className = "eyeline";
  food.textContent = restaurant.representativeFood || "대표 음식 정보 없음";
  const description = document.createElement("p");
  description.className = "dialog-description";
  description.textContent = restaurant.description;

  const info = document.createElement("dl");
  info.className = "info-list";
  const rows = [
    ["지역", restaurant.region || "정보 없음"],
    ["주소", restaurant.address],
    ["거리", Number.isFinite(distance) ? `${formatDistance(distance)} · 직선거리` : "정보 없음"],
    ["영업시간", restaurant.hours || "정보 없음"],
    ["전화번호", restaurant.phone || "정보 없음"],
    ["가격", restaurant.priceRange || "정보 없음"],
    [
      "알레르기",
      restaurant.allergens
        ? restaurant.allergens.join(", ")
        : "알레르기 정보는 매장에 확인해 주세요."
    ]
  ];

  for (const [term, value] of rows) {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = value;
    row.append(dt, dd);
    info.append(row);
  }

  const mapLink = document.createElement("a");
  mapLink.className = "outline-button is-green is-full";
  mapLink.href = createNaverMapUrl(restaurant);
  mapLink.target = "_blank";
  mapLink.rel = "noreferrer";
  mapLink.textContent = "네이버 지도에서 보기";

  wrapper.append(image, label, title, food, description, info, mapLink);
  elements.dialogContent.replaceChildren(wrapper);
  elements.restaurantDialog.showModal();
}

function eligibleRestaurants() {
  return state.restaurants.filter(
    (restaurant) =>
      restaurant.recommendationEligible &&
      restaurant.representativeFood &&
      restaurant.foodFamily &&
      restaurant.foodFamily !== "other"
  );
}

function uniqueFoodNames() {
  return [
    ...new Set(
      eligibleRestaurants()
        .map((restaurant) => restaurant.representativeFood)
        .filter(Boolean)
    )
  ];
}

function imageForRestaurant(restaurant) {
  return FAMILY_IMAGE[restaurant.foodFamily] || FAMILY_IMAGE.other;
}

function mergeTags(...tagGroups) {
  return [...new Set(tagGroups.flat().filter((tag) => tag in TASTE_LABELS))];
}

function hasCoordinates(restaurant) {
  return Number.isFinite(Number(restaurant.lat)) && Number.isFinite(Number(restaurant.lng));
}

function distanceToRestaurant(restaurant) {
  if (!state.location.coords || !hasCoordinates(restaurant)) return Number.POSITIVE_INFINITY;
  return haversineKm(
    state.location.coords.latitude,
    state.location.coords.longitude,
    Number(restaurant.lat),
    Number(restaurant.lng)
  );
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const latitudeDelta = toRad(lat2 - lat1);
  const longitudeDelta = toRad(lon2 - lon1);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeDistance(distance) {
  return Number.isFinite(distance) ? distance : Number.MAX_SAFE_INTEGER;
}

function formatDistance(distanceKm) {
  if (!Number.isFinite(distanceKm)) return "";
  if (distanceKm < 1) return `${Math.max(10, Math.round((distanceKm * 1000) / 10) * 10)}m`;
  return `${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)}km`;
}

function normalizeSearch(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase("ko")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, "");
}

function createNaverMapUrl(restaurant) {
  const query = encodeURIComponent(`${restaurant.name} ${restaurant.address}`);
  return `https://map.naver.com/p/search/${query}`;
}

function createSvg(className, nodes) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);

  for (const [name, attributes] of nodes) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) {
      node.setAttribute(key, value);
    }
    svg.append(node);
  }

  return svg;
}

function setButtonLoading(button, loading) {
  button.disabled = loading;
  button.classList.toggle("is-loading", loading);
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2_800);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
