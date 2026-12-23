/* ==========================================================
   3D yolcu avatarları
   Modeller Blender'da yapıldı (blender/avatar.py, avatarlar.blend).
   Her cinsiyet için 4 görünüm var; hangisinin çıkacağını isim belirler.
     assets/avatar/<cinsiyet><n>-360.webp    24 karelik 360° dönüş
     assets/avatar/<cinsiyet><n>-on.webp     önden duruş
     assets/avatar/<cinsiyet><n>-portre.webp yuvarlak profil resmi
   ========================================================== */

const AVATAR_LOOKS = 4;
const AVATAR_FRAMES = 24;

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function avatarFile(gender, seed, kind) {
  const g = gender === "kadin" ? "kadin" : "erkek";
  return `assets/avatar/${g}${hashString(seed) % AVATAR_LOOKS}-${kind}.webp`;
}

/** Tam boy 3D yolcu. turnable: 360° dönebilen sürüm. */
function passengerAvatar(gender, seed = "yolcu", turnable = false) {
  const file = avatarFile(gender, seed, turnable ? "360" : "on");
  return `<span class="av3d ${turnable ? "" : "still"}" style="background-image:url('${file}')"></span>`;
}

/** Yuvarlak profil resmi (üst çubuk, listeler için). */
function badgeAvatar(gender, seed = "yolcu") {
  return `<img src="${avatarFile(gender, seed, "portre")}" alt="" width="96" height="96">`;
}

function setAvatarFrame(el, frame) {
  el.style.setProperty("--f", ((Math.round(frame) % AVATAR_FRAMES) + AVATAR_FRAMES) % AVATAR_FRAMES);
}

/** Avatarı fareyle ya da parmakla sürükleyerek döndürmeyi sağlar. */
function makeTurnable(el) {
  let startX = null, base = 0, frame = 0;
  el.addEventListener("pointerdown", (e) => {
    startX = e.clientX;
    base = frame;
    el.classList.remove("spin");
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (startX === null) return;
    frame = base + (e.clientX - startX) / 8;
    setAvatarFrame(el, frame);
  });
  ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { startX = null; }));
}
