// Waits for the document fonts (docs/SPEC.md 6.5 "Fonts"): every face the editor uses is loaded before the first
// page paints, so pagination measures real metrics. The faces are declared in client/ui/fonts.css.
const FACES: string[] = [
  '400 16px "Source Serif 4"',
  'italic 400 16px "Source Serif 4"',
  '600 16px "Source Serif 4"',
  'italic 600 16px "Source Serif 4"',
  '400 16px "Geist"',
  '500 16px "Geist"',
  '600 16px "Geist"',
  '400 16px "Geist Mono"',
];

export async function fontsReady(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  for (const face of FACES) {
    try {
      await document.fonts.load(face);
    } catch {
      // A face that fails to load leaves the others; the sheet still shows.
    }
  }
  await document.fonts.ready;
}
