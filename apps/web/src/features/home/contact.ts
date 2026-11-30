export const CONTACT_EMAIL = 'stockmiles.app@gmail.com';

export const contactTopics = [
  'Request a demo',
  'Pricing',
  'Help with my account',
  'Something else',
] as const;

type ContactMessage = { topic: string; shop: string; phone: string; message: string };

// A mailto link with the form already written into the email.
export function contactMailto({ topic, shop, phone, message }: ContactMessage): string {
  const subject = `${topic}: ${shop.trim()}`;
  const body = [
    message.trim(),
    '',
    `Shop: ${shop.trim()}`,
    ...(phone.trim() ? [`Phone: ${phone.trim()}`] : []),
  ].join('\r\n');
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
