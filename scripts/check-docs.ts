import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT_DOCS = ["README.md", "AGENTS.md", "GLOSSARY.md", "tests/README.md"];
const PATH_ROOTS = [
  "app",
  "lib",
  "components",
  "docs",
  "drizzle",
  "scripts",
  "tests",
  "public",
] as const;
const ROOT_FILE_EXTENSIONS = new Set([
  "ts",
  "tsx",
  "mts",
  "mjs",
  "js",
  "cjs",
  "json",
  "md",
  "yaml",
  "yml",
  "sql",
  "css",
]);
const PLACEHOLDER_PATTERN = /[<>\[\]*{}…]|\.\.\./;
const IGNORED_PATH_PREFIXES = [
  "tests/e2e/.artifacts",
  ".next",
  "node_modules",
];
const HYPOTHETICAL_ROOT_FILES = new Set(["GLOSSARY-MAP.md"]);
const PNPM_BUILTINS = new Set([
  "add",
  "audit",
  "bin",
  "config",
  "create",
  "deploy",
  "dlx",
  "env",
  "exec",
  "help",
  "i",
  "import",
  "init",
  "install",
  "licenses",
  "link",
  "list",
  "ls",
  "outdated",
  "pack",
  "patch",
  "patch-commit",
  "prune",
  "publish",
  "rebuild",
  "remove",
  "rm",
  "root",
  "run",
  "server",
  "setup",
  "store",
  "unlink",
  "up",
  "update",
  "upgrade",
  "why",
]);

export type DocsCheckResult = {
  files: number;
  links: number;
  paths: number;
  scripts: number;
  errors: string[];
};

type Line = { number: number; text: string };

function listMarkdownFiles(root: string): string[] {
  const files = ROOT_DOCS.filter((rel) => existsSync(join(root, rel)));

  const walk = (dir: string): void => {
    if (!existsSync(dir) || !statSync(dir).isDirectory()) return;
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".md")) {
        files.push(relative(root, full));
      }
    }
  };

  walk(join(root, "docs"));
  return [...new Set(files)].sort();
}

