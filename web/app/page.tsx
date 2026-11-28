import Link from "next/link";
import { DownloadPicker } from "./download-picker";
import { MedusaLogo } from "./medusa-logo";
import { MobileNav } from "./mobile-nav";
import { DISCORD_URL, GITHUB_URL } from "./site-links";

function DiscordIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M20.32 4.37A19.8 19.8 0 0 0 15.45 3a13.7 13.7 0 0 0-.62 1.27 18.27 18.27 0 0 0-5.66 0A13.5 13.5 0 0 0 8.54 3a19.74 19.74 0 0 0-4.88 1.37C.56 9 .04 13.47.3 17.89a19.92 19.92 0 0 0 6.04 3.06c.49-.66.92-1.36 1.29-2.1-.71-.27-1.39-.59-2.04-.98.17-.13.34-.26.5-.4a14.23 14.23 0 0 0 12.16 0c.16.14.33.27.5.4-.65.39-1.34.71-2.05.98.37.74.8 1.44 1.29 2.1a19.9 19.9 0 0 0 6.05-3.06c.31-5.12-.53-9.55-3.5-13.52ZM8.02 15.2c-1.16 0-2.12-1.07-2.12-2.38 0-1.31.94-2.38 2.12-2.38 1.19 0 2.14 1.08 2.12 2.38 0 1.31-.94 2.38-2.12 2.38Zm7.96 0c-1.17 0-2.12-1.07-2.12-2.38 0-1.31.94-2.38 2.12-2.38 1.19 0 2.14 1.08 2.12 2.38 0 1.31-.93 2.38-2.12 2.38Z" />
    </svg>
  );
}

function GithubIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const BENEFITS = [
  {
    number: "01",
    title: "NO SIGN-UP, 100% PRIVATE",
    text: "No login, email, or password: download, open, and use. Everything runs on YOUR PC and your library stays on your disk — your gameplay never touches the cloud and there's no account to leak.",
  },
  {
    number: "02",
    title: "OPEN SOURCE (AGPL-3.0)",
    text: "Truly open source: anyone can read, audit, and contribute on GitHub. No black box — you trust it because you can SEE the app only does what it promises.",
  },
  {
    number: "03",
    title: "FREE, WITH YOUR OWN KEY",
    text: "The app is 100% free, with no subscription. AI runs on YOUR own key — you pay only the actual model cost, directly to the provider, with no middleman and no lock-in.",
  },
  {
    number: "04",
    title: "GAMEPLAY SPECIALIST",
    text: "The engine was built from scratch and tuned strictly for gameplay: it combines audio, motion, and vision to find clutches, fails, climaxes, and reactions — with precision generic clippers can't match.",
  },
];

const STEPS = [
  { number: "1", title: "INSTALL", text: "Download the right version for your OS and open Medusa Clip." },
  { number: "2", title: "CONNECT", text: "No sign-up: open the app and connect your AI key — OpenRouter, OpenAI, or Anthropic." },
  { number: "3", title: "CHOOSE", text: "Select a local video or paste a public gameplay link." },
  { number: "4", title: "PUBLISH", text: "Get 9:16 clips with title, karaoke captions, and automatic reframe." },
];

