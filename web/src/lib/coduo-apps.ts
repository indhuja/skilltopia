/**
 * Coduo's apps, for the footer's sibling cards and the "Also try" badge
 * (harvested from Mico's landing, 9448c3c). Each site hides itself, shows the
 * first two that remain, and the badge promotes the first. When a product
 * ships, add it here in the skill template so every later site lists it.
 */
export interface CoduoApp {
  id: string
  /** The badge's "Also try <name> for Mac". */
  name: string
  /** The footer card's bold line. */
  label: string
  blurb: string
  href: string
  /** Under `public/`. */
  icon: string
}

export const CODUO_APPS: CoduoApp[] = [
  { id: "gitsu", name: "Gitsu", label: "Gitsu.app", blurb: "Linear for GitHub", href: "https://gitsu.app", icon: "coduo-apps/gitsu.png" },
  { id: "shareling", name: "Shareling", label: "Shareling.app", blurb: "Share & save links", href: "https://shareling.app", icon: "coduo-apps/shareling.png" },
  { id: "mico", name: "Mico", label: "Mico", blurb: "Window fan for macOS", href: "https://www.coduo.co/mico", icon: "coduo-apps/mico.svg" },
]

export const siblings = CODUO_APPS.filter((app) => app.id !== "skilltopia").slice(0, 2)

/** The product's Gitback board: feature requests, changelog, feedback. */
export const GITBACK_BOARD = "https://gitback.us/b/indhuja/skilltopia/"
