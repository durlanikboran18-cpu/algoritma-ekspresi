/* ==========================================================
   Algoritma Ekspresi · Uygulama mantığı
   - Kayıt / giriş (Supabase ya da localStorage)
   - Peron ve trene binme animasyonu
   - Hat haritası, yolculuk ve istasyon içerikleri
   ========================================================== */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T = (ms) => (reduceMotion ? Math.min(ms, 120) : ms);

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
  const cap = (s) =>
    s.trim().replace(/\s+/g, " ")
      .split(" ")
      .map((w) => w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1).toLocaleLowerCase("tr-TR"))
      .join(" ");

  /* ---------------- Depolama (topluluk) ----------------
     Supabase ayarlıysa (js/config.js) kayıtlar veritabanında,
     değilse tarayıcının localStorage alanında tutulur.
     ------------------------------------------------------ */
  const KEY_USERS = "ae_users_v1";
  const KEY_CACHE = "ae_remote_cache_v1";
  const KEY_SESSION = "ae_session_v1";
  const KEY_VISITED = "ae_visited_v1";

  const Remote = {
    url: (typeof SUPABASE_URL === "string" ? SUPABASE_URL : "").replace(/\/+$/, ""),
    key: typeof SUPABASE_ANON_KEY === "string" ? SUPABASE_ANON_KEY : "",
    get enabled() { return Boolean(this.url && this.key); },
    async request(path, options = {}) {
      const res = await fetch(`${this.url}/rest/v1/${path}`, {
        ...options,
        headers: {
          apikey: this.key,
          // Eski "anon" JWT anahtarları Authorization başlığı da ister;
          // yeni "sb_publishable_" anahtarları yalnızca apikey ile çalışır.
          ...(this.key.startsWith("eyJ") ? { Authorization: `Bearer ${this.key}` } : {}),
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error((data && data.message) || `HTTP ${res.status}`);
        err.code = data && data.message;
        throw err;
      }
      return data;
    },
    rpc(name, body) {
      return this.request(`rpc/${name}`, { method: "POST", body: JSON.stringify(body) });
    }
  };

  const fromRow = (r) => ({
    id: r.id,
    ad: r.ad,
    soyad: r.soyad,
    cinsiyet: r.cinsiyet,
    avatar: r.avatar ?? null,
    tanitim: r.tanitim || "",
    ticket: String(r.bilet_no).padStart(4, "0"),
    createdAt: r.kayit_tarihi
  });

  const readJSON = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };

  const Store = {
    remote: Remote.enabled,
    listKey() { return this.remote ? KEY_CACHE : KEY_USERS; },
    users() {
      const visited = readJSON(KEY_VISITED, {});
      return readJSON(this.listKey(), []).map((u) => ({ ...u, visited: visited[u.id] || u.visited || [] }));
    },
    save(list) { localStorage.setItem(this.listKey(), JSON.stringify(list)); },
    current() {
      const id = localStorage.getItem(KEY_SESSION);
      return this.users().find((u) => u.id === id) || null;
    },
    setSession(id) { id ? localStorage.setItem(KEY_SESSION, id) : localStorage.removeItem(KEY_SESSION); },
    find(ad, soyad) {
      return this.users().find((u) => norm(u.ad) === norm(ad) && norm(u.soyad) === norm(soyad));
    },
    upsertLocal(user) {
      const list = readJSON(this.listKey(), []).filter((u) => u.id !== user.id);
      list.push(user);
      this.save(list);
    },
    update(id, patch) {
      if (patch.visited) {
        const visited = readJSON(KEY_VISITED, {});
        visited[id] = patch.visited;
        localStorage.setItem(KEY_VISITED, JSON.stringify(visited));
      }
    },

    /** Topluluk listesini veritabanından tazeler. */
    async refresh() {
      if (!this.remote) return;
      try {
        const rows = await Remote.request(
          "yolcular?select=id,ad,soyad,cinsiyet,avatar,tanitim,bilet_no,kayit_tarihi&order=kayit_tarihi.asc&limit=500"
        );
        this.save(rows.map(fromRow));
      } catch (e) {
        console.warn("Yolcu listesi alınamadı:", e);
      }
    },

    /** Yeni yolcu kaydı. Aynı isim varsa "EXISTS" hatası fırlatır. */
    async register(ad, soyad, cinsiyet, avatar, tanitim) {
      if (this.remote) {
        const row = await Remote.rpc("yolcu_kayit_profil", {
          p_ad: ad, p_soyad: soyad, p_cinsiyet: cinsiyet, p_avatar: avatar, p_tanitim: tanitim
        });
        const user = fromRow(row);
        this.upsertLocal(user);
        return user;
      }
      if (this.find(ad, soyad)) { const e = new Error("EXISTS"); e.code = "EXISTS"; throw e; }
      const user = {
        id: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        ad, soyad, cinsiyet, avatar, tanitim,
        ticket: String(this.users().length + 1).padStart(4, "0"),
        createdAt: new Date().toISOString()
      };
      this.upsertLocal(user);
      return user;
    },

    /** Yolcunun avatarını ve tanıtım yazısını değiştirir. */
    async updateProfile(user, avatar, tanitim) {
      if (this.remote) await Remote.rpc("yolcu_profil_guncelle", { p_id: user.id, p_avatar: avatar, p_tanitim: tanitim });
      this.upsertLocal({ ...user, avatar, tanitim });
    },

    /** Ad + soyad ile giriş. Bulunamazsa null döner. */
    async login(ad, soyad) {
      if (this.remote) {
        try {
          const user = fromRow(await Remote.rpc("yolcu_giris", { p_ad: ad, p_soyad: soyad }));
          this.upsertLocal(user);
          return user;
        } catch (e) {
          if (e.code === "NOT_FOUND") return null;
          throw e;
        }
      }
      return this.find(ad, soyad) || null;
    }
  };

  /* ---------------- Ekran yönetimi ---------------- */
  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    window.scrollTo(0, 0);
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* =======================================================
     1) GİRİŞ / KAYIT
     ======================================================= */
  function initAuth() {
    // Cinsiyet değişince o cinsiyetin avatarları listelenir
    let picked;
    const listAvatars = () => { picked = avatarPicker($("#register-avatar"), $("#form-register").cinsiyet.value); };
    $$("#form-register [name=cinsiyet]").forEach((r) => r.addEventListener("change", listAvatars));
    listAvatars();

    const setTab = (name) => {
      $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
      $("#form-register").classList.toggle("active", name === "register");
      $("#form-login").classList.toggle("active", name === "login");
      $(".tabs").dataset.active = name;
      $$(".form-msg").forEach((m) => (m.textContent = ""));
    };
    $$(".tab").forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
    $$("[data-switch]").forEach((a) =>
      a.addEventListener("click", (e) => { e.preventDefault(); setTab(a.dataset.switch); })
    );

    refreshAuthStats();

    $("#form-register").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const ad = f.ad.value, soyad = f.soyad.value;
      const cinsiyet = f.cinsiyet.value;
      const msg = $("#register-msg");
      const valid = /^[\p{L}][\p{L}\s'-]{0,29}$/u;

      if (!ad.trim() || !soyad.trim()) return showMsg(msg, "Lütfen ad ve soyadını yaz.");
      if (!valid.test(ad.trim()) || !valid.test(soyad.trim()))
        return showMsg(msg, "Ad ve soyad yalnızca harflerden oluşmalı.");

      const btn = f.querySelector("button[type=submit]");
      setBusy(btn, true);
      try {
        const user = await Store.register(cap(ad), cap(soyad), cinsiyet, picked.value, f.tanitim.value.trim());
        Store.setSession(user.id);
        f.reset();
        listAvatars();
        toast(`Hoş geldin ${user.ad}! Yolcu kartın hazır.`);
        enterPlatform();
      } catch (err) {
        if (err.code === "EXISTS") showMsg(msg, "Bu isimle bir yolcu kartı zaten var. Giriş yapabilirsin.");
        else showMsg(msg, "Bağlantı sorunu oluştu, lütfen tekrar dene.");
        console.error(err);
      } finally {
        setBusy(btn, false);
      }
    });

    $("#form-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const msg = $("#login-msg");
      if (!f.ad.value.trim() || !f.soyad.value.trim()) return showMsg(msg, "Lütfen ad ve soyadını yaz.");
      const btn = f.querySelector("button[type=submit]");
      setBusy(btn, true);
      try {
        const user = await Store.login(cap(f.ad.value), cap(f.soyad.value));
        if (!user) return showMsg(msg, "Bu isimle kayıtlı yolcu bulunamadı. Önce kayıt olmalısın.");
        Store.setSession(user.id);
        f.reset();
        toast(`Tekrar hoş geldin ${user.ad}!`);
        enterPlatform();
      } catch (err) {
        showMsg(msg, "Bağlantı sorunu oluştu, lütfen tekrar dene.");
        console.error(err);
      } finally {
        setBusy(btn, false);
      }
    });
  }

  function setBusy(btn, busy) {
    btn.disabled = busy;
    btn.classList.toggle("busy", busy);
  }

  function showMsg(el, text) {
    el.textContent = text;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  function refreshAuthStats() {
    const n = Store.users().length;
    $("#stat-passengers").textContent = n;
    $("#ticket-no").textContent = String(n + 1).padStart(4, "0");
  }

  /* =======================================================
     2) PERON
     ======================================================= */
  /** Blender'da modellenen 3D metro (js/metro3d.js). Tarayıcı 3D çizemezse null döner, CSS ile çizilen tren kalır. */
  let metroReady;
  function loadMetro() {
    return (metroReady ||= (async () => {
      try {
        if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
        if (!window.Metro3D) return null;
        const metro = await Metro3D.create($("#metro3d"), { stops: STATIONS.map((s) => s.title), onLayout: placeDoors });
        $("#platform-train").innerHTML = '<div class="train-body"></div>' + '<div class="car-door"></div>'.repeat(9);
        $(".car-door").classList.add("main-door");
        $("#screen-platform").classList.add("has-3d");
        return metro;
      } catch (err) {
        console.warn("3D sahne açılamadı, düz çizim kullanılıyor.", err);
        $("#metro3d").innerHTML = "";
        return null;
      }
    })());
  }

  // Biletini dolduran yolcu beklemesin diye 3D sahne arka planda hazırlanır
  window.addEventListener("load", () => setTimeout(() => loadMetro().then((m) => m && loadCity()), 1200));

  /** Duraklar arasında camdan görünen gece Ankara'sı. 3D açılamazsa çizim manzara kalır. */
  let city = null;
  async function loadCity() {
    try {
      city = await Metro3D.createCity($("#wv-city"), STATIONS.length);
      $("#window-view").classList.add("has-city");
    } catch (err) {
      city = null;
      $("#wv-city").innerHTML = "";
      console.warn("3D manzara açılamadı, düz çizim kullanılıyor.", err);
    }
  }

  /** 3D kapıların ekrandaki yerine görünmez tıklama alanları koyar */
  function placeDoors({ doors, body }) {
    const put = (el, pts) => {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys);
      el.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(...xs) - x}px;height:${Math.max(...ys) - y}px;` +
        `clip-path:polygon(${pts.map((p) => `${p[0] - x}px ${p[1] - y}px`).join(",")})`;
    };
    const els = $$(".car-door", $("#platform-train"));
    if (els.length !== doors.length) return;
    els.forEach((el, i) => put(el, doors[i]));
    put($(".train-body"), body);
  }

  /** Giriş ekranından perona renkli geçişle gider. */
  async function enterPlatform() {
    await Tema.kapan();
    goPlatform();
    Tema.acil();
  }

  async function goPlatform() {
    const me = Store.current();
    if (!me) return showScreen("screen-auth");

    showScreen("screen-platform");
    const train = $("#platform-train");
    const btn = $("#btn-board");
    $("#btn-avatar").disabled = true;
    const status = $("#db-status");
    const announce = $("#platform-announce");

    train.className = "train";
    btn.disabled = true;
    status.textContent = "YAKLAŞIYOR";
    status.classList.add("blink");
    announce.textContent = `Sayın ${me.ad} ${me.soyad}, Algoritma Ekspresi peronumuza yaklaşmaktadır. Lütfen sarı çizginin gerisinde bekleyiniz.`;

    const [metro] = await Promise.all([
      Promise.race([loadMetro(), wait(8000).then(() => null)]),
      Store.refresh(),
    ]);
    metro?.reset();
    renderPassengers(me);

    await wait(T(500));
    train.classList.add("arriving");
    await (metro ? metro.arrive(T(3400)) : wait(T(2900)));
    metro?.doors(true, T(900));
    status.textContent = "PERONDA";
    status.classList.remove("blink");
    train.classList.add("doors-open");
    announce.textContent = "Kapılar açıldı. Matematikten Kodlamaya hattına hoş geldiniz.";
    btn.disabled = false;
    train.classList.add("boardable");
    $("#btn-avatar").disabled = false;
    btn.focus({ preventScroll: true });
  }

  function renderPassengers(me) {
    const wrap = $("#passengers");
    const others = Store.users().filter((u) => u.id !== me.id).slice(-8);
    const left = others.slice(0, Math.ceil(others.length / 2));
    const right = others.slice(Math.ceil(others.length / 2));

    const fig = (u, isMe) => `
      <div class="passenger ${isMe ? "me" : ""}" style="--delay:${(Math.random() * 1.5).toFixed(2)}s">
        ${isMe ? '<span class="you-tag">Sen</span>' : ""}
        ${passengerAvatar(u, isMe)}
        <span class="p-name">${esc(u.ad)} ${esc(u.soyad.charAt(0))}.</span>
      </div>`;

    wrap.innerHTML =
      `<div class="p-group">${left.map((u) => fig(u, false)).join("")}</div>` +
      fig(me, true) +
      `<div class="p-group">${right.map((u) => fig(u, false)).join("")}</div>`;

    const mine = $(".passenger.me .av3d", wrap);
    mine.classList.add("spin");
    makeTurnable(mine);
  }

  /** Perondaki "Profilimi Düzenle" penceresi */
  function initProfileDialog() {
    const dialog = $("#profile-dialog");
    const save = $("#profile-save");
    const msg = $("#profile-msg");
    const bio = $("#profile-bio");
    let picked;
    $("#btn-avatar").addEventListener("click", () => {
      const me = Store.current();
      if (!me) return;
      msg.textContent = "";
      bio.value = me.tanitim || "";
      picked = avatarPicker($("#dialog-avatar"), me.cinsiyet, avatarIndex(me));
      dialog.showModal();
    });
    $("#profile-cancel").addEventListener("click", () => dialog.close());
    save.addEventListener("click", async () => {
      setBusy(save, true);
      try {
        await Store.updateProfile(Store.current(), picked.value, bio.value.trim());
        renderPassengers(Store.current());
        dialog.close();
        toast("Profilin kaydedildi.");
      } catch (err) {
        showMsg(msg, "Bağlantı sorunu oluştu, lütfen tekrar dene.");
        console.error(err);
      } finally {
        setBusy(save, false);
      }
    });
  }

  /** Son duraktaki listede tıklanan yolcunun tanıtımını gösterir. */
  function showPassenger(id) {
    const u = Store.users().find((x) => x.id === id);
    if (!u) return;
    $("#passenger-avatar").innerHTML = passengerAvatar(u);
    $("#passenger-name").textContent = `${u.ad} ${u.soyad}`;
    $("#passenger-ticket").textContent = `Yolcu kartı #${u.ticket}`;
    const bio = $("#passenger-bio");
    bio.textContent = u.tanitim || "Bu yolcu henüz kendini tanıtmadı.";
    bio.classList.toggle("empty", !u.tanitim);
    $("#passenger-dialog").showModal();
  }

  /** Trene biner. door verilirse o kapıdan, verilmezse ön vagonun kapısından. */
  async function board(door) {
    const btn = $("#btn-board");
    const train = $("#platform-train");
    if (btn.disabled || !train.classList.contains("boardable")) return;
    btn.disabled = true;
    train.classList.remove("boardable");
    $("#btn-avatar").disabled = true;
    const me = $(".passenger.me");
    const announce = $("#platform-announce");

    // Avatar arkasını döner ve kapıya yürür
    const from = $(".av3d", me).getBoundingClientRect();
    const to = (door || $(".main-door", train)).getBoundingClientRect();
    me.style.setProperty("--bx", `${to.left + to.width / 2 - (from.left + from.width / 2)}px`);
    me.style.setProperty("--by", `${to.bottom - from.bottom}px`);
    const metro = $("#screen-platform").classList.contains("has-3d") ? await loadMetro() : null;
    if (metro) { // perspektif: kapıya yaklaşan yolcu, kapının boyuna göre küçülür
      me.style.setProperty("--bs", Math.min(1.1, (to.height * .8) / from.height).toFixed(3));
      me.style.transformOrigin = `50% ${from.bottom - me.getBoundingClientRect().top}px`;
    }
    $(".av3d", me).classList.remove("spin");
    setAvatarFrame($(".av3d", me), AVATAR_FRAMES / 2);
    me.classList.add("boarding");
    announce.textContent = "Yolcu trene bindi. Kapılar kapanıyor…";
    await wait(T(1100));
    train.classList.remove("doors-open");
    metro?.doors(false, T(650));
    await wait(T(700));
    $("#db-status").textContent = "KALKIYOR";
    train.classList.add("departing");
    await (metro ? metro.depart(T(2100)) : wait(T(1600)));
    startJourney();
  }

  /* =======================================================
     3) YOLCULUK
     ======================================================= */
  const state = { current: -1, moving: false };

  function startJourney() {
    const me = Store.current();
    if (!me) return logout();

    $("#uc-avatar").innerHTML = badgeAvatar(me);
    $("#uc-name").textContent = `${me.ad} ${me.soyad}`;
    $("#uc-role").textContent = `Yolcu kartı #${me.ticket} · ${me.cinsiyet === "kadin" ? "Kadın" : "Erkek"} yolcu`;

    buildLineMap();
    showScreen("screen-journey");

    state.current = -1;
    $("#station-content").innerHTML = "";
    $("#doors").classList.add("closed");
    positionTrain(-1, 0);
    travelTo(0);
  }

  function buildLineMap() {
    const me = Store.current();
    const visited = new Set(me?.visited || []);
    const ol = $("#lm-stations");
    const total = STATIONS.length; // + başlangıç noktası
    const origin = `
      <li class="lm-station origin" style="left:0%">
        <span class="lm-dot"></span>
        <span class="lm-label"><small>00</small>Sıfır Noktası</span>
      </li>`;
    ol.innerHTML =
      origin +
      STATIONS.map((s, i) => {
        const left = ((i + 1) / total) * 100;
        return `
        <li class="lm-station ${visited.has(s.id) ? "visited" : ""}" style="left:${left}%; --c:${s.color}">
          <button class="lm-btn" data-index="${i}" aria-label="${s.title} durağına git">
            <span class="lm-dot"><span class="lm-sym">${s.symbol}</span></span>
            <span class="lm-label"><small>${s.no}</small>${s.title}<em>${s.alias}</em></span>
          </button>
        </li>`;
      }).join("");

    $$(".lm-btn", ol).forEach((b) =>
      b.addEventListener("click", () => travelTo(Number(b.dataset.index)))
    );
  }

  function positionTrain(index, duration) {
    const pct = ((index + 1) / STATIONS.length) * 100;
    const train = $("#lm-train");
    const prog = $("#lm-progress");
    [train, prog].forEach((el) => (el.style.transitionDuration = duration + "ms"));
    train.style.left = pct + "%";
    prog.style.width = pct + "%";
  }

  function setLED(text) {
    const el = $("#led-text");
    el.classList.remove("scroll");
    el.textContent = text;
    void el.offsetWidth;
    if (el.scrollWidth > el.parentElement.clientWidth) el.classList.add("scroll");
  }

  async function travelTo(index) {
    if (state.moving || index === state.current || index < 0 || index >= STATIONS.length) return;
    state.moving = true;
    document.body.classList.add("is-moving");

    const target = STATIONS[index];
    const distance = Math.abs(index - state.current);
    // 3D manzara görülebilsin diye yolculuk biraz daha uzun sürer
    const duration = T(city ? Math.min(2600 + distance * 500, 5200) : Math.min(1500 + distance * 650, 4800));

    $$(".lm-station").forEach((li) => li.classList.remove("active", "target"));
    $$(".lm-station")[index + 1].classList.add("target");
    const map = $(".line-map");
    if (map.scrollWidth > map.clientWidth) {
      const li = $$(".lm-station")[index + 1];
      const x = li.offsetLeft + 40 - map.clientWidth / 2;
      map.scrollTo({ left: Math.max(0, x), behavior: reduceMotion ? "auto" : "smooth" });
    }

    // 1. Kapılar kapanır
    const doors = $("#doors");
    const stage = $("#stage");
    setLED("Kapılar kapanıyor, lütfen kapılardan uzak durunuz…");
    doors.classList.add("closed");
    await wait(T(650));

    // 2. Pencere manzarası & hareket
    $("#station-content").innerHTML = "";
    stage.style.setProperty("--accent", target.color);
    $("#wv-next").textContent = `${target.title} · ${target.alias}`;
    $("#wv-eta").textContent = `${distance} durak · ${(duration / 1000).toFixed(1)} sn`;
    const wv = $("#window-view");
    city?.travel(state.current, index, duration + T(500));
    wv.classList.add("visible", "moving");
    setLED(`Sonraki durak: ${target.title} — ${target.alias}  •  Matematikten Kodlamaya hattı  •  Next stop: ${target.title}`);
    positionTrain(index, duration);

    await wait(Math.max(duration - T(900), 200));
    wv.classList.remove("moving");
    wv.classList.add("braking");
    await wait(T(900));

    // 3. Varış
    wv.classList.remove("visible", "braking");
    state.current = index;
    markVisited(target.id);
    renderStation(index);
    setLED(`${target.title} istasyonu. Kapılar açılıyor, iyi yolculuklar dileriz.`);
    $$(".lm-station")[index + 1].classList.remove("target");
    $$(".lm-station")[index + 1].classList.add("active", "visited");

    await wait(T(350));
    doors.classList.remove("closed");
    document.body.classList.remove("is-moving");
    state.moving = false;

    const top = $("#stage").getBoundingClientRect().top + window.scrollY - 12;
    if (window.scrollY > top) window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function markVisited(id) {
    const me = Store.current();
    if (!me) return;
    const v = new Set(me.visited || []);
    v.add(id);
    Store.update(me.id, { visited: [...v] });
  }

  /* ---------------- İstasyon içerikleri ---------------- */
  function stationHeader(s) {
    return `
      <div class="st-header reveal" style="--d:0">
        <div class="st-sign" style="--c:${s.color}">
          <span class="st-no">${s.no}</span>
          <span class="st-sym">${s.symbol}</span>
        </div>
        <div>
          <p class="eyebrow">${s.alias}</p>
          <h2>${s.title}</h2>
        </div>
      </div>`;
  }

  function stationFooter(index) {
    const prev = STATIONS[index - 1];
    const next = STATIONS[index + 1];
    return `
      <div class="st-footer reveal" style="--d:8">
        ${prev ? `<button class="btn ghost" data-go="${index - 1}">← ${prev.title}</button>` : "<span></span>"}
        ${next
          ? `<button class="btn primary" data-go="${index + 1}">Sonraki durak: ${next.title} <span class="arrow">→</span></button>`
          : `<button class="btn primary" data-go="0">Hattı baştan başla <span class="arrow">↺</span></button>`}
      </div>`;
  }

  const renderers = {
    hakkimda() {
      const a = CONTENT.about;
      return `
        <div class="about-grid">
          <figure class="photo-card reveal" style="--d:1">
            <img src="assets/deniz.jpg" alt="Nahit Boran, İstanbul Boğazı manzarası önünde" loading="lazy">
            <figcaption>
              <strong>${esc(OWNER.name)}</strong>
              <span>Matematik → Bilgisayar Programcılığı</span>
            </figcaption>
            <span class="photo-stamp mono">İSTANBUL · BOĞAZ</span>
          </figure>
          <div class="about-text">
            <p class="lead reveal" style="--d:2">${esc(a.intro)}</p>
            ${a.paragraphs.map((p, i) => `<p class="reveal" style="--d:${3 + i}">${esc(p)}</p>`).join("")}
            <div class="chips reveal" style="--d:5">
              <span class="chips-title">İlgi alanları</span>
              ${a.interests.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}
            </div>
          </div>
        </div>
        <div class="timeline reveal" style="--d:6">
          <div class="tl-rail"></div>
          ${a.timeline.map((t, i) => `
            <div class="tl-item" style="--i:${i}">
              <span class="tl-dot"></span>
              <small class="mono">${esc(t.year)}</small>
              <strong>${esc(t.title)}</strong>
              <p>${esc(t.text)}</p>
            </div>`).join("")}
        </div>`;
    },

    projeler() {
      return `
        <p class="lead reveal" style="--d:1">Atölyede şu an üzerinde çalıştığım üç proje var: biri sahada, biri teoride, biri hikâyede.</p>
        <div class="project-grid">
          ${CONTENT.projects.map((p, i) => `
            <${p.url ? `a href="${esc(p.url)}" target="_blank" rel="noopener"` : "article"} class="project-card reveal tilt" style="--d:${2 + i}">
              <div class="pc-top">
                <span class="pc-icon">${p.icon}</span>
                <span class="pc-tag ${p.status}">${esc(p.tag)}</span>
              </div>
              <h3>${esc(p.title)}</h3>
              <p>${esc(p.text)}</p>
              <div class="pc-stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
              ${p.url ? '<span class="pc-link">Siteye git ↗</span>' : ""}
              <span class="pc-glow"></span>
            </${p.url ? "a" : "article"}>`).join("")}
        </div>`;
    },

    yetenekler() {
      const s = CONTENT.skills;
      const group = (title, icon, items, cls) => `
        <div class="skill-group ${cls} reveal tilt" style="--d:${{ lang: 2, code: 3, web: 4 }[cls]}">
          <div class="sg-head"><span class="sg-icon">${icon}</span><h3>${title}</h3></div>
          <ul>
            ${items.map((it, i) => `
              <li style="--i:${i}">
                <span class="sk-name">${it.flag ? `<b class="flag mono">${it.flag}</b>` : ""}${esc(it.name)}</span>
                <span class="sk-note">${esc(it.level || it.note)}</span>
              </li>`).join("")}
          </ul>
        </div>`;
      return `
        <p class="lead reveal" style="--d:1">Bir fonksiyon gibi: girdiler diller, çıktılar projeler.</p>
        <div class="skills-grid">
          ${group("Konuşulan Diller", "🌍", s.languages, "lang")}
          ${group("Programlama Dilleri", "{ }", s.code, "code")}
          ${group("Web Araçları", "&lt;/&gt;", s.web, "web")}
        </div>
        <div class="terminal reveal" style="--d:6">
          <div class="term-bar"><i></i><i></i><i></i><span class="mono">boran@ekspres: ~/yetenekler</span></div>
          <pre class="mono"><code id="term-code"></code><span class="caret">▍</span></pre>
        </div>`;
    },

    iletisim() {
      return `
        <p class="lead reveal" style="--d:1">Sinyal kulesindesin. Bir proje, iş birliği ya da sadece bir merhaba için hat her zaman açık.</p>
        <div class="contact-grid">
          <div class="contact-card reveal tilt" style="--d:2">
            <span class="cc-icon">✉</span>
            <small>E-posta</small>
            <a href="mailto:${OWNER.email}" class="cc-value">${OWNER.email}</a>
            <div class="cc-actions">
              <button class="btn ghost sm" data-copy="${OWNER.email}">Kopyala</button>
              <a class="btn primary sm" href="mailto:${OWNER.email}">E-posta gönder</a>
            </div>
          </div>
          <div class="contact-card reveal tilt" style="--d:3">
            <span class="cc-icon gh">
              <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
            </span>
            <small>GitHub</small>
            <a href="${OWNER.github}" target="_blank" rel="noopener" class="cc-value">github.com/${OWNER.githubUser}</a>
            <div class="cc-actions">
              <a class="btn primary sm" href="${OWNER.github}" target="_blank" rel="noopener">Profili aç ↗</a>
            </div>
          </div>
        </div>
        <form class="message-form reveal" style="--d:4" id="msg-form">
          <div class="mf-head">
            <h3>Hızlı mesaj</h3>
            <small>Butona bastığında e-posta uygulaman hazır mesajla açılır.</small>
          </div>
          <div class="field-row">
            <label class="field"><span>Konu</span><input name="konu" maxlength="80" placeholder="Merhaba Boran" required></label>
          </div>
          <label class="field"><span>Mesaj</span><textarea name="mesaj" rows="4" maxlength="1500" placeholder="Mesajını yaz…" required></textarea></label>
          <button class="btn primary" type="submit">Mesajı hazırla <span class="arrow">→</span></button>
        </form>`;
    },

    ornek() {
      const p = CONTENT.pitchlab;
      return `
        <div class="pitch-grid">
          <div class="pitch-text">
            <span class="badge-live reveal" style="--d:1"><i></i>ÖRNEK PROJE</span>
            <h3 class="pitch-title reveal" style="--d:2">${p.title}<span>${esc(p.subtitle)}</span></h3>
            <p class="reveal" style="--d:3">${esc(p.text)}</p>
            <div class="pitch-stats reveal" style="--d:4">
              ${p.stats.map((s) => `<div><strong class="count" data-to="${s.value}">0</strong><span>${s.label}</span></div>`).join("")}
            </div>
          </div>
          <div class="browser reveal" style="--d:3">
            <div class="br-bar"><i></i><i></i><i></i><span class="br-url mono">pitchlab · ana sayfa</span></div>
            <${p.url ? `a href="${esc(p.url)}" target="_blank" rel="noopener" title="PitchLab sitesini aç"` : "div"} class="br-screen"><img src="assets/pitchlab.jpg" alt="PitchLab web sitesinin ana sayfa ekran görüntüsü" loading="lazy"></${p.url ? "a" : "div"}>
          </div>
        </div>
        <div class="modes">
          ${p.modes.map((m, i) => `
            <div class="mode reveal tilt" style="--d:${5 + i * 0.5}">
              <span class="mono">${m.code}</span>
              <strong>${esc(m.name)}</strong>
              <p>${esc(m.text)}</p>
            </div>`).join("")}
        </div>`;
    },

    son() {
      const me = Store.current();
      const users = Store.users();
      const visited = new Set(me?.visited || []);
      const done = STATIONS.filter((s) => visited.has(s.id)).length;
      return `
        <div class="finale">
          <div class="finale-photo reveal" style="--d:1">
            <img src="assets/park.jpg" alt="Nahit Boran parkta" loading="lazy">
            <div class="finale-overlay">
              <p class="eyebrow">Son Durak · Park Terminali</p>
              <h3>Teşekkürler${me ? ", " + esc(me.ad) : ""}.</h3>
              <p>Matematikten kodlamaya uzanan bu hattın sonuna geldin. Yolculuk burada bitiyor ama hat hâlâ inşa ediliyor; yeni duraklar yakında.</p>
            </div>
          </div>
          <div class="finale-side">
            <div class="journey-card reveal" style="--d:2">
              <small class="mono">YOLCULUK ÖZETİ</small>
              <div class="jc-row"><span>Gezilen durak</span><strong>${done} / ${STATIONS.length}</strong></div>
              <div class="jc-bar"><i style="width:${(done / STATIONS.length) * 100}%"></i></div>
              <div class="jc-row"><span>Yolcu kartı</span><strong>#${me ? me.ticket : "—"}</strong></div>
              <div class="jc-row"><span>Hat</span><strong>M∫ · Matematikten Kodlamaya</strong></div>
            </div>
            <div class="community reveal" style="--d:3">
              <div class="cm-head">
                <h3>Hattın Yolcuları</h3>
                <span class="mono">${users.length} yolcu</span>
              </div>
              <ul class="cm-list">
                ${[...users].reverse().map((u) => `
                  <li class="${me && u.id === me.id ? "me" : ""}">
                    <button type="button" class="cm-btn" data-passenger="${esc(u.id)}">
                      <span class="cm-av">${badgeAvatar(u)}</span>
                      <span>${esc(u.ad)} ${esc(u.soyad)}</span>
                      <small>${u.tanitim ? "Tanıtımı oku →" : u.cinsiyet === "kadin" ? "Kadın" : "Erkek"}</small>
                    </button>
                  </li>`).join("")}
              </ul>
            </div>
          </div>
        </div>`;
    }
  };

  function renderStation(index) {
    const s = STATIONS[index];
    const box = $("#station-content");
    box.dataset.station = s.id;
    box.style.setProperty("--accent", s.color);
    box.innerHTML = `
      <div class="st-inner">
        ${stationHeader(s)}
        <div class="st-body">${renderers[s.id]()}</div>
        ${stationFooter(index)}
      </div>`;

    $$("[data-go]", box).forEach((b) => b.addEventListener("click", () => travelTo(Number(b.dataset.go))));
    $$("[data-copy]", box).forEach((b) =>
      b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); toast("E-posta adresi kopyalandı."); }
        catch { toast(b.dataset.copy); }
      })
    );

    $$("[data-passenger]", box).forEach((b) => b.addEventListener("click", () => showPassenger(b.dataset.passenger)));

    const form = $("#msg-form", box);
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const me = Store.current();
        const sign = me ? `\n\n— ${me.ad} ${me.soyad} (Algoritma Ekspresi yolcusu)` : "";
        const url = `mailto:${OWNER.email}?subject=${encodeURIComponent(form.konu.value)}&body=${encodeURIComponent(form.mesaj.value + sign)}`;
        window.location.href = url;
        toast("E-posta uygulaman açılıyor…");
      });
    }

    if (s.id === "ornek") $$(".count", box).forEach(countUp);
    if (s.id === "yetenekler") typeTerminal();
    attachTilt(box);
  }

  function countUp(el) {
    const to = Number(el.dataset.to);
    const dur = T(1600);
    const start = performance.now() + T(500);
    const fmt = new Intl.NumberFormat("tr-TR");
    const step = (now) => {
      const p = Math.min(Math.max((now - start) / dur, 0), 1);
      el.textContent = fmt.format(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async function typeTerminal() {
    const el = $("#term-code");
    if (!el) return;
    const s = CONTENT.skills;
    const lines = [
      "$ ekspres --yetenekler",
      `> diller      : ${s.languages.map((l) => l.name).join(", ")}`,
      `> kodlama     : ${s.code.map((l) => l.name).join(", ")}`,
      `> web         : ${s.web.map((l) => l.name).join(", ")}`,
      `> deneyim     : ${s.highlight}`,
      "✓ Tüm sistemler çalışıyor. Sonraki durak hazır."
    ];
    // Satırlar kod editöründeki gibi renklendirilir
    const parts = lines.flatMap((line, i) => {
      const end = i < lines.length - 1 ? "\n" : "";
      const m = line.match(/^(> .*?: )(.*)$/);
      if (m) return [["term-key", m[1]], ["term-val", m[2] + end]];
      return [[line.startsWith("$") ? "term-cmd" : "term-ok", line + end]];
    });
    const holder = $("#station-content").dataset.station;
    await wait(T(900));
    for (const [cls, text] of parts) {
      const span = document.createElement("span");
      span.className = cls;
      el.append(span);
      if (reduceMotion) { span.textContent = text; continue; }
      for (let i = 1; i <= text.length; i++) {
        if ($("#station-content").dataset.station !== holder || !document.body.contains(el)) return;
        span.textContent = text.slice(0, i);
        await wait(text[i - 1] === "\n" ? 140 : 12);
      }
    }
  }

  /* Kartlara hafif 3B eğim efekti */
  function attachTilt(root) {
    if (reduceMotion || window.matchMedia("(hover: none)").matches) return;
    $$(".tilt", root).forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
        card.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
        card.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%");
        card.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ---------------- Çıkış ---------------- */
  function logout() {
    Store.setSession(null);
    state.current = -1;
    state.moving = false;
    document.body.classList.remove("is-moving");
    refreshAuthStats();
    showScreen("screen-auth");
    toast("İyi yolculuklar! Yine bekleriz.");
  }

  /* ---------------- Klavye ---------------- */
  document.addEventListener("keydown", (e) => {
    if (!$("#screen-journey").classList.contains("active")) return;
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    if (e.key === "ArrowRight") travelTo(state.current + 1);
    if (e.key === "ArrowLeft") travelTo(state.current - 1);
  });

  /* Renk denemesi çubuğu için (js/onizleme.js) */
  window.Ekspres = {
    giris: logout,
    anasayfa() {
      if (!Store.current()) {
        Store.upsertLocal({ id: "deneme", ad: "Deneme", soyad: "Yolcu", cinsiyet: "erkek", avatar: 0, tanitim: "", ticket: "0000", createdAt: new Date().toISOString() });
        Store.setSession("deneme");
      }
      startJourney();
    }
  };

  /* ---------------- Başlat ---------------- */
  initAuth();
  initProfileDialog();
  $("#passenger-close").addEventListener("click", () => $("#passenger-dialog").close());
  $("#btn-board").addEventListener("click", () => board());
  $("#platform-train").addEventListener("click", (e) => board(e.target.closest(".car-door")));
  $("#btn-logout").addEventListener("click", logout);
  (async () => {
    await Store.refresh();
    refreshAuthStats();
    if (Store.current()) goPlatform();
  })();
})();
