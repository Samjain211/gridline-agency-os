import { defineConfig, loadEnv } from "vite";

function isPublicKey(key) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  try {
    const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url"));
    return payload.role === "anon" && payload.ref === "cildbfjdgkkeiwpjiopj";
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
  const url = env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  const key = env.VITE_SUPABASE_ANON_KEY;
  if (url !== "https://cildbfjdgkkeiwpjiopj.supabase.co" || !isPublicKey(key)) {
    throw new Error("Check Agency OS project URL and public Supabase key.");
  }
  return {
    envPrefix: "GRIDLINE_PUBLIC_",
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(key),
    },
  };
});
