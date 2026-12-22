// Landing page copy, Turkish (default) and English. Typed against `tr`, so a
// missing English string is a compile error. The signed-in fleet panel stays
// Turkish-only for now.
// Honesty rules: live today = heavy trucks in the Tuzla–Gebze–Dilovası–İzmit
// pilot (Yol Yardımı, Filo Paneli). Everything else is "Yakında"/"Planlanıyor".
// The pilot corridor is not guaranteed coverage. No stats, ratings, logos or
// testimonials; prices always VAT-inclusive; the provider sets the price.
export const LANGS = [
  { code: "tr", label: "TR", name: "Türkçe" },
  { code: "en", label: "EN", name: "English" },
] as const;
export type Lang = (typeof LANGS)[number]["code"];
export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.code === v);

/** tone: "act" = someone must approve (orange), "done" = finished (green). */
type Step = { time: string; t: string; b: string; tone?: "act" | "done" };

const tr = {
  title: "Usta Çağır · Tır ve kamyon için yol yardımı",
  language: "Dil",
  nav: { label: "Ana menü", how: "Nasıl işler", features: "Özellikler", services: "Hizmetler", faq: "SSS", login: "Giriş yap", toPanel: "Panele git", signup: "Hesap açın" },
  hero: {
    h1: ["Tır yolda kaldı.", "Gerisi tek ekranda."],
    lead: "Şoför, usta, çekici ve filo aynı işi görür. Fiyat onaysız iş başlamaz.",
    provider: "Usta veya çekiciyim",
    alt: "Gün batımında otoyolda duran tır ve yürüyen usta; küçük Usta Bot ekibi lastik yuvarlıyor, camı siliyor ve el sallıyor",
  },
  scene: { play: "Oynat", pause: "Durdur", replay: "Baştan" },
  how: {
    title: "Bir arıza, baştan sona",
    example: "Örnek iş: patlak lastik, TEM Dilovası.",
    alt: "Patlak tır lastiğinin yanında Usta Bot ekibi: biri bijon söküyor, biri çay içiyor, biri tabletle el sallıyor",
    steps: [
      { time: "14.02", t: "Şoför yardım ister", b: "Plaka, konum ve arıza. Güvende değilse önce 112." },
      { time: "14.06", t: "Usta fiyat aralığı verir", b: "₺8.000–11.000, KDV dahil." },
      { time: "14.09", t: "Filo aralığı onaylar", b: "Usta onaydan sonra yola çıkar.", tone: "act" },
      { time: "15.05", t: "Filo kesin fiyatı onaylar", b: "Usta yerinde bakar, ₺9.800 yazar. Onaysız iş başlamaz.", tone: "act" },
      { time: "15.50", t: "Tır yola çıkar", b: "Fotoğraflar ve tutar iş kaydında kalır.", tone: "done" },
    ] as Step[],
  },
  features: {
    title: "Dört taraf, ortak kayıt",
    soon: "Yakında",
    items: [
      { t: "Araç kimde, belli", b: "Her el değişiminde fotoğraf ve iki taraflı onay. “Çizik bizden değil” tartışması biter.", alt: "Serviste tırın yanında konuşan iki usta" },
      { t: "Gece nöbetçisi olan yol", b: "Nöbetçi eczane gibi: bu gece ve bayramda kimin çalıştığını yola çıkmadan görün.", alt: "Serviste tırın önünde duran bir usta" },
    ],
  },
  services: {
    title: "Hangi arızaya gelinir?",
    items: [
      { t: "Lastik", b: "Patlak, inik ve dorse lastiği değişimi", where: "Mümkünse yol kenarında" },
      { t: "Elektrik ve akü", b: "Akü, alternatör, marş", where: "Mümkünse yol kenarında" },
      { t: "Motor, dizel, fren", b: "Arıza tespiti ve tamir", where: "Yolda veya serviste" },
      { t: "Çekici", b: "Hareket edemeyen tır ve kamyon", where: "Bulunduğunuz yerden servise" },
    ],
    note: "Pilot bölge: Tuzla, Gebze, Dilovası, İzmit. Pilot bölge garanti edilen bir hizmet alanı değildir; uygunluk her talepte konuma, saate ve arızaya göre teyit edilir.",
  },
  faq: {
    title: "Sık sorulanlar",
    items: [
      { q: "Fiyatları kim belirliyor?", a: "Fiyatı her zaman usta verir; Usta Çağır fiyat tahmini yapmaz. Önce yola çıkmadan bir aralık, yerinde inceledikten sonra kalemli kesin fiyat gelir. Tüm fiyatlar KDV dahildir." },
      { q: "Ücreti kime ödüyorum?", a: "Şu an uygulama içinden ödeme alınmıyor. Ücreti doğrudan hizmeti veren usta, servis ya da çekici firmasına ödersiniz; tutar ve fatura iş kaydına eklenir." },
      { q: "Harcamayı kim onaylıyor?", a: "Filo şoförleri harcama onaylayamaz; fiyat aralığı ve kesin fiyat filo yöneticisinin onayına gelir. Kendi tırı olan sürücüler kendi onaylarını verir." },
      { q: "Hangi bölgelerde hizmet var?", a: "Pilot şu an Tuzla – Gebze – Dilovası – İzmit hattında. Bu bölgede de her talep için uygunluk ayrıca teyit edilir; bölge dışında hizmet sözü vermiyoruz." },
      { q: "Konum bilgisi nasıl kullanılıyor?", a: "Konum yalnızca yardım talebi sırasında ve iş süresince kullanılır; şoför davranışı puanlanmaz. Ayrıntılar KVKK Aydınlatma Metni'nde." },
      { q: "Usta veya çekici olarak nasıl katılırım?", a: "Hizmet türünüzü ve bölgenizi bildirirsiniz, kimlik ve ustalık belgenizi birlikte kontrol ederiz, onaydan sonra bölgenizdeki talepler telefonunuza gelir. Pilot dönemde katılan ustalara 6 ay komisyon yok." },
    ],
  },
  closing: { title: "Bir sonraki arızada herkes aynı kaydı görsün.", contact: "Sorunuz mu var? Bize yazın:" },
  footer: {
    label: "Alt menü",
    about: "Tır ve kamyonlar için yol yardımı ve filo onay paneli. Pilot: Tuzla – İzmit.",
    kvkk: "KVKK Aydınlatma Metni",
    cookies: "Çerez Politikası",
    whatsapp: "WhatsApp",
  },
  wa: { label: "WhatsApp'tan yazın", text: "Merhaba, Usta Çağır pilotu ve konumumda hizmet olup olmadığı hakkında bilgi almak istiyorum." },
};

