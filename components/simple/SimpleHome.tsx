// Simple view of the home page: white, one narrow readable column, accent used only for highlights.
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import ContactForm from '@/components/home/ContactForm';
import GithubGraph from '@/components/home/GithubGraph';
import OrgLogo from '@/components/home/OrgLogo';
import { SimpleFooter, SimpleNav } from './SimpleChrome';
import { SkillIcon } from '@/components/home/Skills';
import { homeProjects, howIWork, roles, signalPath, site, skills, wins } from '@/data/home';

function H2({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

const Pill = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-md border border-[#EAEAEA] bg-[#FAFAFA] px-2 py-0.5 text-[12px] text-[#555]">{children}</span>
);

export default function SimpleHome() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <SimpleNav />
      <main id="s-top" className="mx-auto flex max-w-[720px] flex-col gap-16 px-5 pb-20 pt-14">
        {/* Intro */}
        <section className="flex flex-col gap-5">
          <span className="inline-flex items-center gap-2 self-start rounded-full border border-[#EAEAEA] px-3 py-1 text-[13px] text-[#555]">
            <span className="h-2 w-2 rounded-full bg-acc ring-1 ring-ink/40" />
            Open to work · {site.location}
          </span>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Hi, I’m Aditya Mondal</h1>
          <p className="text-lg leading-relaxed text-[#444]">
            {site.headline} <span className="rounded bg-acc px-1 text-ink">{site.headlineHighlight}</span>.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <a href="#s-contact" className="rounded-lg bg-night px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-acc hover:text-ink">
              Get in touch
            </a>
            {site.showResume && (
              <a href={site.resumeUrl} className="rounded-lg border border-[#E5E5E5] px-4 py-2.5 text-sm font-medium transition-colors hover:border-ink">
                Résumé
              </a>
            )}
            <a href={site.github} target="_blank" rel="noreferrer" className="rounded-lg border border-[#E5E5E5] px-4 py-2.5 text-sm font-medium transition-colors hover:border-ink">
              GitHub
            </a>
          </div>
        </section>

        {/* About */}
        <section className="flex flex-col gap-4">
          <H2 id="s-about">About</H2>
          <p className="text-[16px] leading-relaxed text-[#444]">{howIWork.intro}</p>
        </section>

        {/* Work */}
        <section className="flex flex-col gap-5">
          <H2 id="s-work">Work experience</H2>
          <ul className="flex flex-col">
            {roles.map((r) => (
              <li key={r.n} className="flex items-center gap-4 border-b border-[#F0F0F0] py-3.5 last:border-0">
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-[#EAEAEA] bg-[#FAFAFA] text-sm font-semibold">
                  {r.logo ? <OrgLogo logo={r.logo} variant="avatar" /> : r.org[0]}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{r.org}</span>
                  <span className="text-[14px] text-[#666]">{r.title}</span>
                </span>
                <span className="ml-auto flex shrink-0 flex-col text-right text-[13px] tabular-nums text-[#777]">
                  <span>{r.when}</span>
                  <span className="text-[12px] italic text-[#999]">{r.location}</span>
                </span>
              </li>
            ))}
          </ul>
          {site.showGithubGraph && <GithubGraph user={site.githubUser} variant="simple" />}
        </section>

        {/* Skills */}
        <section className="flex flex-col gap-5">
          <H2 id="s-skills">Skills</H2>
          <dl className="flex flex-col">
            {skills.map((g) => (
              <div key={g.group} className="flex flex-col gap-2 border-b border-[#F0F0F0] py-3.5 last:border-0 sm:flex-row sm:gap-4">
                <dt className="w-36 shrink-0 pt-1 text-[13px] font-medium text-[#777]">{g.group}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {g.items.map((s) => (
                    <span key={s.name} className="inline-flex items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-[#FAFAFA] px-2 py-1 text-[13px] text-[#444]">
                      <SkillIcon icon={s.icon} className="h-3.5 w-3.5 shrink-0" />
                      {s.name}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Projects */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <H2 id="s-projects">Projects</H2>
            <p className="text-[15px] text-[#666]">Things I’ve built and shipped. Two of them won hackathons.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {homeProjects.map((p) => (
              <article key={p.id} className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#EAEAEA] transition-colors hover:border-ink">
                <Link href={`/projects/${p.id}`} className="relative block aspect-[16/10] overflow-hidden border-b border-[#EAEAEA] bg-[#FAFAFA]">
                  <Image src={p.image} alt={`${p.name} screenshot`} fill sizes="(min-width: 640px) 340px, 100vw" className="object-cover object-top" />
                </Link>
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{p.name}</h3>
                    {p.badge && <span className="rounded-md bg-acc px-1.5 py-0.5 text-[11px] font-medium">{p.badge}</span>}
                  </div>
                  <p className="text-[14px] leading-relaxed text-[#555]">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.stack.split(' · ').filter((x) => !x.startsWith('[')).map((t) => <Pill key={t}>{t}</Pill>)}
                  </div>
                  <div className="mt-auto flex gap-2 pt-2 text-[13px] font-medium">
                    <Link href={`/projects/${p.id}`} className="rounded-md bg-night px-3 py-2 text-white hover:bg-acc hover:text-ink">Case study</Link>
                    {p.live && (
                      <a href={p.live} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] px-3 py-2 hover:border-ink">
                        Website <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Hackathons */}
        <section className="flex flex-col gap-5">
          <H2>Hackathon wins</H2>
          <ul className="flex flex-col gap-4 border-l border-[#EAEAEA] pl-5">
            {wins.map((w) => (
              <li key={w.title} className="relative flex flex-col gap-1">
                <span aria-hidden="true" className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border border-line bg-acc" />
                <span className="text-[13px] text-[#777]">{w.badge}</span>
                <span className="font-medium">{w.title}</span>
                <span className="text-[14px] leading-relaxed text-[#555]">{w.body}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* How I build */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <H2 id="s-ship">How I build</H2>
            <p className="text-[15px] text-[#666]">{signalPath.intro}</p>
          </div>
          <ol className="flex flex-col">
            {signalPath.phases.map((p, i) => (
              <li key={p.k} className="flex gap-4 border-b border-[#F0F0F0] py-4 last:border-0">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-night text-[12px] font-semibold tabular-nums text-white">{i + 1}</span>
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-[15px] leading-relaxed text-[#444]">
                    <strong className="font-semibold text-ink">{p.k}.</strong> {p.line}
                  </p>
                  <p className="text-[13px] text-[#666]">
                    Output: <span className="rounded bg-acc px-1 text-ink">{p.out}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.tools.map((t) => <Pill key={t}>{t}</Pill>)}
                    {p.ai.map((t) => <Pill key={t}>{t}</Pill>)}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Contact */}
        <section className="flex flex-col gap-4">
          <H2 id="s-contact">Get in touch</H2>
          <p className="text-[15px] leading-relaxed text-[#555]">
            Got something to ship? Leave your email and a line about it. Let’s talk!
          </p>
          <ContactForm variant="light" />
        </section>
      </main>
      <SimpleFooter />
    </div>
  );
}
