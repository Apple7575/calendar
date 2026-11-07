#!/usr/bin/env node
// CH-01: catch entitlement keys that break EAS signing before a build is spent.
// A key that is not on the list below fails: a new entitlement needs a provisioning-profile change, so tell the PM first.
// com.apple.developer.alarmkit is called out on its own: it was reported to fail signing, and AlarmKit needs only
// NSAlarmKitUsageDescription in Info.plist (app.json), no entitlement.
//
//   node scripts/check-entitlements.cjs              config mode, works on Windows (expo config --type introspect + targets/*)
//   node scripts/check-entitlements.cjs --generated  after `expo prebuild`, reads the real *.entitlements files (CI)
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const APP_GROUP = "group.com.newblueday.mycalendar";

/** What each target may carry today. Changing this list is a signing change: PM first. */
const ALLOWED = {
  app: [
    "com.apple.developer.family-controls",
    "com.apple.developer.healthkit",
    "com.apple.developer.healthkit.access",
    "com.apple.security.application-groups",
    "aps-environment", // added by expo-notifications
  ],
  widget: ["com.apple.security.application-groups"],
  screentime: ["com.apple.developer.family-controls", "com.apple.security.application-groups"],
};

/** Keys that must never appear, with the reason shown in the failure. */
const BANNED = {
  "com.apple.developer.alarmkit":
    "서명 실패가 보고된 키입니다. AlarmKit은 app.json의 NSAlarmKitUsageDescription만 있으면 됩니다.",
};

/** targets: {name: {key: value}} → list of problems (empty when fine). */
function checkEntitlements(targets) {
  const problems = [];
  for (const [target, ents] of Object.entries(targets)) {
    const allowed = ALLOWED[target];
    if (!allowed) {
      problems.push(`${target}: 모르는 타겟입니다. ALLOWED에 없는 새 타겟은 PM에게 먼저 말해 주세요.`);
      continue;
    }
    for (const key of Object.keys(ents || {})) {
      if (BANNED[key]) problems.push(`${target}: ${key} 금지 — ${BANNED[key]}`);
      else if (!allowed.includes(key)) problems.push(`${target}: ${key} 는 허용 목록에 없습니다 (새 엔타이틀먼트는 PM에게 먼저).`);
    }
    const groups = (ents || {})["com.apple.security.application-groups"];
    if (groups !== undefined) {
      const list = Array.isArray(groups) ? groups : [groups];
      for (const g of list) if (g !== APP_GROUP) problems.push(`${target}: App Group ${JSON.stringify(g)} 는 ${APP_GROUP} 가 아닙니다.`);
    }
  }
  return problems;
}

/** Top-level keys of an entitlements plist. Entitlement values are only booleans, strings and string arrays, so every <key> is top-level. */
function plistKeys(xml) {
  const keys = {};
  for (const m of xml.matchAll(/<key>\s*([^<]+?)\s*<\/key>\s*(<array>[\s\S]*?<\/array>|<array\/>|<string>[^<]*<\/string>|<true\/>|<false\/>)/g)) {
    const raw = m[2];
    keys[m[1]] = raw.startsWith("<array")
      ? [...raw.matchAll(/<string>([^<]*)<\/string>/g)].map((s) => s[1])
      : raw.startsWith("<string>") ? raw.replace(/<\/?string>/g, "") : raw === "<true/>";
  }
  return keys;
}

const root = path.resolve(__dirname, "..");

function fromConfig() {
  // A fixed command with no outside input, so a shell string is fine (and works with npx.cmd on Windows).
  const out = execSync("npx expo config --type introspect --json", {
    cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024,
  });
  const config = JSON.parse(out.slice(out.indexOf("{")));
  const targets = { app: config.ios?.entitlements || {} };
  const dir = path.join(root, "targets");
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name, "expo-target.config.js");
    if (!fs.existsSync(file)) continue;
    const mod = require(file);
    const t = typeof mod === "function" ? mod(config) : mod;
    targets[name] = t.entitlements || {};
  }
  // EAS reads signing targets from extra.eas.build.experimental.ios.appExtensions: these must agree too.
  for (const ext of config.extra?.eas?.build?.experimental?.ios?.appExtensions || []) {
    targets[`${ext.targetName}`] = { ...(targets[ext.targetName] || {}), ...(ext.entitlements || {}) };
  }
  return targets;
}

function walk(dir, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "Pods" || e.name === "build" || e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, found);
    else if (e.name.endsWith(".entitlements")) found.push(p);
  }
  return found;
}

function fromGenerated() {
  const files = [...walk(path.join(root, "ios")), ...walk(path.join(root, "targets"))];
  if (!files.length) throw new Error("*.entitlements 파일이 없습니다. expo prebuild 뒤에 실행하세요.");
  const targets = {};
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep);
    const name = rel[0] === "targets" ? rel[1] : "app";
    targets[name] = { ...(targets[name] || {}), ...plistKeys(fs.readFileSync(file, "utf8")) };
    console.log(`[entitlements] ${rel.join("/")} → ${name}`);
  }
  return targets;
}

if (require.main === module) {
  const targets = process.argv.includes("--generated") ? fromGenerated() : fromConfig();
  for (const [t, e] of Object.entries(targets)) console.log(`[entitlements] ${t}: ${Object.keys(e).sort().join(", ") || "(없음)"}`);
  const problems = checkEntitlements(targets);
  if (problems.length) {
    for (const p of problems) console.error(`[entitlements] ❌ ${p}`);
    process.exit(1);
  }
  console.log("[entitlements] ✅ 허용 목록 밖의 키가 없습니다.");
}

module.exports = { ALLOWED, BANNED, APP_GROUP, checkEntitlements, plistKeys };
