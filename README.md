# Algoritma Ekspresi · Matematikten Kodlamaya

Tren temalı, interaktif portföy sitesi.

## Çalıştırma
`index.html` dosyasını çift tıklayıp tarayıcıda açman yeterli. Kurulum gerekmez.
(İsteğe bağlı yerel sunucu: klasörde `python -m http.server` çalıştırıp http://localhost:8000 adresini aç.)

## Klasör yapısı
- `index.html` – sayfa iskeleti (giriş/kayıt, peron, yolculuk ekranları)
- `css/style.css` – tüm tasarım ve animasyonlar
- `js/data.js` – portföy metinleri (Hakkımda, Projeler, Yetenekler, İletişim, PitchLab). İçeriği değiştirmek için yalnızca bu dosyayı düzenle.
- `js/avatar.js` – 3D erkek / kadın yolcu avatarlarını gösterir ve döndürür
- `assets/avatar/` – Blender'dan alınan avatar görüntüleri (360° dönüş, ön duruş, portre)
- `blender/` – avatarların Blender dosyası (`avatarlar.blend`), modelleri üreten `avatar.py` ve `.glb` modelleri
- `js/metro3d.js`, `assets/metro/model.js` – perondaki 3D metro (three.js). Elle düzenlenmez; kaynağı `kaynak/metro3d.js` ve `blender/metro.py`, derlemesi `kaynak/derle.sh`. Tarayıcı 3D çizemezse düz çizim tren görünür.
- `assets/metro/ankara.js` – duraklar arasında camdan görünen 3D gece Ankara'sı (Kocatepe Camii, Atakule); kaynağı `blender/ankara.py` ve `kaynak/ankara3d.js`
- `blender/metro.blend`, `metro.glb` – metro ve peronun Blender modeli
- `js/app.js` – kayıt/giriş, tren animasyonları, duraklar arası yolculuk
- `assets/` – deniz (Hakkımda), park (Son Durak) ve PitchLab görselleri

## Akış
1. Ad, soyad, cinsiyet ve 12 avatardan biriyle kayıt ol (ya da ad + soyad ile giriş yap).
2. Perondaki yolcular arasında bekle; tren gelir, kapılar açılır, "Trene Bin" ya da trenin kapısına tıkla.
3. Hat haritasından istediğin durağı seç: Hakkımda → Projeler → Yetenekler → İletişim → Örnek Proje (PitchLab) → Son Durak.
4. Klavyede ← / → ok tuşlarıyla da duraklar arasında gezebilirsin.

## Veritabanı (Supabase)
Kayıt olan ve giriş yapan herkes Supabase veritabanında tutulur.
1. supabase.com'da ücretsiz bir proje aç.
2. SQL Editor'de önce `supabase/kurulum.sql`, sonra `supabase/avatar-secimi.sql` ve `supabase/tanitim.sql` dosyalarının içeriğini çalıştır.
3. Project Settings → API sayfasındaki **Project URL** ve **anon public** anahtarını `js/config.js` içine yaz.

Kimlerin girdiğini görmek için Supabase panelinde **Table Editor**'den
`yolcular` (kayıt olanlar, son giriş, giriş sayısı) ve `girisler` (her giriş bir satır) tablolarına bak,
ya da SQL Editor'de `select * from giris_raporu;` çalıştır.

`js/config.js` boş bırakılırsa site eskisi gibi kayıtları yalnızca ziyaretçinin tarayıcısında tutar.

## Kaynaklar
- Tasarım düzenlemesinde Damir Sokolovsky'nin ([@heydamir](https://x.com/heydamir)) [unslop](https://github.com/heydamir/unslop) rehberi kullanıldı ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- Simgeler: [Lucide](https://lucide.dev) (ISC). Yazı tipi: Barlow (OFL).
