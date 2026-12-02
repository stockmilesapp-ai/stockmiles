import { type FormEvent, useEffect, useState } from 'react';
import poster from '@/features/home/assets/workflow-poster.svg';
import { CONTACT_EMAIL, contactMailto, contactTopics } from '@/features/home/contact.ts';
import { goToContactForm, SHOP_FIELD_ID } from '@/features/home/goToContactForm.ts';
import { workflow } from '@/features/home/workflow.ts';

const label = 'block text-sm font-semibold tracking-widest uppercase';
const field =
  'mt-2 block w-full rounded-none border-0 border-b-2 border-foreground/60 bg-transparent py-2 text-lg placeholder:text-foreground/65 focus:border-foreground focus:outline-2 focus:outline-offset-4 focus:outline-foreground';

// Contact form on the left, the whole workflow as a poster on the right.
// The form only opens the visitor's own email app; nothing is sent to our API.
export function ContactSection() {
  const [opened, setOpened] = useState(false);

  // Arriving from another page, for example the login page's "request a demo" link.
  useEffect(() => {
    if (window.location.hash === '#contact') goToContactForm();
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '');
    window.location.href = contactMailto({
      topic: value('topic'),
      shop: value('shop'),
      phone: value('phone'),
      message: value('message'),
    });
    setOpened(true);
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="relative z-10 bg-highlight px-5 py-16 text-foreground sm:px-10 lg:px-16 lg:py-20"
    >
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[1fr_minmax(0,42%)] lg:items-center lg:gap-16 xl:gap-24">
        <div className="mx-auto w-full max-w-2xl lg:mx-0">
          <p className={label}>One trip, followed to the last sale</p>
          <h2
            id="contact-title"
            className="mt-5 text-[clamp(2.25rem,1.5rem+3vw,4rem)] leading-[1.05] font-bold tracking-tight text-balance"
          >
            Tell us about your next trip.
          </h2>
          <p className="mt-5 max-w-xl text-lg xl:text-xl">
            What do you sell, and which markets do you buy from? Write to the StockMiles team and we
            will show you how it works for your shop.
          </p>

          <form onSubmit={handleSubmit} className="mt-10 border-t-2 border-foreground pt-8">
            <div className="grid gap-8 sm:grid-cols-2">
              <label className={label}>
                Shop name
                <input
                  name="shop"
                  id={SHOP_FIELD_ID}
                  required
                  maxLength={100}
                  autoComplete="organization"
                  className={`${field} font-normal tracking-normal normal-case`}
                />
              </label>
              <label className={label}>
                Phone (optional)
                <input
                  name="phone"
                  type="tel"
                  maxLength={20}
                  autoComplete="tel"
                  className={`${field} font-normal tracking-normal normal-case`}
                />
              </label>
            </div>
            <label className={`${label} mt-8`}>
              About
              <select name="topic" className={`${field} font-normal tracking-normal normal-case`}>
                {contactTopics.map((topic) => (
                  <option key={topic}>{topic}</option>
                ))}
              </select>
            </label>
            <label className={`${label} mt-8`}>
              Message
              <textarea
                name="message"
                required
                maxLength={1000}
                rows={4}
                placeholder="What you sell, where you buy, how many stores."
                className={`${field} font-normal tracking-normal normal-case`}
              />
            </label>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <button
                type="submit"
                className="min-h-14 shrink-0 bg-foreground px-8 text-base font-semibold tracking-widest text-white uppercase transition hover:bg-foreground/85 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground"
              >
                Send message <span aria-hidden="true">→</span>
              </button>
              <p aria-live="polite">
                {opened ? (
                  <>
                    Now press send in your email app. If it did not open, write to{' '}
                    <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
                      {CONTACT_EMAIL}
                    </a>
                    .
                  </>
                ) : (
                  'Opens your email app with this message.'
                )}
              </p>
            </div>
          </form>
        </div>

        <div>
          {/* The poster's words are in the list below for screen readers. */}
          <img
            src={poster}
            alt=""
            width={740}
            height={1004}
            className="mx-auto h-auto w-full max-w-xl lg:max-w-none"
          />
          <ul className="sr-only">
            {workflow.map(({ name, steps }) => (
              <li key={name}>
                {name}: {steps.map(({ title, text }) => `${title} (${text})`).join('; ')}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
