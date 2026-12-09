import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import typescriptEslint from "typescript-eslint";

// Rules from typescript-eslint's strict-type-checked preset, applied on top of the
// Next.js presets (which already register the @typescript-eslint plugin).
const strictTypeCheckedRules = Object.assign(
  {},
  ...typescriptEslint.configs.strictTypeChecked.map((presetEntry) => presetEntry.rules ?? {}),
);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      ...strictTypeCheckedRules,
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  {
    // shadcn/ui components are generated vendor code (`pnpm dlx shadcn add ...`);
    // they are kept as generated so they can be re-added or updated by the CLI.
    files: ["src/components/ui/**"],
    rules: Object.fromEntries(
      [
        ...Object.keys(strictTypeCheckedRules),
        "@typescript-eslint/consistent-type-imports",
        "@typescript-eslint/no-misused-promises",
        "@typescript-eslint/restrict-template-expressions",
      ].map((ruleName) => [ruleName, "off"]),
    ),
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/lib/supabase/database.types.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