const FAQ = [
  {
    question: "ARE MY VIDEOS UPLOADED TO ANY SERVER?",
    answer: "No. Video processing and your clip library stay on your computer. There is no sign-up, account, or server on our end — your gameplay never leaves your PC.",
  },
  {
    question: "DO I NEED TO CREATE AN ACCOUNT?",
    answer: "No. Medusa Clip requires no sign-up: download, open, and use. No login, email, or password — just connect your AI key.",
  },
  {
    question: "IS MEDUSA CLIP OPEN SOURCE?",
    answer: "Yes, for real — under the AGPL-3.0 license. The code is public on GitHub for anyone to read, audit, modify, and contribute to. Derivative works must also remain open under the same license, keeping the software free.",
  },
  {
    question: "HOW CAN I SUPPORT THE PROJECT?",
    answer: "By sponsoring on GitHub Sponsors (monthly or one-time — you choose the amount), sharing it with fellow gamers, and contributing on GitHub (issues, ideas, code). Support is always optional, in the spirit of projects like Blender — the app stays free for everyone.",
  },
  {
    question: "DO I NEED AN INTERNET CONNECTION?",
    answer: "To talk to your AI provider and download videos via link, yes. Local files are still analyzed and rendered on your PC.",
  },
  {
    question: "WHICH AI PROVIDERS CAN I USE?",
    answer: "OpenRouter, OpenAI, or Anthropic (Claude). You pick the provider in the app and connect your key — if you already have credits on OpenAI or Anthropic, just use them. You can switch providers anytime.",
  },
  {
    question: "WHY USE MY OWN AI KEY?",
    answer: "Freedom and transparency. Your key stays on your device and talks directly to the provider — you control your spending and no AI traffic passes through our servers. That's what keeps the app free.",
  },
  {
    question: "HOW MUCH DOES EACH CLIP COST?",
    answer: "Pennies. In a test with the default models, a ~10-minute video generated 4 clips for a few cents total — around 1 cent per clip. Cost varies with the provider and model you choose and the video length, and is billed directly by the provider (OpenRouter, OpenAI, or Anthropic) to your key. The app charges nothing.",
  },
  {
    question: "WHAT MAKES THESE CLIPS BETTER THAN A GENERIC CLIPPER?",
    answer: "Medusa Clip is specialized in gameplay. Instead of treating everything like a talking-head video, it reads audio, motion, and frames to recognize what matters in gameplay: clutches, fails, climaxes, reactions, and on-screen action — including pure gameplay moments with no commentary.",
  },
  {
    question: "DOES IT WORK WITH ANY GAME?",
    answer: "Yes. The specialization is in gameplay, not a single title — it works with FPS, battle royale, survival, racing, MOBA, and more, detecting action, facecam, and the best moments.",
  },
];

function SectionTag({ children }: { children: React.ReactNode }) {
  return <div className="section-tag">{children}</div>;
}

