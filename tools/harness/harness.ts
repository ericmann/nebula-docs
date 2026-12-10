// The local harness (docs/SPEC.md section 4): the same client code on a static page, with no publish.
import { mount } from "../../client/main";

declare global {
  interface Window {
    nebulaHarness?: { mounted: boolean };
  }
}

const root = document.getElementById("nebula-root");
if (root) {
  mount(root);
  window.nebulaHarness = { mounted: true };
}
