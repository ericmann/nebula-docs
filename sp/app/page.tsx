import type { PageProps } from "spacepress/app";
import { redirect } from "spacepress/app";
import { config } from "../lib/config";
import { visitor } from "../platform/actor";
import * as org from "../data/org";
import { Logo } from "../components/rail";

// One of the two public files (docs/SPEC.md section 3, rule 8).
export const access = "anyone";

export const metadata = { title: "Nebula Docs" };

export default async function Home(props: PageProps) {
  const v = await visitor(props);
  if (v.kind === "ok") redirect("/home/");
  if (v.kind === "unjoined") {
    const existing = await org.find();
    if (existing === null) redirect("/setup/");
    redirect("/join/");
  }
  if (v.kind === "waiting") {
    return (
      <div className="narrow">
        <h1 className="page-title">Waiting for approval</h1>
        <p>Your request to join is waiting. An admin of the organization must approve it before you can open documents.</p>
        <p className="muted">Come back to this page later; it updates when you are approved.</p>
      </div>
    );
  }
  if (v.kind === "off") {
    return (
      <div className="narrow">
        <h1 className="page-title">Account deactivated</h1>
        <p>Your account in this organization is deactivated. Ask an admin to reactivate it.</p>
      </div>
    );
  }
  const signIn = "/__spacefast/sign-in?return=/";
  const fresh = (await org.find()) === null;
  return (
    <div className="landing">
      <header className="landing-bar">
        <div className="landing-brand">
          <Logo />
          <span>{config.labels.product}</span>
        </div>
        <a href={signIn} className="button">
          Sign in with Spacefast
        </a>
      </header>
      <div className="landing-desk">
        <article className="landing-sheet">
          <h1 className="landing-title">Write on the page you will print.</h1>
          <p className="landing-lede">{config.labels.product} is a word processor with real pages, kept by one organization for its own people.</p>
          <p>
            The page you type on has a size, margins, a header, a footer and a page number, and it is the same page that comes out of the printer. Share a document,
            comment in its margin, go back to any earlier version, and take it home as a Word file. Nothing here is public.
            <sup>
              <a href="#landing-note" aria-label="Footnote 1">
                1
              </a>
            </sup>
          </p>
          <p className="landing-action">
            <a href={signIn} className="button primary">
              Sign in with Spacefast
            </a>
          </p>
          <h2 className="landing-heading">What happens next</h2>
          {fresh ? (
            <ol className="landing-steps">
              <li>Sign in with your Spacefast account.</li>
              <li>Name your organization. Nobody has set this Space up yet, so you become its first admin.</li>
              <li>Load the demo data to look around, or start a blank document.</li>
            </ol>
          ) : (
            <ol className="landing-steps">
              <li>Sign in with your Spacefast account.</li>
              <li>Check the name other people will see beside your work.</li>
              <li>Open the library. There is no code to type and nobody to wait for.</li>
            </ol>
          )}
          <p id="landing-note" className="landing-note">
            <sup>1</sup> There are no public links to a document. Every reader has signed in.
          </p>
          <p className="landing-folio">1</p>
        </article>
        <figure className="landing-figure">
          <img
            src="/landing/editor.webp"
            width="1800"
            height="1027"
            alt="The editor: an outline with page numbers on the left, a page with a heading, a table and a footnote in the middle, and comment threads beside the text they are about."
          />
          <figcaption>The editor, with its outline, ruler and pages, and comments beside the words they are about.</figcaption>
        </figure>
      </div>
    </div>
  );
}
