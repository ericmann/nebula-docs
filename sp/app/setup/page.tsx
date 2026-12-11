import type { PageProps } from "spacepress/app";
import { redirect, useFormState } from "spacepress/app";
import { config } from "../../lib/config";
import { visitor } from "../../platform/actor";
import * as org from "../../data/org";
import { setupOrg } from "../../actions/org";

export const access = "authenticated";
export const metadata = { title: "Set up Nebula Docs" };

const MESSAGES: Record<string, string> = {
  org_empty: "Enter the organization's name.",
  org_too_long: "The organization's name is too long.",
  name_empty: "Enter your name as others will see it.",
  name_too_long: "Your name is too long.",
  code_too_short: "The join code is too short.",
  code_too_long: "The join code is too long.",
  already_set_up: "The organization is already set up.",
};

function sentences(message: string): string[] {
  const out: string[] = [];
  for (const code of message.split(",")) {
    const text = MESSAGES[code.trim()];
    if (text) out.push(text);
  }
  if (out.length === 0) out.push(message);
  return out;
}

export default async function Setup(props: PageProps) {
  const state = useFormState(setupOrg);
  if (state.result) {
    return (
      <div className="narrow">
        <h1 className="page-title">Nebula Docs is ready</h1>
        <p>You are the first admin. Share the join code with the people you want to invite.</p>
        <p>
          <a href="/home/" className="button primary">
            Go to your documents
          </a>
        </p>
      </div>
    );
  }
  const existing = await org.find();
  // Setup happens once; afterwards / sends each visitor where they belong (home, join or the waiting page).
  if (existing !== null) redirect("/");
  const v = await visitor(props);
  if (v.kind === "anonymous") redirect("/");
  const errors = state.error ? sentences(state.error.message) : [];
  return (
    <div className="narrow">
      <h1 className="page-title">Set up Nebula Docs</h1>
      <p>Name the organization and choose a join code. You become its first admin.</p>
      <form action={setupOrg} className="stack">
        <label>
          Organization name
          <input id="orgName" name="orgName" type="text" required maxLength={config.limits.titleMax} />
        </label>
        <label>
          Your name
          <input id="displayName" name="displayName" type="text" required defaultValue={v.name} maxLength={config.limits.titleMax} />
        </label>
        <label>
          Join code
          <input id="joinCode" name="joinCode" type="text" required minLength={config.join.codeMinLength} maxLength={config.limits.titleMax} />
          <span className="muted">At least {String(config.join.codeMinLength)} characters. People type it to ask to join.</span>
        </label>
        {errors.map((e) => (
          <p role="alert">{e}</p>
        ))}
        <div>
          <button type="submit" className="primary">
            Create organization
          </button>
        </div>
      </form>
    </div>
  );
}
