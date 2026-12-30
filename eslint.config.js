import react from "eslint-plugin-react";
export default [
  {
    files: ["**/*.{jsx,js}"],
    plugins: { react },
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        "window sessionStorage document URL FileReader crypto Intl console FormData confirm setTimeout clearTimeout location Blob"
          .split(" ")
          .map((k) => [k, "readonly"]),
      ),
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-key": "error",
    },
  },
];
