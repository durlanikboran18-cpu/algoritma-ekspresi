/* ==========================================================
   3D yolcu avatarları
   Modeller Blender'da yapıldı (blender/avatar.py, avatarlar.blend).
   Her cinsiyet için 12 görünüm var. Yolcu kendisi seçer; seçmemişse
   isme göre bir tane gösterilir.
     assets/avatar/<cinsiyet><n>-360.webp    24 karelik 360° dönüş
     assets/avatar/<cinsiyet><n>-on.webp     önden duruş
     assets/avatar/<cinsiyet><n>-portre.webp yuvarlak profil resmi
   ========================================================== */

const AVATAR_LOOKS = 12;
const AVATAR_FRAMES = 24;

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function avatarFile(gender, index, kind) {
  return `assets/avatar/${gender === "kadin" ? "kadin" : "erkek"}${index}-${kind}.webp`;
}

/** Yolcunun avatar numarası: seçtiği ya da ismine göre belirlenen. */
function avatarIndex(user) {
  return Number.isInteger(user.avatar) ? user.avatar : hashString(user.ad + user.soyad) % AVATAR_LOOKS;
}

/** Tam boy 3D yolcu. turnable: 360° dönebilen sürüm. */
function passengerAvatar(user, turnable = false) {
  const file = avatarFile(user.cinsiyet, avatarIndex(user), turnable ? "360" : "on");
  return `<span class="av3d ${turnable ? "" : "still"}" style="background-image:url('${file}')"></span>`;
}

/** Yuvarlak profil resmi (üst çubuk, listeler için). */
function badgeAvatar(user) {
  return `<img src="${avatarFile(user.cinsiyet, avatarIndex(user), "portre")}" alt="" width="96" height="96">`;
}

/**
 * Avatar seçici: solda dönen büyük önizleme, sağda seçenekler.
 * @returns {{value: number}} seçili avatar numarası
 */
function avatarPicker(box, gender, selected = 0) {
  const state = { value: selected };
  box.innerHTML = `
    <div class="ap-preview" title="Sürükleyerek döndür"></div>
    <div class="ap-grid" role="group" aria-label="Avatar seç">
      ${Array.from({ length: AVATAR_LOOKS }, (_, i) => `
        <button type="button" class="ap-item" data-avatar="${i}" aria-label="Avatar ${i + 1}">
          ${badgeAvatar({ cinsiyet: gender, avatar: i })}
        </button>`).join("")}
    </div>`;
  const items = [...box.querySelectorAll(".ap-item")];
  const show = () => {
    items.forEach((b, i) => b.setAttribute("aria-pressed", i === state.value));
    const preview = box.querySelector(".ap-preview");
    preview.innerHTML = passengerAvatar({ cinsiyet: gender, avatar: state.value }, true);
    preview.firstElementChild.classList.add("spin");
    makeTurnable(preview.firstElementChild);
  };
  items.forEach((b, i) => b.addEventListener("click", () => { state.value = i; show(); }));
  show();
  return state;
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
