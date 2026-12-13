"use client";

import { profile } from "@/data/profile";
import { AsciiFlow } from "@/components/ascii-flow";

const profileLinks = [
  { name: "GitHub", href: profile.links.github },
  { name: "LinkedIn", href: profile.links.linkedin },
];

const buttonClass =
  "focus-ring inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-3 text-center text-sm font-medium transition-colors sm:px-5";
const outlineButton = `${buttonClass} border border-border-strong text-ink hover:bg-surface-2`;

export function Hero() {
  return (
    <section
      id="home"
      className="relative flex min-h-dvh flex-col justify-center gap-5 py-8 sm:gap-8 lg:gap-0 lg:py-16 [@media(max-height:28rem)]:gap-3 [@media(max-height:28rem)]:py-4"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none relative order-last mx-auto h-[min(29svh,19rem)] w-full max-w-xl select-none lg:absolute lg:right-0 lg:top-1/2 lg:mx-0 lg:h-[min(72vh,660px)] lg:w-[46%] lg:max-w-none lg:-translate-y-1/2 xl:w-[44%]"
      >
        <div className="absolute inset-0 [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_20%,black_82%,transparent),linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
          <AsciiFlow />
        </div>
      </div>

      {/* Width caps sum to under 100% so the copy can never run into the
          field, whatever the name length. */}
      <div className="relative lg:max-w-[52%]">
        <h1
          className="reveal text-balance font-bold leading-[1.02] tracking-tight text-ink"
          style={{ ["--i" as string]: 0, fontSize: "clamp(2.5rem, 5.4vw, 4.6rem)" }}
        >
          {profile.name}
        </h1>

        <p
          className="reveal mt-5 text-lg text-muted sm:text-xl lg:text-2xl"
          style={{ ["--i" as string]: 1 }}
        >
          {profile.headline}
        </p>

        <div
          className="reveal mt-8 grid grid-cols-2 gap-2.5 min-[520px]:flex min-[520px]:flex-wrap"
          style={{ ["--i" as string]: 2 }}
        >
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("open-email-modal"))}
            className={`${buttonClass} bg-accent text-accent-ink hover:bg-accent-strong`}
          >
            Email me
          </button>
          <a
            href={profile.links.cal}
            target="_blank"
            rel="noopener noreferrer"
            className={outlineButton}
          >
            Book a call
          </a>
          {profileLinks.map(({ name, href }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={outlineButton}
            >
              {name}
              <span aria-hidden="true" className="text-xs">↗</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
