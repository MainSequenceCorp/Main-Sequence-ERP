import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv, promisify } from "node:util";
import { loadEnv } from "vite";

const execFileAsync = promisify(execFile);
const defaultCheckout = "../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5";

export function resolveApiCheckout(siteRoot: string, setting?: string) {
  return path.resolve(siteRoot, setting?.trim() || defaultCheckout);
}

export async function launchSettings(siteRoot: string) {
  const file = path.join(siteRoot, ".local/erp/dev-stack.env");
  let settings: NodeJS.ProcessEnv = {};
  try {
    settings = parseEnv(await readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const env = { ...settings, ...process.env };
  if (env.VITE_FINANCE_ENABLED === undefined) {
    const value = loadEnv("development", siteRoot, "VITE_FINANCE_ENABLED").VITE_FINANCE_ENABLED;
    if (value !== undefined) env.VITE_FINANCE_ENABLED = value;
  }
  return env;
}

// Only the full operator launcher has a checkout. An HTTP probe cannot infer
// the serving revision from a package version or from a local directory.
export async function checkoutDescription(root: string) {
  const git = async (...args: string[]) => {
    const { stdout } = await execFileAsync("git", ["--no-optional-locks", ...args], {
      cwd: root, timeout: 5000,
    });
    return stdout.trim();
  };
  try {
    const [top, revision] = (await git("rev-parse", "--show-toplevel", "HEAD")).split("\n");
    if (top === root && /^[0-9a-f]{40,64}$/.test(revision)) {
      const dirty = await git("status", "--porcelain", "--untracked-files=normal");
      return `ERP API checkout: ${root} (HEAD ${revision}, working tree ${dirty ? "dirty" : "clean"})`;
    }
  } catch {
    // A source archive or missing Git must not hide the HTTP diagnostic.
  }
  return `ERP API checkout: ${root} (revision and working tree unverified)`;
}
