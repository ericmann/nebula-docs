// The local harness (docs/SPEC.md section 4): the same client code on a static page, with the in-memory server.
import type { Editor } from "@tiptap/core";
import { mount } from "../../client/main";
import { getServer, setServer } from "../../client/platform/server";
import { createMemoryServer, emptyHead, type MemoryServer } from "./memoryServer";

declare global {
  interface Window {
    nebulaHarness?: {
      mounted: boolean;
      editor: Editor | null;
      server: MemoryServer;
      failNext: (method: string, code: string) => void;
      setHead: MemoryServer["setHead"];
      setLockHolder: MemoryServer["setLockHolder"];
      calls: () => string[];
      emptyHead: typeof emptyHead;
      getServer: typeof getServer;
    };
  }
}

const server = createMemoryServer();
setServer(server);
window.nebulaHarness = {
  mounted: false,
  editor: null,
  server,
  failNext: server.failNext,
  setHead: server.setHead,
  setLockHolder: server.setLockHolder,
  calls: server.calls,
  emptyHead,
  getServer,
};

const root = document.getElementById("nebula-root");
if (root) {
  const handle = mount(root);
  window.nebulaHarness.editor = handle.editor;
  window.nebulaHarness.mounted = true;
}
