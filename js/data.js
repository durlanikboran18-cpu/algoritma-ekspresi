/* ==========================================================
   Algoritma Ekspresi · İçerik verileri
   Portföy metinleri burada; içeriği değiştirmek için yalnızca
   bu dosyayı düzenlemeniz yeterli.
   ========================================================== */

const OWNER = {
  name: "Nahit Boran",
  email: "260408402@ostimteknik.edu.tr",
  github: "https://github.com/BoranDur",
  githubUser: "BoranDur"
};

// Futbol sitesinin adresi. Boş bırakılırsa kart ve resim tıklanamaz.
const PITCHLAB_URL = "https://durlanikboran18-cpu.github.io/pitchlab/";

const STATIONS = [
  {
    id: "hakkimda",
    no: "01",
    title: "Hakkımda",
    alias: "Kökler İstasyonu",
    symbol: "∑",
    color: "#afe0e7"
  },
  {
    id: "projeler",
    no: "02",
    title: "Projeler",
    alias: "Atölye Kavşağı",
    symbol: "λ",
    color: "#ddad9c"
  },
  {
    id: "yetenekler",
    no: "03",
    title: "Yetenekler",
    alias: "Fonksiyon Meydanı",
    symbol: "ƒ",
    color: "#afe0e7"
  },
  {
    id: "iletisim",
    no: "04",
    title: "İletişim",
    alias: "Sinyal Kulesi",
    symbol: "@",
    color: "#ddad9c"
  },
  {
    id: "ornek",
    no: "05",
    title: "Örnek Proje",
    alias: "PitchLab Stadyumu",
    symbol: "i-ball",
    color: "#afe0e7"
  },
  {
    id: "son",
    no: "06",
    title: "Son Durak",
    alias: "Park Terminali",
    symbol: "∞",
    color: "#ddad9c"
  }
];

const CONTENT = {
  about: {
    intro:
      "Merhabalar, ismim Nahit Boran. Bu durakta size kendi geçmişimden ve beni bugünlere getiren yolculuktan bahsetmek istiyorum.",
    paragraphs: [
      "İlk olarak liseyi Büyük Kolej'de okudum. Ardından ilk üniversite tercihim TED Üniversitesi Matematik oldu. Matematik bana problemleri parçalara ayırmayı, sabırla düşünmeyi ve soyut fikirleri sistemli kurmayı öğretti.",
      "5. yılımda bölüm ve okul değiştirerek Ostim Teknik Üniversitesi Bilgisayar Programcılığı'na geçiş yaptım. Böylece teoride öğrendiklerimi koda dökmeye başladım. Hattın adı da buradan geliyor: Matematikten Kodlamaya."
    ],
    timeline: [
      { year: "Lise", title: "Büyük Kolej", text: "Temellerin atıldığı ilk istasyon." },
      { year: "Üniversite", title: "TED Üniversitesi · Matematik", text: "Analiz, teoremler ve soyut düşünme." },
      { year: "Aktarma", title: "Ostim Teknik Üniversitesi", text: "Bilgisayar Programcılığı ile koda geçiş." },
      { year: "Hedef", title: "Web & Yapay Zekâ", text: "Web tasarımında derinleşmek, yapay zekâya yönelmek." }
    ],
    interests: [
      "Oyun tasarlamak",
      "Uygulama tasarlamak",
      "Kod yazmak",
      "Bilgisayar donanımı",
      "Web sitesi tasarımı",
      "Yapay zekâ"
    ]
  },

  projects: [
    {
      tag: "Geliştiriliyor",
      status: "live",
      title: "Futbol ve Futbolcular Web Sitesi",
      text:
        "Futbol ve futbolcular hakkında kapsamlı bir web sitesi geliştiriyorum. Geliştirme aşamasında; tamamlandığında yayınlamayı planlıyorum.",
      stack: ["HTML", "CSS", "JavaScript", "Python"],
      icon: "i-ball",
      url: PITCHLAB_URL
    },
    {
      tag: "Araştırma",
      status: "research",
      title: "C ile Matematiksel Analiz Hesaplamaları",
      text:
        "C dilini kullanarak yüksek hesaplama gücü gerektiren, teoremlere dayalı ve özellikle matematiksel analiz alanına özel kodlamalar yapıyorum.",
      stack: ["C", "Analiz", "Algoritma"],
      icon: "∫"
    },
    {
      tag: "Hikâye → Oyun",
      status: "idea",
      title: "Sitcom'dan Hikâyeli Oyuna",
      text:
        "Daha önce 4 sezon ve 60 bölümden oluşan bir sitcom dizisi yazdım. Şimdi bu evreni hikâyeli bir oyuna dönüştürmeye karar verdim.",
      stack: ["Senaryo", "Oyun Tasarımı", "4 Sezon", "60 Bölüm"],
      icon: "i-film"
    }
  ],

  skills: {
    languages: [
      { name: "İngilizce", level: "Yabancı dil", flag: "EN" },
      { name: "İspanyolca", level: "Yabancı dil", flag: "ES" },
      { name: "Flemenkçe", level: "Giriş seviyesi", flag: "NL" }
    ],
    code: [
      { name: "C", note: "Performans ve matematiksel hesaplama" },
      { name: "Python", note: "Kütüphanelerle veri işleme ve aktarım" },
      { name: "Java", note: "Nesne yönelimli programlama" }
    ],
    web: [
      { name: "HTML", note: "Yapı" },
      { name: "CSS", note: "Tasarım ve animasyon" },
      { name: "JavaScript", note: "Etkileşim" }
    ],
    highlight:
      "Python'da kütüphaneleri kullanarak geliştirdiğim web sitesine veri aktarımı gerçekleştirdim."
  },

  pitchlab: {
    title: "PitchLab",
    url: PITCHLAB_URL,
    subtitle: "Küresel Futbol Oyunları & Ansiklopedi",
    text:
      "Dünyadaki futbolcuları, kulüpleri ve ülkeleri canlı veriyle bir araya getiren; oyun modları ve ansiklopedi bölümüyle futbolu interaktif bir deneyime dönüştüren örnek web projem.",
    stats: [
      { value: 32311, label: "Oyuncu" },
      { value: 22437, label: "Kulüp" },
      { value: 258, label: "Ülke" }
    ],
    modes: [
      { code: "Mod 01", name: "Futboldle", text: "İpuçlarıyla gizli futbolcuyu 8 hakta bul." },
      { code: "Mod 02", name: "Gol Avı", text: "Oyuncuları çarpan slotlarına yerleştir, gol barajını aş." },
      { code: "Mod 03", name: "Maç & Değer Düellosu", text: "Maç sayısı ya da piyasa değeri üzerinden düello." },
      { code: "Mod 04", name: "Oyuncu & Stadyum", text: "Kariyer izi ve stadyum bilgisi modları." },
      { code: "Mod 05", name: "Keşfet", text: "Tüm oyuncular, kulüpler ve milli takımlar ansiklopedisi." }
    ]
  }
};
