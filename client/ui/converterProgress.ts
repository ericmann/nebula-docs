// The converter's one-time loading line (docs/SPEC.md 6.6 "Converter loading"): "Preparing the converter (one time)"
// in a role="status" element while the worker and its binary load for the first time. The caller feeds it from
// client/convert/converter.ts's onConverterLoading. createElement and textContent only (rule 11).

export const PREPARING_TEXT = "Preparing the converter (one time)";

export type ConverterProgress = { element: HTMLElement; set: (loading: boolean) => void };

export function createConverterProgress(host: HTMLElement): ConverterProgress {
  const element = document.createElement("p");
  element.className = "nebula-converter-progress";
  element.setAttribute("role", "status");
  Object.assign(element.style, { margin: "8px 0", fontFamily: '"Geist", sans-serif', fontSize: "13px", color: "#5B616E" });
  element.hidden = true;
  host.appendChild(element);
  return {
    element,
    set: (loading: boolean) => {
      element.textContent = loading ? PREPARING_TEXT : "";
      element.hidden = !loading;
    },
  };
}
