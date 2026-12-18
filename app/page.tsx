// Dithered home (ported from Claude Design "Home v7").
// Server component: content comes from data/home.ts, canvases are small client components.
// The previous home lives in git history (components/* are untouched).

import KeycapCanvas from '@/components/home/KeycapCanvas';
import ProjectCover from '@/components/home/ProjectCover';
import SignalStrip from '@/components/home/SignalStrip';
import EmailTile from '@/components/home/EmailTile';
import OrgLogo from '@/components/home/OrgLogo';
import GithubGraph from '@/components/home/GithubGraph';
import WinCard from '@/components/home/WinCard';
import ContactForm from '@/components/home/ContactForm';
import SiteHeader from '@/components/home/SiteHeader';
import SimpleHome from '@/components/simple/SimpleHome';
import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import BuildProcess from '@/components/home/BuildProcess';
import Skills from '@/components/home/Skills';
import { siGithub } from 'simple-icons';
import { site, timeline, roles, homeProjects, wins, howIWork, signalPath } from '@/data/home';
import { PERSON_ID, SITE_URL, WEBSITE_ID, personNode, projectNode, seo, websiteNode } from '@/data/seo';

// LinkedIn's "in" mark (simple-icons dropped it)
const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';

export const metadata: Metadata = {
  title: { absolute: seo.title },
  alternates: { canonical: '/' },
};

// One @graph: the site, this profile page, the person it is about, and their projects.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    websiteNode(),
    {
      '@type': 'ProfilePage',
      '@id': `${SITE_URL}/#profile`,
      url: SITE_URL,
      name: seo.title,
      description: seo.description,
      inLanguage: 'en',
      isPartOf: { '@id': WEBSITE_ID },
      mainEntity: { '@id': PERSON_ID },
      about: { '@id': PERSON_ID },
      dateModified: new Date().toISOString(),
    },
    personNode(),
    ...homeProjects.map(projectNode),
  ],
};

function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <h2 className="font-pixel text-[40px] leading-none md:text-[56px]">
        {title}
      </h2>
      {note && <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-ink">{note}</p>}
    </div>
  );
}