function splitFences(text: string): { visible: Line[]; code: Line[] } {
  const visible: Line[] = [];
  const code: Line[] = [];
  let fence: string | null = null;

  text.split(/\r?\n/).forEach((line, index) => {
    const number = index + 1;
    const trimmed = line.trimStart();
    const marker = trimmed.match(/^(`{3,}|~{3,})/);

    if (marker) {
      const char = marker[1][0];
      fence = fence === char ? null : char;
      return;
    }

    if (fence) code.push({ number, text: line });
    else visible.push({ number, text: line });
  });

  return { visible, code };
}

function headingSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function collectHeadings(lines: Line[]): Set<string> {
  const result = new Set<string>();
  const seen = new Map<string, number>();

  for (const line of lines) {
    const match = line.text.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!match) continue;

    const base = headingSlug(match[1]);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    result.add(count === 0 ? base : `${base}-${count}`);
  }

  return result;
}

function extractInlineCode(text: string): string[] {
  const spans: string[] = [];
  for (const match of text.matchAll(/`([^`\n]+)`/g)) spans.push(match[1]);
  return spans;
}

function isExternalTarget(target: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target);
}

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isIgnoredPath(path: string): boolean {
  return IGNORED_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

function rootFileCandidates(token: string): string[] {
  const results: string[] = [];
  for (const match of token.matchAll(/\.?[A-Za-z0-9][A-Za-z0-9_.-]*\.[A-Za-z0-9]+/g)) {
    const value = match[0];
    const index = match.index ?? 0;
    const before = token[index - 1];
    const after = token[index + value.length];

    if (before && /[\w/.-]/.test(before)) continue;
    if (after && /[\w/.-]/.test(after)) continue;

    const extension = value.split(".").pop()?.toLowerCase() ?? "";
    if (!ROOT_FILE_EXTENSIONS.has(extension)) continue;
    if (value.startsWith(".") && !value.startsWith(".env.")) continue;

    results.push(value);
  }
  return results;
}

export function checkDocs(rootDir: string = process.cwd()): DocsCheckResult {
  const root = resolve(rootDir);
  const packageJson = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  ) as { scripts?: Record<string, string> };
  const scripts = new Set(Object.keys(packageJson.scripts ?? {}));
  const files = listMarkdownFiles(root);
  const rootStems = new Set(
    readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name.replace(/\.[^.]+$/, "")),
  );

  const errors: string[] = [];
  const headingCache = new Map<string, Set<string>>();
  let linkCount = 0;
  let pathCount = 0;
  let scriptCount = 0;

  const headingsFor = (absPath: string): Set<string> => {
    const cached = headingCache.get(absPath);
    if (cached) return cached;
    const parsed = splitFences(readFileSync(absPath, "utf8"));
    const headings = collectHeadings(parsed.visible);
    headingCache.set(absPath, headings);
    return headings;
  };

  const checkScriptToken = (
    token: string,
    file: string,
    lineNumber: number,
  ): void => {
    for (const match of token.matchAll(/\bpnpm\s+([A-Za-z0-9:_-]+)/g)) {
      const subcommand = match[1];
      if (subcommand === "run") {
        const runMatch = token.slice(match.index + match[0].length).match(/^\s+([A-Za-z0-9:_-]+)/);
        if (runMatch) {
          scriptCount += 1;
          if (!scripts.has(runMatch[1])) {
            errors.push(
              `${file}:${lineNumber}: unknown pnpm script "${runMatch[1]}"`,
            );
          }
        }
        continue;
      }
      if (PNPM_BUILTINS.has(subcommand)) continue;
      scriptCount += 1;
      if (!scripts.has(subcommand)) {
        errors.push(
          `${file}:${lineNumber}: unknown pnpm script "${subcommand}"`,
        );
      }
    }
  };

  const checkInlineToken = (
    token: string,
    file: string,
    lineNumber: number,
  ): void => {
    checkScriptToken(token, file, lineNumber);

    const pathRegex = new RegExp(
      `\\b(?:${PATH_ROOTS.join("|")})\\/[A-Za-z0-9_.\\-/\\[\\]<>*{}@]+`,
      "g",
    );
    for (const match of token.matchAll(pathRegex)) {
      const value = match[0];
      const index = match.index ?? 0;
      const before = token[index - 1];
      if (before && /[@/]/.test(before)) continue;
      if (PLACEHOLDER_PATTERN.test(value)) continue;
      if (isIgnoredPath(value)) continue;

      pathCount += 1;
      if (!existsSync(resolve(root, value))) {
        errors.push(`${file}:${lineNumber}: missing repo path "${value}"`);
      }
    }

    for (const candidate of rootFileCandidates(token)) {
      if (HYPOTHETICAL_ROOT_FILES.has(candidate)) continue;
      if (isIgnoredPath(candidate)) continue;
      if (!rootStems.has(candidate.replace(/\.[^.]+$/, ""))) continue;
      pathCount += 1;
      if (!existsSync(resolve(root, candidate))) {
        errors.push(`${file}:${lineNumber}: missing root file "${candidate}"`);
      }
    }
  };

  for (const rel of files) {
    const abs = resolve(root, rel);
    const text = readFileSync(abs, "utf8");
    const { visible, code } = splitFences(text);

    for (const line of visible) {
      for (const token of extractInlineCode(line.text)) {
        checkInlineToken(token, rel, line.number);
      }
    }
    for (const line of code) {
      checkScriptToken(line.text, rel, line.number);
    }

    for (const line of visible) {
      const withoutCode = line.text.replace(/`[^`\n]*`/g, "");
      for (const match of withoutCode.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
        let rawTarget = match[1].trim();
        if (rawTarget.startsWith("<") && rawTarget.includes(">")) {
          rawTarget = rawTarget.slice(1, rawTarget.indexOf(">"));
        } else {
          rawTarget = rawTarget.split(/\s+/)[0] ?? rawTarget;
        }
        if (!rawTarget || isExternalTarget(rawTarget)) continue;

        linkCount += 1;
        const hashIndex = rawTarget.indexOf("#");
        const rawPath =
          hashIndex === -1 ? rawTarget : rawTarget.slice(0, hashIndex);
        const rawHash =
          hashIndex === -1 ? "" : rawTarget.slice(hashIndex + 1);
        const pathPart = decodePath(rawPath);
        const hash = decodePath(rawHash).toLowerCase();

        const targetAbs = pathPart.startsWith("/")
          ? resolve(root, pathPart.slice(1))
          : pathPart
            ? resolve(dirname(abs), pathPart)
            : abs;

        if (!existsSync(targetAbs)) {
          errors.push(
            `${rel}:${line.number}: missing link target "${rawTarget}"`,
          );
          continue;
        }

        if (hash && targetAbs.endsWith(".md") && existsSync(targetAbs)) {
          const headings = headingsFor(targetAbs);
          if (!headings.has(hash)) {
            errors.push(
              `${rel}:${line.number}: missing heading "#${rawHash}" in "${rawPath || rel}"`,
            );
          }
        }
      }
    }
  }

  return {
    files: files.length,
    links: linkCount,
    paths: pathCount,
    scripts: scriptCount,
    errors,
  };
}

const invokedPath = process.argv[1];
if (
  invokedPath &&
  import.meta.url === pathToFileURL(resolve(invokedPath)).href
) {
  const result = checkDocs();
  if (result.errors.length > 0) {
    console.error(
      `docs check failed with ${result.errors.length} error(s):\n` +
        result.errors.map((error) => `- ${error}`).join("\n"),
    );
    process.exitCode = 1;
  } else {
    console.log(
      `docs check passed: ${result.files} files, ${result.links} links, ` +
        `${result.paths} paths, ${result.scripts} script references`,
    );
  }
}
