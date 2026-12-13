import { Fragment, useEffect, useMemo, useState } from 'react';
import { AUTHOR_PROFILE } from '../data/portfolio';
import { trackPortfolioEvent } from '../utils/analytics';
import { buildEditorialWordTokens } from '../utils/editorialReveal';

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

const BIO_PARAGRAPHS: readonly string[] = [
  `${AUTHOR_PROFILE.fullName} is a photographer and visual artist working at the intersection of still life, abstract composition, and food imagery.`,
  'Guided by an acute eye for form, color, and geometry, she strips everyday objects down to their graphic essence—transforming familiar textures into bold, sculptural frames designed to engage the viewer in a tactile dialogue.',
  'Unbound by the limits of traditional optics, Karina pairs camera craft with next-generation technologies to realize experimental concepts impossible to capture through a lens alone.',
] as const;

function areEditorialFontsLoaded(): boolean {
  if (typeof document === 'undefined' || !document.fonts?.check) {
    return true;
  }
  return (
    document.fonts.check('400 18px "Cormorant Garamond"') &&
    document.fonts.check('italic 400 16px "Cormorant Garamond"')
  );
}

export function InfoView() {
  // Never paint fallback system fonts: stay hidden until Cormorant Garamond is confirmed decoded
  const [fontsReady, setFontsReady] = useState<boolean>(areEditorialFontsLoaded);

  useEffect(() => {
    if (fontsReady) return;
    let cancelled = false;

    const finish = () => {
      if (!cancelled) setFontsReady(true);
    };

    const timeoutId = window.setTimeout(finish, 450);

    if (typeof document !== 'undefined' && document.fonts?.load) {
      Promise.allSettled([
        document.fonts.load('400 18px "Cormorant Garamond"'),
        document.fonts.load('italic 400 16px "Cormorant Garamond"'),
      ]).then(() => {
        window.clearTimeout(timeoutId);
        finish();
      });
    } else {
      window.clearTimeout(timeoutId);
      finish();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [fontsReady]);

  // Precompute smooth ~1.0s word-by-word calligraphic reveal timings (pure CSS, zero JS timers)
  const timeline = useMemo(() => {
    let cursor = 20;
    const paragraphs = BIO_PARAGRAPHS.map((paragraph, idx) => {
      if (idx > 0) cursor += 45;
      const result = buildEditorialWordTokens(paragraph, {
        startDelayMs: cursor,
        stepMs: 9,
      });
      cursor = result.nextDelayMs;
      return result.tokens;
    });

    const recognitionHeadingDelay = cursor + 40;
    const recognitionListDelay = recognitionHeadingDelay + 55;
    const recognitionNote = buildEditorialWordTokens(
      'Curated pieces collected internationally.',
      { startDelayMs: recognitionListDelay + 90, stepMs: 14 }
    );

    const contactHeadingDelay = recognitionNote.nextDelayMs + 45;
    const contactEmailDelay = contactHeadingDelay + 55;
    const contactTelegramDelay = contactEmailDelay + 55;
    const contactOffer = buildEditorialWordTokens(
      'Available worldwide for commissions, archival prints & licensing.',
      { startDelayMs: contactTelegramDelay + 55, stepMs: 13 }
    );

    return {
      paragraphs,
      recognitionHeadingDelay,
      recognitionListDelay,
      recognitionNoteTokens: recognitionNote.tokens,
      contactHeadingDelay,
      contactEmailDelay,
      contactTelegramDelay,
      contactOfferTokens: contactOffer.tokens,
    };
  }, []);

  const wordClass = fontsReady ? 'info-word-ink' : 'opacity-0';

  return (
    <section
      aria-label="About Karina Aleksandrova"
      data-testid="info-view"
      data-fonts-ready={fontsReady ? 'true' : 'false'}
      className="my-auto flex w-full flex-col items-center justify-center px-3 py-6 text-center sm:px-8 sm:py-8"
    >
      <div className="flex w-full max-w-[540px] flex-col items-center sm:max-w-[590px]">
        {/* Act I — Editorial Artist Statement softly writing onto canvas in real Cormorant Garamond */}
        <div className="font-editorial space-y-3.5 text-[16.5px] font-normal leading-[1.6] tracking-[0.004em] text-[#2B2522] sm:space-y-4 sm:text-[18.5px] sm:leading-[1.64]">
          {timeline.paragraphs.map((tokens, pIdx) => (
            <p
              key={pIdx}
              className={
                pIdx === 0 ? 'text-balance' : 'text-pretty text-[#3A332E]'
              }
            >
              {tokens.map((token, wIdx) => (
                <Fragment key={wIdx}>
                  <span
                    className={wordClass}
                    style={
                      fontsReady
                        ? { animationDelay: `${token.delayMs}ms` }
                        : undefined
                    }
                  >
                    {token.text}
                  </span>
                  {token.trailingSpace ? ' ' : ''}
                </Fragment>
              ))}
            </p>
          ))}
        </div>

        {/* Act II — Selected Recognition & Features (verified external links) */}
        <div className="mt-8 flex flex-col items-center sm:mt-10">
          <h2
            className={`font-ui text-[9.5px] font-semibold uppercase tracking-[0.24em] text-[#2B2522] sm:text-[10px] ${wordClass}`}
            style={
              fontsReady
                ? { animationDelay: `${timeline.recognitionHeadingDelay}ms` }
                : undefined
            }
          >
            Recognition
          </h2>
          <p className="font-editorial mt-3 text-balance text-[17px] font-normal leading-[1.55] text-[#2B2522] sm:mt-3.5 sm:text-[18.5px]">
            {SELECTED_RECOGNITION.map((entry, idx) => (
              <Fragment key={entry.label}>
                <span
                  className={wordClass}
                  style={
                    fontsReady
                      ? {
                          animationDelay: `${timeline.recognitionListDelay + idx * 24}ms`,
                        }
                      : undefined
                  }
                >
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
                  {idx < SELECTED_RECOGNITION.length - 1 ? ',' : ''}
                </span>
                {idx < SELECTED_RECOGNITION.length - 1 ? ' ' : ''}
              </Fragment>
            ))}
          </p>
          <p className="font-editorial mt-0.5 text-[15.5px] italic leading-[1.5] text-[#6E655E] sm:text-[16.5px]">
            {timeline.recognitionNoteTokens.map((token, idx) => (
              <Fragment key={idx}>
                <span
                  className={wordClass}
                  style={
                    fontsReady
                      ? { animationDelay: `${token.delayMs}ms` }
                      : undefined
                  }
                >
                  {token.text}
                </span>
                {token.trailingSpace ? ' ' : ''}
              </Fragment>
            ))}
          </p>
        </div>

        {/* Act III — Contact & Availability */}
        <div className="mt-8 flex flex-col items-center sm:mt-10">
          <h2
            className={`font-ui text-[9.5px] font-semibold uppercase tracking-[0.24em] text-[#2B2522] sm:text-[10px] ${wordClass}`}
            style={
              fontsReady
                ? { animationDelay: `${timeline.contactHeadingDelay}ms` }
                : undefined
            }
          >
            Contact
          </h2>
          <div className="font-editorial mt-2.5 flex flex-col items-center sm:mt-3">
            <a
              href={`mailto:${AUTHOR_PROFILE.email}`}
              onClick={() => trackPortfolioEvent('click_contact_email')}
              className={`inline-flex min-h-[36px] items-center text-[17.5px] font-normal text-[#2B2522] underline decoration-[#2B2522]/35 decoration-[0.75px] underline-offset-[5px] transition-colors duration-200 hover:text-[#B87B68] hover:decoration-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[18.5px] ${wordClass}`}
              style={
                fontsReady
                  ? { animationDelay: `${timeline.contactEmailDelay}ms` }
                  : undefined
              }
            >
              {AUTHOR_PROFILE.email}
            </a>
            <a
              href={AUTHOR_PROFILE.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackPortfolioEvent('click_info_telegram')}
              className={`inline-flex min-h-[36px] items-center text-[16px] italic text-[#5C534D] transition-colors duration-200 hover:text-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[17px] ${wordClass}`}
              style={
                fontsReady
                  ? { animationDelay: `${timeline.contactTelegramDelay}ms` }
                  : undefined
              }
            >
              Telegram {AUTHOR_PROFILE.telegramHandle}
            </a>
            <p className="font-editorial mt-1.5 text-[15px] italic leading-[1.45] text-[#6E655E] sm:text-[16px]">
              {timeline.contactOfferTokens.map((token, idx) => (
                <Fragment key={idx}>
                  <span
                    className={wordClass}
                    style={
                      fontsReady
                        ? { animationDelay: `${token.delayMs}ms` }
                        : undefined
                    }
                  >
                    {token.text}
                  </span>
                  {token.trailingSpace ? ' ' : ''}
                </Fragment>
              ))}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