export default function Home() {
  return (
    <>
      <header className="site-header">
        <nav className="nav shell-width" aria-label="Main navigation">
          <Link href="/" className="brand" aria-label="Medusa Clip — home">
            <MedusaLogo size={34} />
            <span>MEDUSA CLIP</span>
            <span className="beta-tag">BETA</span>
          </Link>

          <div className="nav-menu">
            <a href="#recursos">FEATURES</a>
            <a href="#exemplos">EXAMPLES</a>
            <a href="#download">DOWNLOAD</a>
            <a href="#custo">COST</a>
            <a href="#liberdade">OPEN SOURCE</a>
          </div>

          <div className="nav-actions">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="nav-icon is-github"
              aria-label="Medusa Clip GitHub"
              title="GitHub — view the code"
            >
              <GithubIcon size={18} />
            </a>
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="nav-icon is-discord"
              aria-label="Medusa Clip Discord"
              title="Discord — community"
            >
              <DiscordIcon size={20} />
            </a>
            <Link href="/apoiar" className="nav-login nav-donate">
              SUPPORT
            </Link>
          </div>

          <MobileNav />
        </nav>
      </header>

      <main>
        <section className="hero shell-width">
          <div className="hero-copy">
            <div className="eyebrow">BETA · OPEN SOURCE · NO SIGN-UP · 100% LOCAL</div>
            <h1>
              BUILT FOR
              <br />
              GAMEPLAY.
              <br />
              <span>YOUR BEST CLIPS.</span>
            </h1>
            <p className="hero-text">
              Generic clippers treat gameplay like any other video. Medusa Clip is
              specialized in gameplay: it finds the clutch, the fail, and the climax
              others miss. <strong>No sign-up, open source, and running on YOUR PC</strong> —
              with your own AI key, your gameplay never touches the cloud.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#download">
                DOWNLOAD FREE
              </a>
              <a className="button button-secondary" href="#como-funciona">
                HOW IT WORKS
              </a>
            </div>
            <p className="hero-note">FREE · OPEN SOURCE · NO SIGN-UP · MACOS · WINDOWS · LINUX</p>
          </div>

          <figure className="app-preview">
            <div className="window-bar">
              <span>MEDUSA-CLIP.APP</span>
              <span>LOCAL</span>
            </div>
            <video
              poster="/hero-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Demo of Medusa Clip generating gameplay clips"
            >
              <source src="/hero.webm" type="video/webm" />
              <source src="/hero.mp4" type="video/mp4" />
            </video>
            <figcaption>
              VIDEO GOES IN, GETS PROCESSED, AND STAYS ON YOUR COMPUTER.
            </figcaption>
          </figure>
        </section>

        <div className="proof-strip" aria-label="Key highlights">
          <div className="shell-width proof-strip-inner">
            <span>NO SIGN-UP</span>
            <span>OPEN SOURCE</span>
            <span>100% LOCAL</span>
            <span>FREE</span>
          </div>
        </div>

        <section className="section shell-width" id="recursos">
          <SectionTag>WHY MEDUSA CLIP</SectionTag>
          <div className="section-heading">
            <h2>BUILT FOR GAMEPLAY.<br />YOUR WAY, ON YOUR PC.</h2>
            <p>
              Generic tools treat gameplay like any other video and miss the best
              moment. Medusa Clip is specialized — and puts you in control:
              free, with your own AI key, nothing uploaded to the cloud.
            </p>
          </div>
          <div className="benefit-grid">
            {BENEFITS.map((benefit) => (
              <article className="benefit-card" key={benefit.number}>
                <span className="card-number">{benefit.number}</span>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section section-bordered shell-width" id="como-funciona">
          <SectionTag>FROM VIDEO TO CLIP</SectionTag>
          <div className="section-heading compact">
            <h2>FOUR STEPS.<br />ZERO UPLOADS.</h2>
          </div>
          <ol className="step-grid">
            {STEPS.map((step) => (
              <li key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section shell-width showcase-section" id="exemplos">
          <SectionTag>REAL EXAMPLES</SectionTag>
          <div className="section-heading">
            <h2>SEE THE CLIPS.<br />MADE BY THE ENGINE.</h2>
            <p>
              9:16 clips generated by Medusa Clip: automatic reframe, opening hook,
              and word-by-word karaoke captions. Unmute to listen.
            </p>
          </div>
          <div className="showcase-stage">
            <div className="phone-frame">
              <video
                poster="/cuts-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                controls
                preload="metadata"
                aria-label="Examples of vertical clips generated by Medusa Clip"
              >
                <source src="/cuts.webm" type="video/webm" />
                <source src="/cuts.mp4" type="video/mp4" />
              </video>
            </div>
          </div>
        </section>

        <section className="section shell-width download-section" id="download">
          <SectionTag>CHOOSE YOUR VERSION</SectionTag>
          <div className="section-heading">
            <h2>MEDUSA CLIP<br />ON YOUR SYSTEM.</h2>
            <p>
              Each build includes the app, the clipping engine, FFmpeg, and FFprobe.
              No Python installation or dependency setup required.
            </p>
          </div>

          <DownloadPicker />
          <p className="download-note">
            EACH INSTALLER ALREADY INCLUDES THE APP, CLIPPING ENGINE, FFMPEG, AND FFPROBE BUNDLED — AND IT&apos;S FREE. NO PYTHON, NO DEPENDENCIES.
            <br />
            FIRST LAUNCH: ON MACOS, RIGHT-CLICK THE APP → OPEN. ON WINDOWS, CLICK &quot;MORE INFO&quot; → RUN ANYWAY.
          </p>
        </section>

        <section className="section section-bordered shell-width" id="liberdade">
          <SectionTag>OPEN SOURCE AND IN YOUR CONTROL</SectionTag>
          <div className="section-heading">
            <h2>TRULY OPEN.<br />NO SIGN-UP, NO LOCK-IN.</h2>
            <p>
              Medusa Clip is <strong>open source (AGPL-3.0)</strong> and free — in the
              spirit of projects like Blender. The code is public on GitHub for
              anyone to read, audit, and contribute to. No account, no black box: your
              clips stay on your PC, your AI key stays in your control, your freedom
              stays intact. Want to help keep the project going? You can support it
              with a donation — always optional, never a paywall.
            </p>
          </div>
          <div className="hero-actions">
            <Link className="button button-primary" href="/apoiar">
              SUPPORT THE PROJECT
            </Link>
            <a
              className="button button-secondary"
              href="https://github.com/Edualnog/medusa-clip"
              target="_blank"
              rel="noopener noreferrer"
            >
              VIEW THE CODE
            </a>
          </div>
        </section>

        <section className="section shell-width pricing-section" id="custo">
          <div className="pricing-copy">
            <SectionTag>TRANSPARENT COST</SectionTag>
            <h2>PENNIES PER CLIP.<br />NO SURPRISES.</h2>
            <p>
              The app is free. The only cost is AI — on YOUR key (OpenRouter, OpenAI,
              or Anthropic), billed directly by the provider at pennies per clip. No
              subscription, no credits, no middleman. You choose the provider and the
              model: cheaper options cost even less.
            </p>
          </div>
          <div className="price-card">
            <span className="price-label">ACTUAL COST · YOUR KEY</span>
            <div className="price">
              ~$0.01 <span>/ CLIP</span>
            </div>
            <ul>
              <li>EXAMPLE: ~10 MIN VIDEO → 4 CLIPS FOR A FEW CENTS (DEFAULT MODELS)</li>
              <li>OPENROUTER, OPENAI, OR ANTHROPIC — YOUR CHOICE; CHEAPER OPTIONS COST LESS</li>
              <li>NO SUBSCRIPTION AND NO CREDITS: PAY THE PROVIDER DIRECTLY</li>
              <li>THE APP IS 100% FREE — AI COST IS YOURS AND TRANSPARENT</li>
            </ul>
            <a className="button button-primary" href="#download">
              DOWNLOAD FREE
            </a>
          </div>
        </section>

        <section className="section shell-width faq-section">
          <SectionTag>FREQUENTLY ASKED QUESTIONS</SectionTag>
          <div className="faq-list">
            {FAQ.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="section section-bordered shell-width community-section" id="comunidade">
          <SectionTag>COMMUNITY</SectionTag>
          <div className="section-heading compact">
            <h2>JOIN THE<br />COMMUNITY.</h2>
          </div>
          <div className="community-grid">
            <article className="community-card is-discord">
              <span className="community-icon">
                <DiscordIcon size={28} />
              </span>
              <h3>DISCORD</h3>
              <p>
                Ask questions, share your clips, suggest ideas, and talk directly with
                the people using and building Medusa Clip. It&apos;s the fastest way to
                reach us.
              </p>
              <a
                className="button button-discord"
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                JOIN DISCORD
              </a>
            </article>
            <article className="community-card is-github">
              <span className="community-icon">
                <GithubIcon size={26} />
              </span>
              <h3>GITHUB</h3>
              <p>
                Open source under AGPL-3.0. Drop a star, open issues, send PRs — or
                just audit the code and see that the app does exactly what it promises.
              </p>
              <a
                className="button button-primary"
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                VIEW ON GITHUB
              </a>
            </article>
          </div>
        </section>

        <section className="final-cta">
          <div className="shell-width final-cta-inner">
            <div>
              <span>MEDUSA CLIP FOR DESKTOP</span>
              <h2>YOUR NEXT CLIP<br />STARTS ON YOUR PC.</h2>
            </div>
            <a className="button button-dark" href="#download">
              VIEW VERSIONS
            </a>
          </div>
        </section>
      </main>

      <footer className="footer shell-width">
        <div className="footer-brand">
          <Link href="/" className="brand">
            <MedusaLogo size={28} />
            <span>MEDUSA CLIP</span>
            <span className="beta-tag">BETA</span>
          </Link>
          <a className="footer-support" href="mailto:suporte@medusaclip.com">
            SUPORTE@MEDUSACLIP.COM
          </a>
        </div>

        <div className="footer-center">
          <p>© 2026 MEDUSA CLIP · OPEN SOURCE (AGPL-3.0) · NO SIGN-UP</p>
          <a
            className="footer-badge"
            href="https://fazier.com/launches/www.medusaclip.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Medusa Clip on Fazier"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=launched&theme=dark"
              width={120}
              alt="Fazier badge"
            />
          </a>
        </div>

        <div className="footer-social">
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Medusa Clip Discord"
            title="Discord"
          >
            <DiscordIcon size={20} />
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Medusa Clip GitHub"
            title="GitHub"
          >
            <GithubIcon size={20} />
          </a>
          <a href="#download" className="footer-login">DOWNLOAD</a>
        </div>
      </footer>
    </>
  );
}
