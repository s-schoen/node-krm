import importPlugin from "eslint-plugin-import";
import globals from "globals";
import tsParser from "@typescript-eslint/parser";
import eslintJs from "@eslint/js";
import eslintTs from "typescript-eslint";
import prettier from "eslint-config-prettier";

const tsFiles = ["**/*.ts"];

const languageOptions = {
  globals: {
    ...globals.node,
  },
  ecmaVersion: 2021,
  sourceType: "module",
};

const customTypescriptConfig = {
  files: tsFiles,
  plugins: {
    import: importPlugin,
    "import/parsers": tsParser,
  },
  languageOptions: {
    ...languageOptions,
    parser: tsParser,
    parserOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
  },
  settings: {
    "import/parsers": {
      "@typescript-eslint/parser": [".ts"],
    },
  },
  rules: {
    "no-unused-vars": "off",
    ...prettier.rules,
  },
};

const recommendedTypeScriptConfigs = [
  ...eslintTs.configs.recommended.map((config) => ({
    ...config,
    files: tsFiles,
  })),
  ...eslintTs.configs.stylistic.map((config) => ({
    ...config,
    files: tsFiles,
  })),
];

export default [
  { ignores: ["docs/*", "build/*", "dist/*"] }, // global ignores
  eslintJs.configs.recommended,
  ...recommendedTypeScriptConfigs,
  customTypescriptConfig,
];
