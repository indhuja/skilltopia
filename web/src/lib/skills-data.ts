export type Skill = {
  name: string;
  count: string;
  repo: string;
  installed?: boolean;
};


/**
 * Real skills from https://www.skills.sh/, captured 2026-08-23.
 * Static snapshot — re-scrape to refresh the install counts.
 */
export const skillRows: Skill[][] = [
  [
    { name: "find-skills", count: "3.1M", repo: "vercel-labs/skills" },
    { name: "grill-me", count: "939.1K", repo: "mattpocock/skills" },
    { name: "frontend-design", count: "807.6K", repo: "anthropics/skills" },
    {
      name: "improve-codebase-architecture",
      count: "771.0K",
      repo: "mattpocock/skills",
      installed: true,
    },
    { name: "tdd", count: "744.8K", repo: "mattpocock/skills" },
    { name: "agent-browser", count: "715.0K", repo: "vercel-labs/agent-browser" },
    {
      name: "vercel-react-best-practices",
      count: "654.9K",
      repo: "vercel-labs/agent-skills",
    },
    { name: "handoff", count: "649.5K", repo: "mattpocock/skills" },
  ],
  [
    { name: "prototype", count: "633.8K", repo: "mattpocock/skills" },
    {
      name: "web-design-guidelines",
      count: "566.2K",
      repo: "vercel-labs/agent-skills",
      installed: true,
    },
    { name: "microsoft-foundry", count: "545.6K", repo: "microsoft/azure-skills" },
    { name: "teach", count: "510.0K", repo: "mattpocock/skills" },
    {
      name: "remotion-best-practices",
      count: "490.7K",
      repo: "remotion-dev/skills",
    },
    { name: "domain-modeling", count: "472.2K", repo: "mattpocock/skills" },
    { name: "codebase-design", count: "458.6K", repo: "mattpocock/skills" },
    { name: "diagnosing-bugs", count: "452.2K", repo: "mattpocock/skills" },
  ],
  [
    { name: "caveman", count: "452.0K", repo: "juliusbrussee/caveman" },
    { name: "anti-ui-slop", count: "439.0K", repo: "uizze.com" },
    {
      name: "hyperframes-cli",
      count: "422.7K",
      repo: "heygen-com/hyperframes",
      installed: true,
    },
    { name: "implement", count: "409.6K", repo: "mattpocock/skills" },
    { name: "code-review", count: "392.2K", repo: "mattpocock/skills" },
    {
      name: "supabase-postgres-best-practices",
      count: "364.0K",
      repo: "supabase/agent-skills",
    },
    { name: "skill-creator", count: "359.6K", repo: "anthropics/skills" },
    { name: "shadcn", count: "271.7K", repo: "shadcn/ui" },
  ],
];
