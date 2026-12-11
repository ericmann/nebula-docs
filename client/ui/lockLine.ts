// The line above the sheet while another person holds the editing lock (docs/SPEC.md 6.4 "Lock"):
// "<name> is editing. You can read and comment." and, only when the server sent caps.breakLock, Take over.
// createElement and textContent only (rule 11).
export type LockLine = {
  show: (holderName: string, canTakeOver: boolean) => void;
  hide: () => void;
};

export function createLockLine(desk: HTMLElement, sheet: HTMLElement, onTakeOver: () => void): LockLine {
  const line = document.createElement("div");
  line.className = "nebula-lock-line";
  line.setAttribute("role", "status");
  line.hidden = true;
  Object.assign(line.style, {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    margin: "0 auto 12px",
    padding: "6px 12px",
    border: "1px solid #EAD48A",
    borderRadius: "6px",
    background: "#FFF8DB",
    color: "#16181D",
    fontFamily: '"Geist", sans-serif',
    fontSize: "13px",
  });
  line.style.display = "none";
  const text = document.createElement("span");
  const take = document.createElement("button");
  take.type = "button";
  take.textContent = "Take over";
  Object.assign(take.style, {
    height: "28px",
    padding: "0 10px",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    background: "#FFFFFF",
    color: "#16181D",
    font: "inherit",
    cursor: "pointer",
  });
  take.addEventListener("click", onTakeOver);
  line.appendChild(text);
  line.appendChild(take);
  desk.insertBefore(line, sheet);

  return {
    show: (holderName: string, canTakeOver: boolean) => {
      const name = holderName.trim() === "" ? "Someone" : holderName;
      text.textContent = `${name} is editing. You can read and comment.`;
      take.hidden = !canTakeOver;
      line.style.width = sheet.style.width;
      line.hidden = false;
      line.style.display = "flex";
    },
    hide: () => {
      line.hidden = true;
      line.style.display = "none";
    },
  };
}
