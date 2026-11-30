import { useState } from "react";
import { Box, CircleHelp, Download, Folder, Minus, Plus } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

const HEADING = {
  title: "Frequently Asked Questions",
  description:
    "What Skilltopia does, which agents it writes to, and what happens to your machine when you click Install.",
};

/** Question copy lives here so all the words are in one place, as in `Features`. */
const CATEGORIES = [
  {
    id: "general",
    label: "General",
    icon: CircleHelp,
    items: [
      {
        question: "What is a skill, exactly?",
        answer:
          "A skill is a folder with a SKILL.md file and whatever scripts or reference files go with it. Your agent reads it when the task matches. Skilltopia treats that folder as a package — versioned, described, and installable — instead of something you copy by hand.",
      },
      {
        question: "Is Skilltopia free?",
        answer:
          "Yes. It's free, MIT-licensed, open source, and needs no account. Download it from GitHub Releases. Recently viewed catalog pages are cached locally so the app opens instantly, but searching and installing need a connection.",
      },
      {
        question: "Where do the skills come from?",
        answer:
          "The live catalog comes from skills.sh, which indexes public repositories that publish skills. A daily job enriches each entry with a summary, topics, the source repository, a SKILL.md preview, related skills, and install trends — so you see what a skill is before you install it.",
      },
      {
        question: "How do I know a skill is safe?",
        answer:
          "You read it first. Every catalog entry links the source repository and shows its audit metadata and a SKILL.md preview before you install. Skills are plain files that your agent reads, but they can ship scripts — so treat an unfamiliar skill the way you'd treat any dependency and read it before you trust it.",
      },
    ],
  },
  {
    id: "install",
    label: "Installing",
    icon: Download,
    items: [
      {
        question: "What does Install actually do?",
        answer:
          "It runs the open-source skills CLI for you — npx skills add — pointed at the agents you picked, which fetches the skill and writes the folder into each agent's skills directory. Skilltopia builds and runs that one command so you don't have to; nothing else is executed on your behalf.",
      },
      {
        question: "Do I need anything installed first?",
        answer:
          "Node.js 20 or newer, because installs run through npx. If an install fails with a permissions or shell-scope error, that's usually npx not being reachable.",
      },
      {
        question: "Which platforms are supported?",
        answer:
          "macOS on Apple Silicon and Intel, Windows, and Linux as an AppImage — all published on GitHub Releases. There's also a web build for browsing the catalog, which hands you the install command to paste rather than running it.",
      },
      {
        question: "macOS won't let me open the app. Why?",
        answer:
          "It isn't signed or notarized yet, so Gatekeeper blocks the first launch. Move Skilltopia.app into Applications and run xattr -dr com.apple.quarantine /Applications/Skilltopia.app once, then open it normally. Signing and notarization are on the way.",
      },
      {
        question: "Do I still need the terminal?",
        answer:
          "Not in the desktop app — browsing, installing, and removing are all clicks, and Skilltopia runs the underlying command itself. In the browser it can't write to your disk, so it copies the install command for you to paste instead.",
      },
      {
        question: "How do I remove a skill?",
        answer:
          "Pick the agents to remove it from and Skilltopia deletes it there — the other agents keep theirs. To pull in a newer version of a skill, install it again from the catalog.",
      },
      {
        question: "What if the skill is already there?",
        answer:
          "Nothing gets clobbered. When a folder of that name already exists for an agent, Skilltopia reports a conflict for that agent, leaves the existing files untouched, and carries on with the rest — so a partial run never puts you in a half-changed state.",
      },
    ],
  },
  {
    id: "agents",
    label: "Agents",
    icon: Box,
    items: [
      {
        question: "Which agents are supported?",
        answer:
          "Over 70, including Claude Code, Codex, Cursor, and GitHub Copilot. Skilltopia carries a registry of where each agent keeps its skills and how to detect it, so you pick the agent instead of hunting for the path. The registry comes from the open-source vercel-labs/skills project.",
      },
      {
        question: "Can I install to every agent at once?",
        answer:
          "Yes. Install universally to write to every detected agent, or expand the provider list and pick specific ones.",
      },
      {
        question: "How does cross-agent sync work?",
        answer:
          "Pick a skill you've already installed and send it to other agents. Skilltopia links each agent's skills folder to the one copy on disk rather than duplicating the files, so updating that skill updates it everywhere at once — and removing the original leaves the others pointing at nothing.",
      },
      {
        question: "What if an agent isn't detected?",
        answer:
          "Point Skilltopia at the directory yourself and it's treated like any other provider from then on.",
      },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    icon: Folder,
    items: [
      {
        question: "What's a project-scoped install?",
        answer:
          "Skills installed into a specific repository rather than your home directory, so they travel with the project and stay out of your global set.",
      },
      {
        question: "Do project skills get committed to git?",
        answer:
          "They land in the project's skills directory like any other file. Commit them to share the setup with your team, or gitignore them to keep it personal.",
      },
      {
        question: "Can one project differ from another?",
        answer:
          "Yes. Each project install is its own copy of the files, independent of your global skills and of every other project, so two repositories can hold different versions of the same skill without conflict.",
      },
      {
        question: "Does this work with a team?",
        answer:
          "Commit the project's skills folder and everyone who clones the repository gets the same set — no install step for them at all.",
      },
    ],
  },
] as const;

export function Faq() {
  const [activeId, setActiveId] = useState<string>(CATEGORIES[0].id);

  const active =
    CATEGORIES.find((category) => category.id === activeId) ?? CATEGORIES[0];

  return (
    // `overflow-clip` keeps the two dot washes, which deliberately hang past
    // the section's edges, from widening the page on narrow viewports.
    <section className="relative flex w-full flex-col items-center gap-6 self-stretch overflow-clip px-4 pt-16 pb-24 sm:px-6 md:pb-48">
      <div className="relative flex w-full flex-col items-center gap-6">
        <div className="flex w-full max-w-[720px] flex-col items-center gap-5 text-center md:gap-6">
          <h2 className="font-display text-secondary text-pretty tracking-[-0.4px] text-3xl md:text-4xl lg:text-[2.5rem] leading-tight">{HEADING.title}</h2>
          <p className="text-muted/80 text-base leading-[150%] tracking-[-0.4px] text-balance max-w-[640px]">{HEADING.description}</p>
        </div>

        {/* Wraps rather than scrolls: every category stays reachable on a phone
            without introducing a second scroll axis. */}
        <div
          role="tablist"
          aria-label="FAQ categories"
          className="flex sm:bg-chip  max-w-full flex-wrap items-center justify-center gap-1.5 rounded-3xl p-1.5 sm:rounded-full"
        >
          {CATEGORIES.map((category) => {
            const isActive = category.id === activeId;
            const Icon = category.icon;

            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(category.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200",
                  "focus-visible:ring-teal focus-visible:ring-2 focus-visible:outline-none",
                  isActive
                    ? "bg-ink text-caption"
                    : "text-subtle bg-chip hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-3.5 shrink-0" />
                {category.label}
              </button>
            );
          })}
        </div>

        <Accordion
          // Remounting per category resets the open row, so switching tabs
          // never leaves a stale panel expanded.
          key={active.id}
          multiple={false}
          className="mt-2 flex w-full max-w-2xl flex-col gap-2.5"
        >
          {active.items.map((item) => (
            <AccordionItem
              key={item.question}
              value={item.question}
              className={cn(
                "border-hairline hover:bg-(image:--dots) data-open:bg-(image:--dots) bg-caption overflow-hidden rounded-3xl border transition-colors duration-300",
                "hover:bg-card-surface data-open:bg-card-surface",
              )}
            >
              <AccordionTrigger
                className={cn(
                  "group/faq text-subtle items-center gap-4 rounded-none px-5 py-4 text-base font-medium hover:no-underline sm:px-6",
                  "hover:text-ink aria-expanded:text-ink",
                  "**:data-[slot=accordion-trigger-icon]:hidden",
                )}
              >
                <span className="min-w-0 text-sm leading-snug text-balance sm:text-base">
                  {item.question}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "bg-black text-ink flex size-6 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                    "group-aria-expanded/faq:bg-white group-aria-expanded/faq:text-black",
                  )}
                >
                  <Plus className="size-3 group-aria-expanded/faq:hidden" />
                  <Minus className="hidden size-3 group-aria-expanded/faq:block" />
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-3 pt-0 pb-3 sm:px-1.5 sm:pb-1.5">
                <p className="bg-black text-secondary/80 rounded-2xl px-5 py-4 text-base leading-relaxed">
                  {item.answer}
                </p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
