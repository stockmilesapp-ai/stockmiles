import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL, contactMailto } from './contact.ts';

function read(link: string) {
  const url = new URL(link);
  return { to: url.pathname, ...Object.fromEntries(url.searchParams) };
}

describe('contactMailto', () => {
  it('writes the whole form into one email', () => {
    const link = contactMailto({
      topic: 'Pricing',
      shop: ' Sri Lakshmi Silks ',
      phone: '98480 00000',
      message: 'How much for 2 stores?',
    });
    expect(read(link)).toEqual({
      to: CONTACT_EMAIL,
      subject: 'Pricing: Sri Lakshmi Silks',
      body: 'How much for 2 stores?\r\n\r\nShop: Sri Lakshmi Silks\r\nPhone: 98480 00000',
    });
  });

  it('leaves out an empty phone', () => {
    const link = contactMailto({ topic: 'Pricing', shop: 'A', phone: ' ', message: 'Hi' });
    expect(read(link)).toMatchObject({ body: 'Hi\r\n\r\nShop: A' });
  });

  it('keeps special characters inside their own field', () => {
    const link = contactMailto({
      topic: 'Pricing',
      shop: 'A & B?cc=x@example.com',
      phone: '',
      message: 'నమస్తే 100% + &bcc=y@example.com',
    });
    const mail = read(link);
    expect(Object.keys(mail)).toEqual(['to', 'subject', 'body']);
    expect(mail).toMatchObject({ subject: 'Pricing: A & B?cc=x@example.com' });
  });
});
