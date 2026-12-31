import type { Metadata } from "next";
import { Logo } from "@/components/ui";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = { title: "KVKK Aydınlatma Metni · Usta Çağır" };

// Published by the founder's decision of 2026-12-31. No lawyer has reviewed it:
// never write on the page that one has. Every sentence must match what the system does.
export default function KvkkPage() {
  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-panel-line bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6"><Logo size={34} /></div>
      </header>
      <article className="mx-auto max-w-3xl px-4 py-10 text-sm leading-relaxed text-ink sm:px-6 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_p]:mt-2 [&_li]:mt-1">
        <h1 className="text-3xl font-extrabold tracking-tight">KVKK Aydınlatma Metni</h1>

        <h2>1. Veri sorumlusu</h2>
        <p>{CONTACT.LEGAL_NAME}, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında veri sorumlusudur. Şirket ünvanı, adres ve vergi bilgileri kesinleştiğinde buraya eklenecektir.</p>

        <h2>2. İşlenen kişisel veriler</h2>
        <ul className="list-disc pl-5">
          <li>Kimlik ve iletişim: ad soyad, telefon, e-posta.</li>
          <li>Başvuru: işletme adı, verilen hizmet, araç türü veya sayısı; filolarda araç listesi ve depo adresleri.</li>
          <li>Araç: plaka, marka/model.</li>
          <li>Konum: yalnızca yardım talebi sırasında ve iş süresince sürücünün/ustanın konumu.</li>
          <li>İş kaydı: arıza bilgisi, fotoğraflar, fiyat aralığı, kesin fiyat, onaylar, fatura bilgisi (ETTN).</li>
        </ul>

        <h2>3. İşleme amaçları ve hukuki sebepler</h2>
        <p>Yol yardımı talebinin en yakın usta, servis veya çekiciye iletilmesi; fiyat onaylarının kaydı; filo raporları. Başvurunuzun değerlendirilmesi ve hizmetin verilmesi, sözleşmenin kurulması ve ifası için gereklidir (KVKK md. 5/2-c). Güvenlik ve kötüye kullanımın önlenmesi meşru menfaate dayanır (md. 5/2-f).</p>

        <h2>4. Aktarım</h2>
        <p>Talep bilgileri işi üstlenen usta/servis/çekici firmasıyla ve sürücünün bağlı olduğu filo yöneticisiyle paylaşılır. Veriler yurt dışında barındırılır: veritabanı Almanya’da (Frankfurt) Supabase, web sitesi Cloudflare üzerindedir.</p>

        <h2>5. Saklama süresi</h2>
        <p>Web’den gönderilen başvurular 180 gün sonra silinir. Hesap ve iş kayıtları hesabınız açık olduğu sürece saklanır. Hesabınızın kaldırılmasını isterseniz bağlı iş kaydı yoksa hesap silinir; varsa iş geçmişi kalır, kimlik ve iletişim bilgileriniz anonimleştirilir. Şifreli veritabanı yedekleri 7 gün tutulur.</p>

        <h2>6. Haklarınız (KVKK md. 11)</h2>
        <p>Verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve diğer haklarınız için {CONTACT.EMAIL} adresine başvurabilirsiniz.</p>

        <h2 id="cerez">Çerezler</h2>
        <p>Bu site yalnızca oturum açmak için gerekli zorunlu çerezi kullanır; reklam veya analiz çerezi kullanılmaz. Analiz aracı eklenirse bu bölüm ve çerez onayı güncellenecektir.</p>
      </article>
    </main>
  );
}