export default function Home() {
  return (
    <>
    <JsonLd data={jsonLd} />
    {/* Dither view (default). The Simple view below is shown instead when the reader toggles it. */}
    <div className="simple:hidden">
    <main className="min-h-screen bg-paper text-ink">
      <SiteHeader page="home" />

      {/* ---------- Hero + About: who I am on the left, the keyboard on the right, principles underneath ---------- */}
      <section id="top" className="scroll-mt-16 border-b border-line">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_560px] xl:grid-cols-[minmax(0,1fr)_620px]">
          <div className="flex flex-col justify-center gap-5 px-4 py-8 sm:gap-6 sm:py-12 md:px-10 lg:py-14">
            <span className="inline-flex items-center gap-2 self-start border border-line bg-paper px-2.5 py-1 font-mono text-xs uppercase tracking-[0.08em]">
              <span className="h-2 w-2 animate-pulse bg-acc outline outline-1 outline-ink" />
              {site.status}
            </span>
            <h1 className="font-pixel text-[52px] leading-[0.92] tracking-[-0.01em] sm:text-[80px] xl:text-[96px]">
              Aditya{' '}
              <br />
              Mondal
            </h1>
            <div className="flex max-w-[640px] flex-col gap-2.5 sm:gap-3">
              <p className="text-lg leading-snug text-body sm:text-xl md:text-[22px]">
                {site.headline}{' '}
                <span className="bg-acc px-1 text-ink">{site.headlineHighlight}</span>.
              </p>
              <p className="text-[15px] leading-relaxed text-body sm:text-[17px]">{howIWork.intro}</p>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {site.showResume ? (
                <a href={site.resumeUrl} className="lift-btn lift-btn-primary border border-line bg-night flex h-11 items-center px-3 text-sm font-semibold sm:h-12 sm:px-5 sm:text-[15px] text-snow">
                  Résumé ↓
                </a>
              ) : (
                <a href="#contact" className="lift-btn lift-btn-primary border border-line bg-night flex h-11 items-center px-3 text-sm font-semibold sm:h-12 sm:px-5 sm:text-[15px] text-snow">
                  Get in touch ↓
                </a>
              )}
              {/* up to 1280px: icon-only squares (the hero is two columns from 768px, so text buttons would wrap); wider: text buttons */}
              {[
                { label: 'GitHub', href: site.github, path: siGithub.path },
                { label: 'LinkedIn', href: site.linkedin, path: LINKEDIN_PATH },
              ].map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${l.label} (opens in a new tab)`}
                  title={l.label}
                  className="lift-btn flex h-11 w-11 items-center justify-center border border-line bg-paper text-sm font-semibold sm:h-12 sm:w-12 xl:w-auto xl:px-5 xl:text-[15px]"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="xl:hidden">
                    <path d={l.path} />
                  </svg>
                  <span aria-hidden="true" className="hidden xl:inline">{l.label} ↗</span>
                </a>
              ))}
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] text-muted-ink">
              <span>Based in <span className="text-ink">{site.location}</span></span>
              <span aria-hidden="true">·</span>
              <a href={`mailto:${site.email}`} className="u-link text-ink">{site.email}</a>
            </p>
          </div>

          <div className="flex flex-col border-t border-line md:border-l md:border-t-0 lg:border-r">
            {/* tablets and up: half of a two-column hero. Phones: below the text; the canvas keeps its 380px size (the keys scale with it) but the empty strips
                above and below the cluster are cropped, so the block is 300px */}
            <div className="relative h-[300px] overflow-hidden sm:h-[460px] md:h-full md:min-h-[460px] lg:min-h-[540px]">
              <KeycapCanvas className="absolute inset-x-0 top-[-16px] h-[380px] w-full sm:top-0 sm:h-full" />
            </div>
          </div>
        </div>

      </section>

      {/* ---------- Experience ---------- */}
      <section id="experience" className="scroll-mt-16 mx-auto max-w-[1440px] px-4 pb-10 pt-20 md:px-10 md:pb-12 md:pt-24">
        <SectionHead title="Experience" />
        <div className="mt-10">
          <SignalStrip segments={timeline} />
        </div>
        <div className="mt-10 border-t border-line">
          <a
            href="#contact"
            className="grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-b border-line bg-acc px-2 py-4 md:grid-cols-[64px_160px_40px_minmax(0,1fr)_auto] md:gap-x-4 md:py-5"
          >
            <span className="hidden font-mono text-sm md:block">Next</span>
            <span className="hidden font-mono text-sm md:block">2026 onward</span>
            {/* empty logo slot: your company here */}
            <span aria-hidden="true" className="row-span-2 grid h-10 w-10 place-items-center border border-dashed border-line font-mono text-sm md:row-span-1">?</span>
            <span className="text-[17px] leading-snug md:text-xl">
              <span className="block font-semibold md:inline">Software Engineer · AI Engineer</span>
              <span className="block md:inline"><span className="hidden md:inline">, </span>your team?</span>
            </span>
            <span className="col-start-2 font-mono text-xs uppercase tracking-[0.08em] md:col-start-auto">Open to work →</span>
          </a>
          {roles.map((r) => (
            <div
              key={r.n}
              className="row-hover grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-b border-line px-2 py-4 md:grid-cols-[64px_160px_40px_minmax(0,1fr)_auto] md:gap-x-4 md:py-5"
            >
              <span className="hidden font-mono text-sm text-muted-ink md:block">{r.n}</span>
              <span className="hidden font-mono text-sm md:block">{r.when}</span>
              {/* every logo in the same square, in its own column, so the rows line up */}
              <span className="row-span-2 h-10 w-10 md:row-span-1">
                {r.logo ? <OrgLogo logo={r.logo} variant="tile" /> : <span aria-hidden="true" className="grid h-full w-full place-items-center bg-[#E4E3DB] font-mono text-sm">{r.org[0]}</span>}
              </span>
              {/* phones: title and company on their own lines; desktop: one line */}
              <span className="text-[17px] leading-snug md:text-xl">
                <span className="block font-semibold md:inline">{r.title}</span>
                <span className="block text-muted-ink md:inline"><span className="hidden md:inline"> · </span>{r.org}</span>
              </span>
              {/* location in italic sans, so it reads apart from the mono job type */}
              <span className="col-start-2 flex flex-col gap-1 text-muted-ink md:col-start-auto md:flex-row md:items-center md:gap-5">
                <span className="font-mono text-xs uppercase tracking-[0.08em] md:order-2">
                  <span className="md:hidden">{r.when} · </span>
                  {r.kind}
                </span>
                <span className="text-[13px] italic md:order-1">{r.location}</span>
              </span>
            </div>
          ))}
        </div>
        {site.showGithubGraph && (
          <div className="mt-10">
            <GithubGraph user={site.githubUser} />
          </div>
        )}
      </section>

      {/* ---------- Skills ---------- */}
      <section id="skills" className="scroll-mt-16 mx-auto max-w-[1440px] px-4 py-10 md:px-10 md:py-12">
        <SectionHead title="Skills" note="What I build with" />
        <Skills />
      </section>

      {/* ---------- Projects ---------- */}
      <section id="projects" className="scroll-mt-16 mx-auto max-w-[1440px] px-4 py-10 md:px-10 md:py-12">
        <SectionHead title="Projects" note="Hover a cover to run it" />
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
          {homeProjects.map((p) => (
            <article key={p.slug} className="lift-card flex flex-col border border-line bg-paper">
              <div className="flex h-10 items-center justify-between bg-night px-4 font-mono text-xs tracking-[0.06em] text-snow">
                <span>
                  {p.n} / {p.name.toLowerCase()}
                </span>
                <span>{p.tag}</span>
              </div>
              <div className="border-b border-line">
                <ProjectCover kind={p.slug} label={p.coverLabel} />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-pixel text-[34px] leading-none">{p.name}</h3>
                  {p.badge && (
                    <span className="bg-acc px-[7px] py-[3px] font-mono text-[11px] uppercase tracking-[0.08em]">{p.badge}</span>
                  )}
                </div>
                <p className="text-base leading-normal text-body">{p.description}</p>
                <p className="font-mono text-xs text-muted-ink">{p.stack}</p>
                <div className="mt-auto flex flex-wrap gap-5 pt-2 font-mono text-[13px]">
                  <Link href={`/projects/${p.id}`} className="u-link inline-flex min-h-11 items-center">
                    Case study →
                  </Link>
                  {p.live && (
                    <a href={p.live} target="_blank" rel="noreferrer" className="u-link inline-flex min-h-11 items-center">
                      Live ↗
                    </a>
                  )}
                  {p.code && (
                    <a href={p.code} target="_blank" rel="noreferrer" className="u-link inline-flex min-h-11 items-center">
                      Code ↗
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- Wins ---------- */}
      <section id="wins" className="scroll-mt-16 mx-auto max-w-[1440px] px-4 py-10 md:px-10 md:py-12">
        <SectionHead title="Wins" note="Hover to celebrate" />
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          {wins.map((w) => (
            <WinCard key={w.title} {...w} />
          ))}
        </div>
      </section>

      {/* ---------- How I build ---------- */}
      <section id="stack" className="scroll-mt-16 mx-auto max-w-[1440px] px-4 pb-20 pt-10 md:px-10 md:pb-24 md:pt-12">
        <SectionHead title={signalPath.title} note={signalPath.note} />
        <BuildProcess />
      </section>

      {/* ---------- Contact ---------- */}
      <section id="contact" className="scroll-mt-16 bg-night text-snow">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-4 py-20 md:px-10 md:py-24">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#8A8980]">Contact</p>
          <h2 className="max-w-[980px] font-pixel text-[44px] leading-[1.02] md:text-[72px]">
            Got something to ship? <span className="bg-acc px-2 text-ink">Let’s talk!</span>
          </h2>
          <ContactForm />
          {site.showResume && (
            <div className="flex flex-wrap gap-3">
              <a href={site.resumeUrl} className="lift-btn-dark border border-snow bg-paper flex h-11 items-center px-3 text-sm font-semibold sm:h-12 sm:px-5 sm:text-[15px] text-ink">
                Résumé ↓
              </a>
            </div>
          )}
          <div className="grid grid-cols-2 border-t border-l border-[#3A3934] font-mono text-sm md:grid-cols-4">
            <EmailTile email={site.email} className="col-span-2 md:col-span-4" />
            {[
              { k: 'GitHub', href: site.github },
              { k: 'LinkedIn', href: site.linkedin },
              { k: 'Twitter / X', href: site.twitter },
              { k: 'Discord', href: site.discord },
            ].map((s) => (
              <a
                key={s.k}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between border-r border-b border-[#3A3934] px-4 py-5 hover:bg-acc hover:text-ink"
              >
                {s.k} <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
          <footer className="flex flex-wrap justify-between gap-3 font-mono text-xs text-[#8A8980]">
            <span>© {new Date().getFullYear()} {site.name}</span>
          </footer>
        </div>
      </section>
    </main>
    </div>
    <div className="hidden simple:block">
      <SimpleHome />
    </div>
    </>
  );
}
