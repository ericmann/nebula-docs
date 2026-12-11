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
  code_wrong: "That join code is not right. Ask an admin for the current one.",
  already_joined: "You have already asked to join.",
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
  if (state.result) {
    return (
      <div className="narrow">
        <h1 className="page-title">Request sent</h1>
        <p>An admin must approve your request before you can open documents.</p>
        <p>
          <a href="/">Check again</a>
        </p>
      </div>
    );
  }
  const v = await visitor(props);
  if (v.kind !== "unjoined") redirect("/");
  const errors = state.error ? sentences(state.error.message) : [];
  return (
    <div className="narrow">
      <h1 className="page-title">Join the organization</h1>
      <p>Type the join code an admin gave you. An admin approves each request.</p>
      <form action={join} className="stack">
        <label>
          Join code
          <input id="joinCode" name="joinCode" type="text" required maxLength={config.limits.titleMax} />
        </label>
        <label>
          Your name
          <input id="displayName" name="displayName" type="text" required defaultValue={v.name} maxLength={config.limits.titleMax} />
        </label>
        {errors.map((e) => (
          <p role="alert">{e}</p>
        ))}
        <div>
          <button type="submit" className="primary">
            Ask to join
          </button>
        </div>
      </form>
    </div>
  );
}
