// Types for pandoc-wasm's environment-agnostic core (node_modules/pandoc-wasm/src/core.js), which its package
// "exports" do not expose; tools/build-client.mjs aliases "pandoc-wasm-core" to that file for the worker build.
declare module "pandoc-wasm-core" {
  export type PandocConvertResult = {
    stdout: string;
    stderr: string;
    warnings: unknown[];
    files: Record<string, Blob>;
    mediaFiles: Record<string, Blob>;
  };
  export type PandocInstance = {
    convert(options: Record<string, unknown>, stdin: string | null, files: Record<string, Blob | string>): Promise<PandocConvertResult>;
    query(options: Record<string, unknown>): unknown;
  };
  export function createPandocInstance(wasmBinary: ArrayBuffer | Uint8Array): Promise<PandocInstance>;
}
