// Best-effort redaction of secrets before persisting to disk.
// Errs on the side of false positives - it is better to mask a non-secret than to leak a real one.

const PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\b(sk-ant-[A-Za-z0-9-_]{20,})\b/g, label: 'ANTHROPIC_KEY' },
  { re: /\b(sk-[A-Za-z0-9]{20,})\b/g, label: 'OPENAI_KEY' },
  { re: /\bAIza[0-9A-Za-z-_]{30,}\b/g, label: 'GOOGLE_KEY' },
  { re: /\bAKIA[0-9A-Z]{16}\b/g, label: 'AWS_ACCESS_KEY' },
  { re: /\bghp_[A-Za-z0-9]{30,}\b/g, label: 'GITHUB_TOKEN' },
  { re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g, label: 'GITHUB_PAT' },
  { re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, label: 'SLACK_TOKEN' },
  { re: /\b[A-Za-z0-9+/]{40}={0,2}\b(?=\s|$|"|')/g, label: 'BASE64_SECRET' },
  { re: /(?<=Bearer\s)[A-Za-z0-9._~+/-]{20,}=*/gi, label: 'BEARER' },
  { re: /(?<=Authorization:\s*(?:Basic|Bearer)\s+)\S+/gi, label: 'AUTH_HEADER' },
  { re: /(?<=(?:password|passwd|pwd|secret|api[_-]?key|token)\s*[:=]\s*['"]?)[^\s'"]{6,}/gi, label: 'CREDENTIAL' },
  { re: /-----BEGIN [A-Z ]+PRIVATE KEY-----[\s\S]+?-----END [A-Z ]+PRIVATE KEY-----/g, label: 'PRIVATE_KEY' },
];

const ENV_VAR_LINE = /^([A-Z][A-Z0-9_]*)=(.*)$/;

const SENSITIVE_ENV_KEY = /(SECRET|TOKEN|KEY|PASS|PWD|CRED|API|PRIVATE)/i;

export function redactText(input: string): string {
  if (!input) return input;
  let out = input;
  for (const { re, label } of PATTERNS) {
    out = out.replace(re, `«${label}_REDACTED»`);
  }
  out = out.replace(/^([A-Z][A-Z0-9_]*)=(.+)$/gm, (line, key, val) => {
    if (SENSITIVE_ENV_KEY.test(key)) {
      return `${key}=«REDACTED»`;
    }
    return line;
  });
  return out;
}

// Pre-screen a command line so that `export TOKEN=xxx` doesn't get persisted in plain.
export function redactCommand(cmd: string): string {
  const trimmed = cmd.trim();
  // export VAR=...   /   set VAR=...   /   $env:VAR='...'
  const envSet = /^(?:export|set)\s+([A-Z][A-Z0-9_]*)=(.+)$/i;
  const psEnv = /^\$env:([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/;
  const m1 = envSet.exec(trimmed);
  if (m1 && SENSITIVE_ENV_KEY.test(m1[1])) {
    return trimmed.replace(m1[2], '«REDACTED»');
  }
  const m2 = psEnv.exec(trimmed);
  if (m2 && SENSITIVE_ENV_KEY.test(m2[1])) {
    return trimmed.replace(m2[2], '«REDACTED»');
  }
  return redactText(cmd);
}

// Quick check whether a paste is risky enough to warn about.
export function looksLikeSecret(text: string): boolean {
  return PATTERNS.some(({ re }) => {
    re.lastIndex = 0;
    return re.test(text);
  });
}

const DESTRUCTIVE_PATTERNS: RegExp[] = [
  /\brm\s+-rf?\b/,
  /\bdel\s+\/[a-z]/i,
  /\bformat\s+[a-z]:/i,
  /\brmdir\s+\/s/i,
  /\bRemove-Item\s+.*-Recurse/i,
  /\bdd\s+if=/,
  /\bmkfs/,
  /\bgit\s+push\s+-f/,
  /\bgit\s+push\s+.*--force/,
  /\bgit\s+reset\s+--hard/,
  /\bgit\s+clean\s+-fd/,
  /\bdrop\s+(table|database)/i,
  /\btruncate\s+table/i,
  /:>\s*\/dev\//,
  /\bshutdown\b/i,
];

export function isDestructive(cmd: string): { dangerous: boolean; reason?: string } {
  for (const re of DESTRUCTIVE_PATTERNS) {
    if (re.test(cmd)) return { dangerous: true, reason: re.source };
  }
  return { dangerous: false };
}
