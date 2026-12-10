import js from "@eslint/js";
import tseslint from "typescript-eslint";

// docs/SPEC.md section 3, rules 1 to 3: the pure cores take time as nowMs and use no randomness.
export default tseslint.config(js.configs.recommended, ...tseslint.configs.recommended, {
  files: ["sp/lib/**/*.ts", "client/lib/**/*.ts"],
  rules: {
    "no-restricted-globals": ["error", { name: "Date", message: "The pure core takes time as nowMs. See docs/SPEC.md section 3." }, { name: "performance", message: "No clock in the pure core." }],
    "no-restricted-properties": ["error", { object: "Math", property: "random", message: "No randomness in the pure core." }],
  },
});
