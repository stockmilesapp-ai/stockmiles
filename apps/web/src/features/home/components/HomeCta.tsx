import { useState } from 'react';
import { Link } from 'react-router';
import { TripMap } from '@/features/home/components/TripMap.tsx';
import { goToContactForm } from '@/features/home/goToContactForm.ts';
import { tripSteps } from '@/features/home/tripSteps.ts';

// Phone and tablet: text, then the map, with the message card stuck to the bottom of the screen.
// Computer (lg): text on the left over a blur shade, map on the right.
export function HomeCta() {
  const [step, setStep] = useState(0);
  const current = tripSteps[step] ?? tripSteps[0];

  return (
    // On a computer the text and the map share one centred row, as wide as the contact section's,
    // so wide screens get even space on both sides instead of a gap in the middle.
    <section className="bg-white text-foreground lg:px-16">
      <div className="relative isolate mx-auto max-w-7xl overflow-x-clip lg:grid lg:min-h-[min(100svh,64rem)] lg:grid-cols-[44%_1fr] lg:content-center lg:py-10">
        <div className="relative z-20 bg-linear-to-b from-white from-75% to-transparent px-5 pt-12 pb-10 sm:px-10 lg:bg-none lg:px-0 lg:py-0">
          <p className="flex items-center gap-2 text-xl font-bold">
            <img src="/logo-mark.svg" alt="" className="size-10" />
            <span>StockMiles</span>
          </p>
          <h1 className="mt-5 text-[clamp(2rem,1.1rem+2.7vw,4.25rem)] leading-[1.05] font-extrabold tracking-tight">
            You make the trip.{' '}
            <span className="block">
              {/* A yellow marker stroke, the same yellow as the contact section. */}
              <span className="bg-highlight box-decoration-clone px-2">We keep track.</span>
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-lg xl:text-xl">
            From the wholesale market to the final bill: what you bought, what it really cost, where
            it is, and what it earned.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToContactForm}
              className="inline-flex min-h-12 items-center rounded-full border-2 border-foreground bg-highlight px-7 text-lg font-semibold shadow-lg transition hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground"
            >
              Request a demo
            </button>
            <Link
              to="/login"
              className="inline-flex min-h-12 items-center rounded-full border-2 border-foreground bg-white px-7 text-lg font-semibold transition hover:bg-neutral-100 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground"
            >
              Log in
            </Link>
          </div>
        </div>

        <TripMap
          onStepChange={setStep}
          className="relative z-0 mx-auto -mt-10 max-w-2xl lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:w-[60%] lg:max-w-none lg:py-4"
        />

        {/* Blur shade: keeps the text readable where the map runs under it. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 z-10 hidden w-[46%] bg-linear-to-r from-white from-70% to-white/30 mask-r-from-85% backdrop-blur-sm lg:block"
        />

        <div
          aria-hidden="true"
          className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-4 sm:mx-10 lg:relative lg:bottom-auto lg:z-20 lg:col-start-1 lg:mt-8 lg:mr-4 lg:ml-0"
        >
          <div className="rounded-2xl border-l-8 border-accent bg-white p-4 shadow-xl lg:max-w-xl lg:bg-white/85 lg:backdrop-blur-sm lg:p-6">
            <div
              key={current.name}
              className="transition-opacity duration-500 starting:opacity-40 motion-reduce:transition-none"
            >
              <p className="text-lg leading-snug font-bold sm:text-2xl">{current.title}</p>
              <p className="mt-1 text-sm sm:text-lg">{current.text}</p>
            </div>
            <div className="mt-3 flex gap-1.5 lg:hidden">
              {tripSteps.map(({ name }, index) => (
                <span
                  key={name}
                  className={`h-1.5 flex-1 rounded-full ${index === step ? 'bg-accent' : 'bg-foreground/15'}`}
                />
              ))}
            </div>
          </div>
          <div className="mt-4 hidden max-w-xl flex-wrap gap-2 lg:flex">
            {tripSteps.map(({ name }, index) => (
              <span
                key={name}
                className={`rounded-full border px-3 py-1 text-sm font-semibold transition-colors ${
                  index === step
                    ? 'border-foreground bg-highlight'
                    : 'border-foreground/20 bg-white'
                }`}
              >
                {name}
              </span>
            ))}
          </div>
        </div>

        {/* The changing card above is hidden from screen readers; they get the whole list once. */}
        <ul className="sr-only">
          {tripSteps.map(({ name, title, text }) => (
            <li key={name}>
              {title}. {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
