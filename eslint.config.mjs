import globals from "globals";
export default [
  {
    languageOptions: {
      sourceType: "script",
      globals: {
        ...globals.browser,
        fflate: "readonly",
        maplibregl: "readonly",
        Mp4Muxer: "readonly",
      },
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "no-redeclare": "error",
      "no-constant-condition": "error",
      "no-fallthrough": "error",
      "no-self-assign": "error",
    },
  },
];
