// The editor's own not-found and error messages (docs/SPEC.md 6.3, 8 Phase 8), drawn inside #nebula-root when the
// document cannot be read: the same words as the server's 404 and error pages, never saying whether the document is
// missing or forbidden, and no error text. A Reload button tries again. createElement and textContent only (rule 11).

export const NOT_FOUND_TITLE = "Page not found";
export const NOT_FOUND_TEXT = "The page does not exist, or you do not have access to it.";
export const ERROR_TITLE = "Something went wrong";
export const ERROR_TEXT = "Your documents are safe. Try again in a moment.";

export type ErrorKind = "not_found" | "error";

export function showErrorNotice(root: HTMLElement, kind: ErrorKind, reload: () => void = () => window.location.reload()): HTMLElement {
  root.querySelector(":scope > .nebula-error-notice")?.remove();
  const box = document.createElement("section");
  box.className = "nebula-error-notice";
  box.setAttribute("role", "alert");
  box.dataset.kind = kind;
  const title = document.createElement("h2");
  title.textContent = kind === "not_found" ? NOT_FOUND_TITLE : ERROR_TITLE;
  const text = document.createElement("p");
  text.textContent = kind === "not_found" ? NOT_FOUND_TEXT : ERROR_TEXT;
  const actions = document.createElement("p");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Reload";
  button.addEventListener("click", () => reload());
  const home = document.createElement("a");
  home.href = "/home/";
  home.textContent = "Go to your documents";
  actions.appendChild(button);
  actions.appendChild(document.createTextNode(" "));
  actions.appendChild(home);
  box.appendChild(title);
  box.appendChild(text);
  box.appendChild(actions);
  Object.assign(box.style, { maxWidth: "560px", margin: "48px auto", padding: "0 16px", fontFamily: '"Geist", sans-serif', color: "#16181D" });
  root.prepend(box);
  return box;
}
