import type { PageProps } from "spacepress/app";
import { redirect, useFormState } from "spacepress/app";
import { config } from "../../lib/config";
import { visitor } from "../../platform/actor";
import { join } from "../../actions/members";

export const access = "authenticated";
export const metadata = { title: "Join" };

const MESSAGES: Record<string, string> = {
  name_empty: "Enter your name as others will see it.",
  name_too_long: "Your name is too long.",
  already_joined: "You have already joined.",
  not_set_up: "The organization is not set up yet.",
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

export default async function Join(props: PageProps) {
  const state = useFormState(join);
  // Joining is open: the new member is active at once, and "/" sends an active member to the library.
  if (state.result) redirect("/");
  const v = await visitor(props);
  if (v.kind !== "unjoined") redirect("/");
  const errors = state.error ? sentences(state.error.message) : [];
  return (
    <div className="narrow">
      <h1 className="page-title">Choose your name</h1>
      <p>This is the name other people see beside your documents and comments. You can open documents as soon as you join.</p>
      <form action={join} className="stack">
        <label>
          Your name
          <input id="displayName" name="displayName" type="text" required defaultValue={v.name} maxLength={config.limits.titleMax} />
        </label>
        {errors.map((e) => (
          <p role="alert">{e}</p>
        ))}
        <div>
          <button type="submit" className="primary">
            Join and open the library
          </button>
        </div>
      </form>
    </div>
  );
}
