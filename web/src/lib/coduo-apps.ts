import gitsu from "@/assets/coduo-apps/gitsu.png?image"
import mico from "@/assets/coduo-apps/mico.svg?image"
import shareling from "@/assets/coduo-apps/shareling.png?image"
import type { SiteImageFile } from "@/images/site-image"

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
  icon: SiteImageFile
}

export const CODUO_APPS: CoduoApp[] = [
  { id: "gitsu", name: "Gitsu", label: "Gitsu.app", blurb: "Linear for GitHub", href: "https://gitsu.app", icon: gitsu },
  { id: "shareling", name: "Shareling", label: "Shareling.app", blurb: "Share & save links", href: "https://shareling.app", icon: shareling },
  { id: "mico", name: "Mico", label: "Mico", blurb: "Window fan for macOS", href: "https://www.coduo.co/mico", icon: mico },
]

export const siblings = CODUO_APPS.filter((app) => app.id !== "skilltopia").slice(0, 2)

/** The product's Gitback board: feature requests, changelog, feedback. */
export const GITBACK_BOARD = "https://gitback.us/b/indhuja/skilltopia/"
