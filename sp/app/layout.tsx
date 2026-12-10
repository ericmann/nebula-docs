import type { LayoutProps } from "spacepress/app";
import "./app.css";

// The layout draws its own chrome. Under a block theme SpacePress otherwise renders the theme's header and footer
// and skips this layout (docs/platform/sextant-digest.md, "Block templates").
export const template = "blank";

// tools/session.mjs and tools/lib/browser.mjs read data-member-status ("none" | "pending" | "active") and
// data-acting-as from this element. Phase 1 fills them from the actor.
export default async function RootLayout(props: LayoutProps) {
  return (
    <div className="shell" data-member-status="none">
      <main id="main" className="main">
        {props.children}
      </main>
    </div>
  );
}
