import type { Lang } from "../landing-i18n";

// Fleet page copy. Same honesty rules as ../landing-i18n.ts: sections on this
// page describe what the /fleet panel does today; the rest sits under "Yakında".
const tr = {
  meta: { title: "Filolar için · Usta Çağır", description: "Kamyon ve tır filoları için onarım onayı: arıza bildirilir, usta fiyat verir, siz onaylarsınız. Harcama kendiliğinden kaydolur." },
  nav: { inbox: "Onay kutusu", panel: "Panelde neler var", start: "Nasıl başlarsınız", faq: "Sorular", single: "Tek aracınız mı var?" },
  hero: {
    h1: "Her onarım, sizin onayınızla.",
    lead: "Şoför arızayı bildirir, usta fiyat verir, siz onaylarsınız. Kayıt kendiliğinden tutulur.",
    write: "Bize yazın",
    call: "Bizi arayın",
    subject: "Filo hesabı hakkında",
    area: "Tır ve kamyon · Tuzla, Gebze, Dilovası, İzmit",
    alt: "Gün batarken sahil yolunda giden beyaz tır",
  },
  inbox: {
    eyebrow: "Onay kutusu",
    title: "Onaylar tek kutuda.",
    points: [
      { t: "Üç ayrı onay", b: "Fiyat aralığı, kesin fiyat ve çekici. Her düğme neyi onayladığınızı söyler." },
      { t: "Reddetmek de tek tuş", b: "Aralığı reddetmek ücretsiz. Nedenini yazarsınız, kayıtta kalır." },
      { t: "Bekleyen iş unutulmaz", b: "Şoför yeniden haber verirse, açık olan panelinizde sesli uyarı çıkar." },
    ],
  },
  panel: {
    eyebrow: "Panelde neler var",
    title: "Araçlar, şoförler, harcama. Hepsi yerinde.",
    trucks: { t: "Bütün araçlarınız, depolarıyla", b: "Tek dosyayla 500 araca kadar yükleyin. Plaka, tür, model ve bağlı olduğu depo.", tags: ["34 MKL 012", "34 MKL 005", "34 MKL 020", "34 MKL 031"] },
    drivers: { t: "Şoförü bağlantıyla davet edin", b: "Her bağlantı tek şoför içindir ve bir kez kullanılır. SMS ya da WhatsApp ile gönderin.", link: "ustacagir / davet / ••••••", copy: "Kopyala" },
    spend: { t: "Harcamayı ay ay görün", b: "Yalnız onayladığınız kesin fiyatlar sayılır, arıza türüne göre ayrılır.", total: "₺183.850", month: "Bu ay, KDV dahil", rows: [["Motor", "₺53.450", 100], ["Diğer", "₺50.700", 95], ["Şanzıman", "₺42.400", 79], ["Lastik", "₺37.300", 70]] as [string, string, number][] },
  },
  soon: {
    title: "Sırada ne var",
    items: [
      { t: "Açık işler haritada", b: "Arızası olan her araç ve ustanın yolu tek haritada." },
      { t: "Yaklaşan tarihler", b: "Muayene, trafik sigortası ve kasko için önceden uyarı." },
      { t: "İkinci yetkili", b: "Siz yanıt veremezseniz seçtiğiniz kişiye haber gider." },
    ],
  },
  start: {
    title: "Nasıl başlarsınız",
    steps: [
      { t: "Başvurun", b: "Firma adı, iletişim bilgisi ve araç listeniz (CSV). Hazır şablonu indirebilirsiniz." },
      { t: "E-postanızı doğrulayın", b: "Firmanızı inceleriz. Onaydan sonra panel açılır." },
      { t: "Şoförleri davet edin", b: "Bağlantıyı gönderin. İlk arızada karar size gelir." },
    ],
    template: "Araç listesi şablonunu indir",
  },
  faq: {
    title: "Sık sorulanlar",
    items: [
      { q: "Fiyatı kim belirler?", a: "Usta. Yola çıkmadan önce fiyat aralığı, araca baktıktan sonra kesin fiyat verir. İkisini de siz onaylarsınız. Çekici baştan kesin fiyat verir." },
      { q: "Fiyatı reddedersek ne öderiz?", a: "Fiyat aralığını reddetmek her zaman ücretsiz. Usta geldikten sonra kesin fiyatı reddederseniz yalnız çıkış ücretini ödeyeceksiniz. Bu ücreti usta belirleyecek, siz de usta yola çıkmadan önce onaylayacaksınız. Tamiri kabul ederseniz çıkış ücreti kesin fiyatın içinde olacak, üstüne eklenmeyecek. Bu adım panele yakında ekleniyor." },
      { q: "Parayı kime öderiz?", a: "Doğrudan ustaya ya da çekici firmasına. Usta Çağır şu an ödeme almaz." },
      { q: "Şoför onay beklemeden iş başlatabilir mi?", a: "Hayır. Filoya bağlı araçta fiyatı filo yetkilisi onaylar." },
      { q: "Araç takip sistemimizi bağlayabilir miyiz?", a: "Henüz değil. Hangi sistemi kullandığınızı yazarsanız sıraya alırız." },
    ],
  },
  end: { title: "İlk onarımdan önce hazır olun.", lead: "Başvurun, araçlarınızı yükleyin. Gerisini arıza çıkınca siz onaylarsınız." },
};

