// The persistent "Not saved" notice after the last retry (docs/SPEC.md 6.4 "Saving"), with "Download a copy":
// the document as an .html file built in the browser and handed over through a Blob URL, with no server call.
import { noticeBox, noticeButton, type NoticeHandle } from "./conflictNotice";

export function showFailureNotice(desk: HTMLElement, sheet: HTMLElement, onDownload: () => void): NoticeHandle {
  const box = noticeBox(desk, sheet, "nebula-failure-notice");
  const text = document.createElement("span");
  const strong = document.createElement("strong");
  strong.textContent = "Not saved";
  text.appendChild(strong);
  text.appendChild(document.createTextNode(" Your changes have not reached the server. Keep this page open, or download a copy."));
  box.appendChild(text);
  box.appendChild(noticeButton("Download a copy", onDownload));
  return { element: box, remove: () => box.remove() };
}

export function downloadFile(fileName: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
