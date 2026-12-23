/* Yalnızca renk denemesi içindir: alttaki çubukla temalar ve ekranlar arasında geçilir. Yayında bu dosya çıkarılır. */
(() => {
  const TEMALAR = [
    ["gunbatimi", "Gün Batımı", ["#3a86ff", "#8338ec", "#ff006e", "#fb5607", "#ffbe0b"]],
    ["neon", "Neon Tünel", ["#120b1a", "#3a0ca3", "#f72585", "#4cc9f0", "#f9c74f"]],
    ["harita", "Metro Haritası", ["#2d1b69", "#ff70a6", "#ffd670", "#70d6ff", "#b8f2e6"]],
    ["cam", "Buzlu Cam", ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"]],
    ["", "Şu anki", ["#5a2f25", "#304c53", "#afe0e7", "#ddad9c", "#bc6c50"]]
  ];
  const bar = document.createElement("div");
  bar.className = "onizleme";
  bar.innerHTML = `
    <div role="group" aria-label="Renk teması">${TEMALAR.map(([id, ad, r], i) => `
      <button type="button" data-t="${id}"><span>${r.map((c) => `<i style="background:${c}"></i>`).join("")}</span>${i + 1}. ${ad}</button>`).join("")}</div>
    <div role="group" aria-label="Ekran"><button type="button" data-e="giris">Giriş ekranı</button><button type="button" data-e="ana">Anasayfa</button></div>`;
  document.body.append(bar);
  const css = document.createElement("style");
  css.textContent = `
    .onizleme{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:80;display:flex;gap:10px;max-width:calc(100vw - 16px);overflow-x:auto;padding:7px;border-radius:16px;background:rgba(10,10,14,.92);border:1px solid rgba(255,255,255,.25)}
    .onizleme>div{display:flex;gap:5px}.onizleme>div+div{border-left:1px solid rgba(255,255,255,.25);padding-left:10px}
    .onizleme button{flex:none;min-height:44px;padding:5px 12px;border:0;border-radius:10px;background:none;color:#fff;font:600 13px/1.3 var(--font);cursor:pointer;white-space:nowrap}
    .onizleme button:hover{background:rgba(255,255,255,.12)}.onizleme button[aria-pressed=true]{background:#fff;color:#111}
    .onizleme button:focus-visible{outline:2px solid #fff;outline-offset:-4px}
    .onizleme span{display:flex;margin-bottom:4px;border-radius:4px;overflow:hidden}.onizleme i{flex:1;height:9px;min-width:14px}
    .auth-wrap,#screen-journey{padding-bottom:100px!important}.platform-ui{padding-bottom:92px!important}`;
  document.head.append(css);
  const sec = (id) => {
    Tema.sec(id);
    bar.querySelectorAll("[data-t]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === id));
    try { localStorage.setItem("ae_tema", id); } catch {}
  };
  const ekran = () => {
    const ana = document.getElementById("screen-journey").classList.contains("active");
    const giris = document.getElementById("screen-auth").classList.contains("active");
    bar.querySelector("[data-e=ana]").setAttribute("aria-pressed", ana);
    bar.querySelector("[data-e=giris]").setAttribute("aria-pressed", giris);
  };
  document.querySelectorAll(".screen").forEach((s) => new MutationObserver(ekran).observe(s, { attributeFilter: ["class"] }));
  bar.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if ("t" in b.dataset) return sec(b.dataset.t);
    if (b.getAttribute("aria-pressed") === "true") return;
    await Tema.kapan();
    b.dataset.e === "ana" ? Ekspres.anasayfa() : Ekspres.giris();
    Tema.acil();
  });
  let ilk = "gunbatimi";
  try { ilk = localStorage.getItem("ae_tema") ?? ilk; } catch {}
  sec(ilk);
  ekran();
})();
