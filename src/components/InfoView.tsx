import { Fragment } from 'react';
import { AUTHOR_PROFILE } from '../data/portfolio';
import { trackPortfolioEvent } from '../utils/analytics';

interface RecognitionEntry {
  label: string;
  href?: string;
}

const SELECTED_RECOGNITION: readonly RecognitionEntry[] = [
  { label: '1x.com', href: 'https://1x.com/nothingpersonal' },
  { label: 'VSCO', href: 'https://vsco.co/axxxkxxxa/gallery' },
  { label: 'Apple' },
  {
    label: 'PhotoVogue',
    href: 'https://www.vogue.com/photovogue/photographers/324255',
  },
  { label: 'ZEISS' },
] as const;

export function InfoView() {
  return (
    <section
      aria-label="About Karina Aleksandrova"
      data-testid="info-view"
      className="animate-stage-fade-in my-auto flex w-full flex-col items-center justify-center px-3 py-6 text-center sm:px-8 sm:py-8"
    >
      <div className="flex w-full max-w-[540px] flex-col items-center sm:max-w-[590px]">
        {/* Act I — Editorial Artist Statement in poised Parisian monograph serif */}
        <div className="font-editorial space-y-3.5 text-[16.5px] font-normal leading-[1.6] tracking-[0.004em] text-[#2B2522] sm:space-y-4 sm:text-[18.5px] sm:leading-[1.64]">
          <p className="text-balance">
            {AUTHOR_PROFILE.fullName} is a photographer and visual artist
            working at the intersection of still life, abstract composition, and
            food imagery.
          </p>

          <p className="text-pretty text-[#3A332E]">
            Guided by an acute eye for form, color, and geometry, she strips
            everyday objects down to their graphic essence—transforming familiar
            textures into bold, sculptural frames designed to engage the viewer
            in a tactile dialogue.
          </p>

          <p className="text-pretty text-[#3A332E]">
            Unbound by the limits of traditional optics, Karina pairs camera
            craft with next-generation technologies to realize experimental
            concepts impossible to capture through a lens alone.
          </p>
        </div>

        {/* Act II — Selected Recognition & Features (verified external links) */}
        <div className="mt-8 flex flex-col items-center sm:mt-10">
          <h2 className="font-ui text-[9.5px] font-semibold uppercase tracking-[0.24em] text-[#2B2522] sm:text-[10px]">
            Recognition
          </h2>
          <p className="font-editorial mt-3 text-balance text-[17px] font-normal leading-[1.55] text-[#2B2522] sm:mt-3.5 sm:text-[18.5px]">
            {SELECTED_RECOGNITION.map((entry, idx) => (
              <Fragment key={entry.label}>
                {idx > 0 && ', '}
                {entry.href ? (
                  <a
                    href={entry.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[#2B2522]/25 decoration-[0.75px] underline-offset-[4px] transition-colors duration-200 hover:text-[#B87B68] hover:decoration-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68]"
                  >
                    {entry.label}
                  </a>
                ) : (
                  <span>{entry.label}</span>
                )}
              </Fragment>
            ))}
          </p>
          <p className="font-editorial mt-0.5 text-[15.5px] italic leading-[1.5] text-[#6E655E] sm:text-[16.5px]">
            Curated pieces collected internationally.
          </p>
        </div>

        {/* Act III — Contact & Availability */}
        <div className="mt-8 flex flex-col items-center sm:mt-10">
          <h2 className="font-ui text-[9.5px] font-semibold uppercase tracking-[0.24em] text-[#2B2522] sm:text-[10px]">
            Contact
          </h2>
          <div className="font-editorial mt-2.5 flex flex-col items-center sm:mt-3">
            <a
              href={`mailto:${AUTHOR_PROFILE.email}`}
              onClick={() => trackPortfolioEvent('click_contact_email')}
              className="inline-flex min-h-[36px] items-center text-[17.5px] font-normal text-[#2B2522] underline decoration-[#2B2522]/35 decoration-[0.75px] underline-offset-[5px] transition-colors duration-200 hover:text-[#B87B68] hover:decoration-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[18.5px]"
            >
              {AUTHOR_PROFILE.email}
            </a>
            <a
              href={AUTHOR_PROFILE.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackPortfolioEvent('click_info_telegram')}
              className="inline-flex min-h-[36px] items-center text-[16px] italic text-[#5C534D] transition-colors duration-200 hover:text-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[17px]"
            >
              Telegram {AUTHOR_PROFILE.telegramHandle}
            </a>
            <p className="font-editorial mt-1.5 text-[15px] italic leading-[1.45] text-[#6E655E] sm:text-[16px]">
              Available worldwide for commissions, archival prints &amp; licensing.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
