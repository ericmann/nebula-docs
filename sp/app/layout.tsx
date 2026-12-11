import type { LayoutProps } from "spacepress/app";
import { visitor } from "../platform/actor";
import { stopViewAs } from "../actions/members";
import { ActingBar } from "../components/actingBar";
import "./app.css";

// The layout draws its own chrome. Under a block theme SpacePress otherwise renders the theme's header and footer
// and skips this layout (docs/platform/sextant-digest.md, "Block templates").
export const template = "blank";

// tools/session.mjs and tools/lib/browser.mjs read data-member-status ("none" | "pending" | "active") and
// data-acting-as from this element; data-visitor and data-viewing-as carry the same facts in this app's own words.
// A component cannot render <body>, so they sit on the outermost element.
export default async function RootLayout(props: LayoutProps) {
  const v = await visitor(props);
  let memberStatus = "none";
  if (v.kind === "ok") memberStatus = "active";
  if (v.kind === "waiting") memberStatus = "pending";
  const acting = v.actingName;
  return (
    <div className="shell" data-member-status={memberStatus} data-acting-as={acting ? acting : ""} data-visitor={v.kind} data-viewing-as={acting ? acting : undefined}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {acting ? (
        <ActingBar name={acting}>
          <form action={stopViewAs} className="acting-form">
            <button type="submit" className="button">
              Return to your account
            </button>
          </form>
        </ActingBar>
      ) : null}
      <main id="main" className="main" tabIndex={-1}>
        {props.children}
      </main>
    </div>
  );
}
