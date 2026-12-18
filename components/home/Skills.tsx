import {
  siCplusplus, siDocker, siDrizzle, siExpress, siFastapi, siGit, siGooglecloud, siJavascript, siModelcontextprotocol,
  siMongodb, siNextdotjs, siNodedotjs, siPostgresql, siPrisma, siPydantic, siPytest, siPython, siReact, siTypescript,
  type SimpleIcon,
} from 'simple-icons';
import {
  ArrowDownUp, Bot, Braces, BrainCircuit, ClipboardCheck, Database, DatabaseZap, ScanSearch, Webhook, Workflow, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { skills, type SkillIconKey } from '@/data/home';

// Brand marks from Simple Icons; ideas without a logo (RAG, Webhooks...) get a Lucide line icon.
// Every icon is drawn in currentColor, so they all match the text and follow the theme.
const ICONS: Record<SkillIconKey, SimpleIcon | LucideIcon> = {
  typescript: siTypescript, javascript: siJavascript, python: siPython, cplusplus: siCplusplus, sql: Database,
  llm: BrainCircuit, agent: Bot, tool: Wrench, mcp: siModelcontextprotocol, rag: DatabaseZap, vector: ScanSearch, rerank: ArrowDownUp, evals: ClipboardCheck,
  node: siNodedotjs, express: siExpress, fastapi: siFastapi, pydantic: siPydantic, next: siNextdotjs, react: siReact, rest: Braces, webhook: Webhook,
  postgres: siPostgresql, mongodb: siMongodb, prisma: siPrisma, drizzle: siDrizzle,
  git: siGit, docker: siDocker, cicd: Workflow, gcp: siGooglecloud, pytest: siPytest,
};

export function SkillIcon({ icon, className = '' }: { icon: SkillIconKey; className?: string }) {
  const i = ICONS[icon];
  if ('path' in i) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
        <path d={i.path} />
      </svg>
    );
  }
  const Line = i;
  return <Line aria-hidden="true" strokeWidth={1.75} className={className} />;
}

/** The Skills grid of the dither view: one row per group, a tile per skill. */
export default function Skills() {
  return (
    <div>
      {skills.map((g) => (
        <div
          key={g.group}
          className="grid grid-cols-1 gap-2.5 border-b border-line py-4 sm:gap-3 sm:px-2 sm:py-5 md:grid-cols-[200px_minmax(0,1fr)] md:items-center md:gap-6"
        >
          <h3 className="font-mono text-xs uppercase tracking-[0.08em] text-muted-ink">{g.group}</h3>
          <ul className="flex flex-wrap gap-1.5 sm:gap-2.5">
            {g.items.map((s) => (
              <li
                key={s.name}
                className="flex h-9 items-center gap-2 border border-line bg-paper px-2.5 font-mono text-xs transition-colors hover:bg-acc hover:text-coal sm:h-11 sm:gap-2.5 sm:px-3.5 sm:text-[13px]"
              >
                <SkillIcon icon={s.icon} className="h-[15px] w-[15px] shrink-0 sm:h-[18px] sm:w-[18px]" />
                {s.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
