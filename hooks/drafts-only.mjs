#!/usr/bin/env node
/**
 * PreToolUse hook: when the SAM Agent subagent tries to write a file, allow it only for a new file
 * inside the drafts folder. The drafts folder is drafts/ in the working folder, or SAM_AGENT_DRAFTS.
 * Tool calls from the main conversation or from other agents pass through untouched.
 *
 * Reads the hook input as JSON on stdin; prints a deny decision as JSON on stdout, or nothing to allow.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, isAbsolute, relative, resolve } from "node:path";

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
    }),
  );
  process.exit(0);
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const agent = String(input.agent_type ?? "");
if (!/(^|:)sam-agent$/.test(agent)) process.exit(0);

const tool = String(input.tool_name ?? "");
if (tool !== "Write") deny(`The SAM Agent only writes new files into the drafts folder; ${tool} is not allowed.`);

const cwd = input.cwd || process.cwd();
const drafts = resolve(cwd, process.env.SAM_AGENT_DRAFTS || "drafts");
const raw = input.tool_input?.file_path;
if (typeof raw !== "string" || raw === "") deny("No file path given.");
const target = resolve(cwd, raw);

const fold = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
const rel = relative(fold(drafts), fold(target));
if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) {
  deny(`The SAM Agent writes only inside the drafts folder (${drafts}). ${target} is outside it. Propose the change in the final report instead.`);
}
if (existsSync(target)) {
  const ext = extname(target);
  deny(`${target} already exists and the SAM Agent never overwrites. Write ${basename(target, ext)}_v2${ext} instead.`);
}
process.exit(0);