const en: typeof tr = {
  meta: { title: "For fleets · Usta Çağır", description: "Repair approval for truck fleets: the fault is reported, the mechanic gives a price, you approve. Spending is recorded for you." },
  nav: { inbox: "Approvals", panel: "What's in the panel", start: "How to start", faq: "Questions", single: "Only one vehicle?" },
  hero: {
    h1: "No repair without your yes.",
    lead: "The driver reports the fault, the mechanic gives a price, you approve. The record keeps itself.",
    write: "Write to us",
    call: "Call us",
    subject: "About a fleet account",
    area: "Trucks and lorries · Tuzla, Gebze, Dilovası, İzmit",
    alt: "A white lorry on a coast road at sunset",
  },
  inbox: {
    eyebrow: "Approvals",
    title: "Every approval in one box.",
    points: [
      { t: "Three separate approvals", b: "Price range, firm price and tow. Each button says what you are approving." },
      { t: "Declining is one press too", b: "Declining a range is free. You write the reason and it stays on record." },
      { t: "Nothing waits unseen", b: "If the driver reminds you, your open panel plays a sound." },
    ],
  },
  panel: {
    eyebrow: "What's in the panel",
    title: "Vehicles, drivers, spending. All in place.",
    trucks: { t: "All your vehicles, with their depots", b: "Upload up to 500 vehicles in one file: plate, type, model and home depot.", tags: ["34 MKL 012", "34 MKL 005", "34 MKL 020", "34 MKL 031"] },
    drivers: { t: "Invite drivers with a link", b: "Each link is for one driver and works once. Send it by SMS or WhatsApp.", link: "ustacagir / invite / ••••••", copy: "Copy" },
    spend: { t: "See spending month by month", b: "Only firm prices you approved are counted, split by type of fault.", total: "₺183,850", month: "This month, VAT included", rows: [["Engine", "₺53,450", 100], ["Other", "₺50,700", 95], ["Gearbox", "₺42,400", 79], ["Tyres", "₺37,300", 70]] },
  },
  soon: {
    title: "What comes next",
    items: [
      { t: "Open jobs on a map", b: "Every vehicle with a fault, and the mechanic's route, on one map." },
      { t: "Upcoming dates", b: "Early warning for inspection and insurance dates." },
      { t: "A second approver", b: "If you can't answer, the person you chose is told." },
    ],
  },
  start: {
    title: "How to start",
    steps: [
      { t: "Apply", b: "Company name, contact details and your vehicle list (CSV). You can download a ready template." },
      { t: "Confirm your e-mail", b: "We review your company. The panel opens after approval." },
      { t: "Invite your drivers", b: "Send the link. At the first fault, the decision comes to you." },
    ],
    template: "Download the vehicle list template",
  },
  faq: {
    title: "Common questions",
    items: [
      { q: "Who sets the price?", a: "The mechanic: a range before setting off, then a firm price after looking at the vehicle. You approve both. A tow gives a firm price from the start." },
      { q: "What do we pay if we decline a price?", a: "Declining the price range is always free. If the mechanic has come and you decline the firm price, you will pay only the call-out fee. The mechanic will set that fee and you will approve it before they set off. If you accept the repair, the fee will be inside the firm price, not added on top. This step is coming to the panel soon." },
      { q: "Who do we pay?", a: "The mechanic or tow company directly. Usta Çağır does not take payments at the moment." },
      { q: "Can a driver start a job without approval?", a: "No. For a vehicle in a fleet, the fleet manager approves the price." },
      { q: "Can we connect our tracking system?", a: "Not yet. Tell us which system you use and we will put it on the list." },
    ],
  },
  end: { title: "Be ready before the first repair.", lead: "Apply and upload your vehicles. When a fault comes, you decide." },
};

export const FILO_DICT: Record<Lang, typeof tr> = { tr, en };
