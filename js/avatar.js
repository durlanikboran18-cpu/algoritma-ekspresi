/* ==========================================================
   Yolcu avatarları (SVG) – cinsiyete göre erkek / kadın figürü
   ========================================================== */

const AVATAR_PALETTE = [
  "#38bdf8", "#818cf8", "#34d399", "#f5b544",
  "#f472b6", "#22d3ee", "#a78bfa", "#fb923c"
];
const SKIN_TONES = ["#f1c7a5", "#e0ac86", "#c68863", "#f6d3b8"];
const HAIR_TONES = ["#1f1a17", "#3b2a20", "#5a3d2b", "#2a2420"];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

/**
 * Tam boy yolcu figürü (peron için).
 * @param {"erkek"|"kadin"} gender
 * @param {string} seed  renk seçimi için isim
 */
function passengerSVG(gender, seed = "yolcu") {
  const h = hashString(seed);
  const shirt = AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  const skin = SKIN_TONES[(h >> 3) % SKIN_TONES.length];
  const hair = HAIR_TONES[(h >> 5) % HAIR_TONES.length];
  const female = gender === "kadin";

  const hairBack = female
    ? `<path d="M14 27 Q13 54 22 58 L38 58 Q47 54 46 27 Z" fill="${hair}"/>`
    : "";
  const hairFront = female
    ? `<path d="M16 28 Q15 8 30 8 Q45 8 44 28 Q41 15 30 15 Q21 15 16 28 Z" fill="${hair}"/>`
    : `<path d="M17 25 Q16 9 30 9 Q44 9 43 25 Q40 16 33 17 Q26 13 21 18 Q18 20 17 25 Z" fill="${hair}"/>`;
  const body = female
    ? `<path d="M19 44 Q30 40 41 44 L49 92 Q30 97 11 92 Z" fill="${shirt}"/>
       <path d="M24 44 Q30 50 36 44" stroke="rgba(255,255,255,.35)" stroke-width="2" fill="none"/>`
    : `<rect x="14" y="43" width="32" height="46" rx="11" fill="${shirt}"/>
       <path d="M24 44 L30 52 L36 44" stroke="rgba(255,255,255,.35)" stroke-width="2" fill="none"/>`;
  const legs = female
    ? `<rect x="21" y="90" width="6" height="26" rx="3" fill="${skin}"/>
       <rect x="33" y="90" width="6" height="26" rx="3" fill="${skin}"/>
       <rect x="19" y="113" width="10" height="5" rx="2.5" fill="#0f172a"/>
       <rect x="31" y="113" width="10" height="5" rx="2.5" fill="#0f172a"/>`
    : `<rect x="19" y="84" width="9" height="32" rx="4" fill="#1e293b"/>
       <rect x="32" y="84" width="9" height="32" rx="4" fill="#1e293b"/>
       <rect x="17" y="113" width="12" height="5" rx="2.5" fill="#0b1220"/>
       <rect x="31" y="113" width="12" height="5" rx="2.5" fill="#0b1220"/>`;

  return `
  <svg viewBox="0 0 60 120" xmlns="http://www.w3.org/2000/svg" class="passenger-svg">
    <ellipse cx="30" cy="118" rx="18" ry="2.5" fill="rgba(0,0,0,.35)"/>
    ${hairBack}
    ${legs}
    ${body}
    <rect x="9" y="47" width="7" height="30" rx="3.5" fill="${shirt}" opacity=".9"/>
    <rect x="44" y="47" width="7" height="30" rx="3.5" fill="${shirt}" opacity=".9"/>
    <circle cx="12.5" cy="79" r="3.5" fill="${skin}"/>
    <circle cx="47.5" cy="79" r="3.5" fill="${skin}"/>
    <rect x="26" y="36" width="8" height="8" rx="3" fill="${skin}"/>
    <circle cx="30" cy="27" r="13" fill="${skin}"/>
    ${hairFront}
    <circle cx="25.5" cy="28" r="1.4" fill="#1e293b"/>
    <circle cx="34.5" cy="28" r="1.4" fill="#1e293b"/>
    <path d="M26 33 Q30 36 34 33" stroke="#9a5b46" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/** Yuvarlak profil rozeti (üst çubuk, listeler için). */
function badgeSVG(gender, seed = "yolcu") {
  const h = hashString(seed);
  const shirt = AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  const skin = SKIN_TONES[(h >> 3) % SKIN_TONES.length];
  const hair = HAIR_TONES[(h >> 5) % HAIR_TONES.length];
  const female = gender === "kadin";
  const hairBack = female
    ? `<path d="M10 24 Q9 46 16 50 L32 50 Q39 46 38 24 Z" fill="${hair}"/>` : "";
  const hairFront = female
    ? `<path d="M12 24 Q12 7 24 7 Q36 7 36 24 Q33 13 24 13 Q15 13 12 24 Z" fill="${hair}"/>`
    : `<path d="M13 21 Q12 7 24 7 Q36 7 35 21 Q32 13 27 14 Q21 10 17 15 Q14 17 13 21 Z" fill="${hair}"/>`;
  return `
  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <rect width="48" height="48" fill="#0f1a2b"/>
    ${hairBack}
    <path d="M6 48 Q8 34 24 33 Q40 34 42 48 Z" fill="${shirt}"/>
    <circle cx="24" cy="22" r="10.5" fill="${skin}"/>
    ${hairFront}
    <circle cx="20.5" cy="23" r="1.1" fill="#1e293b"/>
    <circle cx="27.5" cy="23" r="1.1" fill="#1e293b"/>
  </svg>`;
}
