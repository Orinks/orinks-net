import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [".next/**", ".cloudflare/**", "dist/**", "convex/_generated/**", "node_modules/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals"),
  {
    // The rule reads app/ to learn which addresses are pages. Since the
    // translated pages' app/[lang]/ arrived, its first segment matches every
    // one-segment address, so it flagged plain links to /contact and the
    // like that it never flagged before. A plain <a> to a page is fine here.
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
];

export default eslintConfig;
