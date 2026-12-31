// Public contact details shown on the landing page, footer and KVKK page.
// The WhatsApp/phone links stay hidden until PHONE_E164 is set.
export const CONTACT = {
  /** E.164 without "+", e.g. "905321234567". Empty = WhatsApp/phone links hidden. */
  PHONE_E164: "",
  PHONE_DISPLAY: "0 (5XX) XXX XX XX",
  // TODO(launch): temporary. ".example" is reserved, so mail bounces instead of
  // reaching a stranger. Put the real mailbox here before visitors use the page.
  EMAIL: "iletisim@ustacagir.example",
  // TODO(launch): brand name only; there is no registered title, address or tax number yet.
  LEGAL_NAME: "Usta Çağır",
};

export const whatsappHref = (text = "Merhaba, Usta Çağır pilotu hakkında bilgi almak istiyorum.") =>
  CONTACT.PHONE_E164 ? `https://wa.me/${CONTACT.PHONE_E164}?text=${encodeURIComponent(text)}` : null;

export const phoneHref = () => (CONTACT.PHONE_E164 ? `tel:+${CONTACT.PHONE_E164}` : null);
