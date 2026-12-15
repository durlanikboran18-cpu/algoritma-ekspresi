# Algoritma Ekspresi · Matematikten Kodlamaya

Tren temalı, interaktif portföy sitesi.

## Çalıştırma
`index.html` dosyasını çift tıklayıp tarayıcıda açman yeterli. Kurulum gerekmez.
(İsteğe bağlı yerel sunucu: klasörde `python -m http.server` çalıştırıp http://localhost:8000 adresini aç.)

## Klasör yapısı
- `index.html` – sayfa iskeleti (giriş/kayıt, peron, yolculuk ekranları)
- `css/style.css` – tüm tasarım ve animasyonlar
- `js/data.js` – portföy metinleri (Hakkımda, Projeler, Yetenekler, İletişim, PitchLab). İçeriği değiştirmek için yalnızca bu dosyayı düzenle.
- `js/avatar.js` – erkek / kadın yolcu avatarları (SVG)
- `js/app.js` – kayıt/giriş, tren animasyonları, duraklar arası yolculuk
- `assets/` – deniz (Hakkımda), park (Son Durak) ve PitchLab görselleri

## Akış
1. Ad, soyad ve cinsiyet ile kayıt ol (ya da ad + soyad ile giriş yap).
2. Perondaki yolcular arasında bekle; tren gelir, kapılar açılır, "Trene Bin".
3. Hat haritasından istediğin durağı seç: Hakkımda → Projeler → Yetenekler → İletişim → Örnek Proje (PitchLab) → Son Durak.
4. Klavyede ← / → ok tuşlarıyla da duraklar arasında gezebilirsin.

## Not
Kullanıcılar tarayıcının `localStorage` alanında tutulur; yani topluluk listesi her tarayıcıda ayrıdır.
Tüm ziyaretçilerin ortak bir toplulukta görünmesi için bir sunucu/veritabanı (ör. Firebase, Supabase) bağlanması gerekir.
