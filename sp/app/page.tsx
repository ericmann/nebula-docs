import { config } from "../lib/config";

// One of the two public files (docs/SPEC.md section 3, rule 8).
export const access = "anyone";

export const metadata = { title: "Nebula Docs" };

export default async function Home() {
  return (
    <div className="landing">
      <h1>{config.labels.product}</h1>
      <p>A word processor that lives in your own Space.</p>
      <p>
        <a href="/__spacefast/sign-in?return=/">Sign in</a>
      </p>
    </div>
  );
}
