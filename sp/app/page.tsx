import type { PageProps } from "spacepress/app";
import { redirect } from "spacepress/app";
import { config } from "../lib/config";
import { visitor } from "../platform/actor";
import * as org from "../data/org";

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
  return (
    <div className="landing">
      <h1 className="page-title">{config.labels.product}</h1>
      <p>A paged word processor that lives in your own Space.</p>
      <p>
        <a href="/__spacefast/sign-in?return=/" className="button primary">
          Sign in
        </a>
      </p>
    </div>
  );
}
