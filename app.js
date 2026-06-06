const API_BASE =
  "https://port-0-personalos-api-mq21051x100c28d5.sel3.cloudtype.app";

// ── State ──
let currentUser = null;
let userLocation = { lat: null, lng: null };

// ── Init ──
document.addEventListener("DOMContentLoaded", () => {
  const savedHash = localStorage.getItem("hash");
  if (savedHash) {
    signinWithHash(savedHash);
  } else {
    showScreen("auth-screen");
  }

  initTabs();
  initAuthButtons();
  initDashButtons();
  requestLocation();
});

// ── Screens ──
function showScreen(id) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

// ── Tabs ──
function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document
        .querySelectorAll(".tab-btn")
        .forEach((b) => b.classList.remove("active"));
      document
        .querySelectorAll(".tab-content")
        .forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${tab}`).classList.add("active");
    });
  });
}

// ── Location ──
function requestLocation() {
  if (!navigator.geolocation) {
    setLocText("위치 정보를 지원하지 않는 브라우저입니다");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation.lat = pos.coords.latitude;
      userLocation.lng = pos.coords.longitude;
      setLocText(
        `위치 확인됨 (${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)})`,
      );
    },
    () => {
      setLocText("위치 권한이 거부되었습니다. 수동 입력이 필요할 수 있습니다.");
      userLocation.lat = 0;
      userLocation.lng = 0;
    },
  );
}

function setLocText(text) {
  const el = document.getElementById("loc-text");
  if (el) el.textContent = text;
}

// ── Auth Buttons ──
function initAuthButtons() {
  document.getElementById("btn-login").addEventListener("click", onLogin);
  document.getElementById("btn-signup").addEventListener("click", onSignup);
}

async function onLogin() {
  const hash = document.getElementById("login-hash").value.trim();
  const errEl = document.getElementById("login-error");
  errEl.textContent = "";

  if (!hash) {
    errEl.textContent = "Hash를 입력해주세요.";
    return;
  }

  setButtonLoading("btn-login", true);
  await signinWithHash(hash);
  setButtonLoading("btn-login", false);
}

async function signinWithHash(hash) {
  try {
    const res = await fetch(
      `${API_BASE}/user/signinWithHash?hash=${encodeURIComponent(hash)}`,
    );
    if (!res.ok) throw new Error("로그인 실패");
    const user = await res.json();
    currentUser = user;
    localStorage.setItem("hash", hash);
    loadDashboard(user);
  } catch (e) {
    const errEl = document.getElementById("login-error");
    if (errEl) errEl.textContent = "유효하지 않은 Hash입니다.";
    localStorage.removeItem("hash");
    showScreen("auth-screen");
  }
}

async function onSignup() {
  const name = document.getElementById("signup-name").value.trim();
  const age = document.getElementById("signup-age").value.trim();
  const pw = document.getElementById("signup-pw").value.trim();
  const school = document.getElementById("signup-school").value.trim();
  const lctn = document.getElementById("signup-lctn").value.trim();
  const errEl = document.getElementById("signup-error");
  errEl.textContent = "";

  if (!name || !age || !pw || !school || !lctn) {
    errEl.textContent = "모든 항목을 입력해주세요.";
    return;
  }
  if (userLocation.lat === null) {
    errEl.textContent =
      "위치 정보를 가져오는 중입니다. 잠시 후 다시 시도해주세요.";
    return;
  }

  const params = new URLSearchParams({
    name,
    age,
    pw,
    schoolNm: school,
    lctnNm: lctn,
    latitude: userLocation.lat,
    longitude: userLocation.lng,
  });

  setButtonLoading("btn-signup", true);
  try {
    const res = await fetch(`${API_BASE}/user/signup?${params}`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("회원가입 실패");
    const user = await res.json();
    currentUser = user;
    localStorage.setItem("hash", user.hash);
    showHashModal(user.hash, user);
  } catch (e) {
    errEl.textContent = "회원가입에 실패했습니다. 다시 시도해주세요.";
  } finally {
    setButtonLoading("btn-signup", false);
  }
}

// ── Hash Modal ──
function showHashModal(hash, user) {
  document.getElementById("modal-hash").textContent = hash;
  document.getElementById("hash-modal").classList.add("open");

  document.getElementById("btn-copy-modal").onclick = () =>
    copyText(hash, "btn-copy-modal");
  document.getElementById("btn-modal-ok").onclick = () => {
    document.getElementById("hash-modal").classList.remove("open");
    loadDashboard(user);
  };
}

// ── Dashboard ──
function loadDashboard(user) {
  document.getElementById("header-name").textContent = user.name;
  document.getElementById("dash-name").textContent = user.name;
  document.getElementById("dash-school").textContent = user.schoolNm || "—";
  document.getElementById("uc-age").textContent = user.age
    ? `${user.age}세`
    : "—";
  document.getElementById("uc-lctn").textContent = user.lctn || "—";
  document.getElementById("uc-hash").textContent = user.hash || "—";

  document.getElementById("btn-copy-hash").onclick = () =>
    copyText(user.hash, "btn-copy-hash");

  showScreen("dashboard-screen");
  fetchInfo(user.hash);
}

async function fetchInfo(hash) {
  const grid = document.getElementById("info-grid");

  try {
    const res = await fetch(
      `${API_BASE}/info?hash=${encodeURIComponent(hash)}`,
    );

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();

    renderWeather(data.weatherInfo);

    renderMeal(data?.schoolInfo?.dietInfo ?? {});

    renderSchool(data?.schoolInfo ?? {});
  } catch (e) {
    console.error("FETCH INFO ERROR", e);

    grid.innerHTML = `
      <div class="card">
        <div class="card-label">ERROR</div>
        <div class="card-value">
          정보를 불러올 수 없습니다.
        </div>
      </div>
    `;
  }
}

function renderSchool(school) {
  if (!school?.SCHUL_NM) {
    return;
  }

  document.getElementById("school-card-container").innerHTML = `
    <div class="user-card">

      <div class="user-card-row">
        <span class="uc-label">학교</span>
        <span class="uc-val">${school.SCHUL_NM}</span>
      </div>

      <div class="user-card-row">
        <span class="uc-label">주소</span>
        <span class="uc-val">${school.ORG_RDNMA ?? "-"}</span>
      </div>

      <div class="user-card-row">
        <span class="uc-label">전화</span>
        <span class="uc-val">${school.ORG_TELNO ?? "-"}</span>
      </div>

      <div class="user-card-row">
        <span class="uc-label">교육청</span>
        <span class="uc-val">${school.ATPT_OFCDC_SC_NM ?? "-"}</span>
      </div>

    </div>
  `;
}

function renderMeal(diet) {
  const container = document.getElementById("meal-card-container");

  // 급식 없음 (주말, 공휴일 등)
  if (!diet || !diet.dish) {
    container.innerHTML = `
      <div class="card meal-card">

        <div class="card-label">
          오늘의 급식
        </div>

        <div class="card-value">
          급식 없음
        </div>

        <div class="meal-list">
          주말 또는 공휴일입니다.
        </div>

      </div>
    `;

    return;
  }

  const dishes = diet.dish
    .replace(/\([^)]+\)/g, "")
    .replaceAll("<br/>", "<br>");

  container.innerHTML = `
    <div class="card meal-card">

      <div class="card-label">
        오늘의 급식
      </div>

      <div class="card-value">
        ${diet.cal ?? "-"}
      </div>

      <div class="meal-list">
        ${dishes}
      </div>

    </div>
  `;
}

function renderWeather(weather) {
  const grid = document.getElementById("info-grid");

  grid.innerHTML = `
    <div class="card">
      <div class="card-label">기온</div>
      <div class="card-value">
        ${weather.result.T1H}°C
      </div>
    </div>

    <div class="card">
      <div class="card-label">습도</div>
      <div class="card-value">
        ${weather.result.REH}%
      </div>
    </div>

    <div class="card">
      <div class="card-label">풍속</div>
      <div class="card-value">
        ${weather.result.WSD}m/s
      </div>
    </div>

    <div class="card">
      <div class="card-label">강수량</div>
      <div class="card-value">
        ${weather.result.RN1}mm
      </div>
    </div>
  `;
}

function getMockInfo() {
  // TODO: /info 엔드포인트 응답 구조가 확정되면 이 부분을 교체하세요
  return {
    날씨: { value: "23", unit: "°C", sub: "맑음" },
    미세먼지: { value: "좋음", sub: "PM2.5 · 12 μg/m³" },
    급식: { value: "된장찌개", sub: "오늘의 점심" },
    공지: { value: "3건", sub: "읽지 않은 공지" },
  };
}

function renderInfoCards(data) {
  const grid = document.getElementById("info-grid");
  grid.innerHTML = "";

  Object.entries(data).forEach(([key, val]) => {
    const card = document.createElement("div");
    card.className = "card";

    // val이 객체인지 단순 값인지 판별
    let valueHtml,
      subHtml = "";
    if (typeof val === "object" && val !== null) {
      const unit = val.unit ? `<span class="card-unit">${val.unit}</span>` : "";
      valueHtml = `${val.value ?? "—"}${unit}`;
      subHtml = val.sub ? `<div class="card-sub">${val.sub}</div>` : "";
    } else {
      valueHtml = String(val ?? "—");
    }

    card.innerHTML = `
      <div class="card-label">${key}</div>
      <div class="card-value">${valueHtml}</div>
      ${subHtml}
    `;
    grid.appendChild(card);
  });
}

// ── Dashboard Buttons ──
function initDashButtons() {
  document.getElementById("btn-leave").addEventListener("click", onLeave);
}

async function onLeave() {
  if (!confirm("정말 탈퇴하시겠습니까?")) return;
  const hash = localStorage.getItem("hash");
  if (!hash) return;

  try {
    const res = await fetch(
      `${API_BASE}/user/leave?hash=${encodeURIComponent(hash)}`,
      { method: "POST" },
    );
    if (!res.ok) throw new Error();
  } catch (_) {}

  localStorage.removeItem("hash");
  currentUser = null;
  showScreen("auth-screen");
}

// ── Utils ──
function copyText(text, btnId) {
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const orig = btn.textContent;
    btn.textContent = "✓";
    setTimeout(() => {
      btn.textContent = orig;
    }, 1500);
  });
}

function setButtonLoading(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading
    ? "처리 중..."
    : id === "btn-login"
      ? "로그인"
      : "회원가입";
}