const en: typeof tr = {
  title: "Usta Çağır · Roadside help for trucks",
  language: "Language",
  nav: { label: "Main menu", how: "How it works", features: "Features", services: "Services", faq: "FAQ", login: "Log in", toPanel: "Go to panel", signup: "Sign up" },
  hero: {
    h1: ["Truck broken down?", "All on one screen."],
    lead: "Driver, mechanic, tow truck and fleet all see the same job. No work starts without an approved price.",
    provider: "I'm a mechanic or tow firm",
    alt: "A truck stopped on the motorway at sunset and a mechanic walking to it; a crew of small Usta Bots rolls a wheel, cleans the windscreen and waves",
  },
  scene: { play: "Play", pause: "Pause", replay: "Replay" },
  how: {
    title: "One breakdown, start to finish",
    example: "Example job: blown tyre, TEM motorway, Dilovası.",
    alt: "Usta Bots beside a flat truck tyre: one loosens the wheel nuts, one drinks tea, one waves with a tablet",
    steps: [
      { time: "14:02", t: "The driver asks for help", b: "Plate, location and fault. If it isn't safe, 112 first." },
      { time: "14:06", t: "The mechanic gives a price range", b: "₺8,000–11,000, VAT included." },
      { time: "14:09", t: "The fleet approves the range", b: "The mechanic sets off after approval.", tone: "act" },
      { time: "15:05", t: "The fleet approves the final price", b: "The mechanic inspects on site and enters ₺9,800. No work starts without approval.", tone: "act" },
      { time: "15:50", t: "The truck is back on the road", b: "Photos and the amount stay in the job record.", tone: "done" },
    ],
  },
  features: {
    title: "Four parties, one record",
    soon: "Coming soon",
    items: [
      { t: "Always clear who has the truck", b: "A photo and two confirmations at every handover. No more arguing about who scratched it.", alt: "Two mechanics talking beside a truck in a workshop" },
      { t: "A road with someone on duty at night", b: "Like a duty pharmacy: see who is working tonight and on holidays before you set off.", alt: "A mechanic standing in front of a truck in a workshop" },
    ],
  },
  services: {
    title: "Which breakdowns do we cover?",
    items: [
      { t: "Tyres", b: "Blown, flat and trailer tyres replaced", where: "At the roadside where possible" },
      { t: "Electrical and battery", b: "Battery, alternator, starter", where: "At the roadside where possible" },
      { t: "Engine, diesel, brakes", b: "Diagnosis and repair", where: "At the roadside or in a workshop" },
      { t: "Towing", b: "Trucks that can't move", where: "From where you are to a workshop" },
    ],
    note: "Pilot area: Tuzla, Gebze, Dilovası, İzmit. The pilot area is not guaranteed coverage; availability is confirmed for each request by location, time and fault.",
  },
  faq: {
    title: "Frequently asked questions",
    items: [
      { q: "Who sets the prices?", a: "Always the mechanic; Usta Çağır never estimates prices. First a range before setting off, then an itemised firm price after inspecting. All prices include VAT." },
      { q: "Who do I pay?", a: "Payments aren't taken in the app yet. You pay the mechanic, workshop or tow firm directly; the amount and invoice are added to the job record." },
      { q: "Who approves spend?", a: "Fleet drivers can't approve spend; the price range and firm price go to the fleet manager. Owner-drivers approve their own." },
      { q: "Where do you operate?", a: "The pilot currently runs on the Tuzla – Gebze – Dilovası – İzmit line. Even there, availability is confirmed for each request; we don't promise service outside this area." },
      { q: "How is location used?", a: "Location is only used during a help request and while the job runs; driver behaviour is not scored. Details in the KVKK privacy notice." },
      { q: "How do I join as a mechanic or tow firm?", a: "Tell us your service type and area, we check your ID and trade certificate with you, and once approved, requests in your area come to your phone. No commission for 6 months for mechanics who join during the pilot." },
    ],
  },
  closing: { title: "Next breakdown, everyone sees the same record.", contact: "Questions? Write to us:" },
  footer: {
    label: "Footer menu",
    about: "Roadside help and a fleet approval panel for trucks and lorries. Pilot: Tuzla – İzmit.",
    kvkk: "KVKK privacy notice",
    cookies: "Cookie policy",
    whatsapp: "WhatsApp",
  },
  wa: { label: "Message us on WhatsApp", text: "Hello, I'd like to know more about the Usta Çağır pilot and whether you serve my location." },
};

export const DICT: Record<Lang, typeof tr> = { tr, en };
export type LandingCopy = typeof tr;
