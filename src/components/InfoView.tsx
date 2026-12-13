import { AUTHOR_PROFILE } from '../data/portfolio';
import { trackPortfolioEvent } from '../utils/analytics';

export function InfoView() {
  return (
    <section
      aria-label="About Karina Aleksandrova"
      data-testid="info-view"
      className="animate-stage-fade-in flex h-full w-full items-center justify-center px-3 sm:px-8"
    >
      <div className="flex w-full max-w-[660px] flex-col items-center text-center">
        {/* Monolithic Editorial Biography */}
        <h1 className="font-editorial text-balance text-[clamp(1.5rem,2.7vw,2.35rem)] font-light leading-[1.28] tracking-[-0.008em] text-[#2B2522]">
          {AUTHOR_PROFILE.fullName} is an award-winning photographer working
          across <em className="font-normal italic">still life</em>,{' '}
          <em className="font-normal italic">food</em>, and{' '}
          <em className="font-normal italic">street</em> photography, alongside
          high-craft <em className="font-normal italic">AI-assisted visual art</em>.
        </h1>

        <p className="font-editorial mt-5 max-w-[560px] text-balance text-[clamp(1.06rem,1.45vw,1.26rem)] font-normal leading-[1.62] text-[#5E544E] sm:mt-6">
          Drawn to natural daylight and the quiet honesty of tactile surfaces,
          her work seeks to preserve texture you can almost feel—moving
          effortlessly between the immediacy of the lens and painterly digital
          imagery crafted with artificial intelligence.
        </p>

        {/* Single quiet contact line: email & Telegram */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px] font-medium tracking-[0.14em] text-[#6E655E] sm:mt-10">
          <a
            href={`mailto:${AUTHOR_PROFILE.email}`}
            onClick={() => trackPortfolioEvent('click_contact_email')}
            className="transition-colors duration-200 hover:text-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68]"
          >
            {AUTHOR_PROFILE.email}
          </a>
          <span aria-hidden="true" className="text-[#C2B7AE]">
            ·
          </span>
          <a
            href={AUTHOR_PROFILE.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackPortfolioEvent('click_info_telegram')}
            className="transition-colors duration-200 hover:text-[#B87B68] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68]"
          >
            Telegram {AUTHOR_PROFILE.telegramHandle}
          </a>
        </div>
      </div>
    </section>
  );
}
