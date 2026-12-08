/* Compare protected sources against the recoverable V1 snapshot. */
const fs = require("fs");
const cp = require("child_process");
const ts = require("typescript");
const baseline = "43c2fa6";
const protectedPaths = [
  "app/api",
  "app/auth",
  "lib/auth",
  "lib/db",
  "lib/providers",
  "lib/wallet",
  "lib/money.ts",
  "lib/withdrawals.ts",
  "database",
  "supabase",
  "middleware.ts",
  "config",
  "package.json",
  "package-lock.json",
  ".env.example",
];
const changes = cp
  .execFileSync(
    "git",
    ["diff", "--name-only", baseline, "--", ...protectedPaths],
    { encoding: "utf8" },
  )
  .trim()
  .split("\n")
  .filter(Boolean);
function nodes(file, name, dataOnly) {
  const out = [];
  for (const text of [
    cp.execFileSync("git", ["show", `${baseline}:${file}`], {
      encoding: "utf8",
    }),
    fs.readFileSync(file, "utf8"),
  ]) {
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const fn = source.statements.find(
      (n) => ts.isFunctionDeclaration(n) && n.name?.text === name,
    );
    if (!fn) throw Error("Missing function " + name);
    const body = dataOnly
      ? fn.body.statements
          .filter((n) => !ts.isReturnStatement(n))
          .map((n) => n.getText(source))
          .join("\n")
      : fn.getText(source);
    out.push(body.replace(/\s+/g, ""));
  }
  return out[0] === out[1];
}
const unchanged = {
  authLogin: nodes("components/auth-forms.tsx", "LoginForm", false),
  authRegister: nodes("components/auth-forms.tsx", "RegisterForm", false),
  authForgot: nodes("components/auth-forms.tsx", "ForgotForm", false),
  authReset: nodes("components/auth-forms.tsx", "ResetPasswordForm", false),
  withdrawalForm: nodes(
    "components/fx/wallet-view.tsx",
    "WithdrawalForm",
    false,
  ),
  walletDataAndGates: nodes(
    "components/fx/wallet-view.tsx",
    "WalletView",
    true,
  ),
  providerSelectionAndGates: nodes(
    "components/earn-provider-tabs.tsx",
    "EarnProviderTabs",
    true,
  ),
  dashboardData: nodes("app/dashboard/page.tsx", "DashboardOverview", true),
};
const r = {
  baseline,
  protectedPaths,
  changedProtectedFiles: changes,
  frontendDeclarationsComparedIgnoringWhitespace: unchanged,
};
fs.mkdirSync("qa/reinvention-v2/final", { recursive: true });
fs.writeFileSync(
  "qa/reinvention-v2/final/source-boundaries.json",
  JSON.stringify(r, null, 2),
);
console.log(JSON.stringify(r));
if (changes.length || Object.values(unchanged).includes(false))
  process.exitCode = 1;
