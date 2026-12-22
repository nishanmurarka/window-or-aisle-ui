import js from "typescript-eslint";

export default js.config(
  { ignores: ["dist", "node_modules", "test-results", "playwright-report"] },
  ...js.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports" },
      ],
    },
  },
);
