// ─── 审计日志 ─────────────────────────────────────────────────────────────────

export interface AuditEntry {
  ts: number;
  tool: string;
  source: string;
  args: unknown;
  success: boolean;
  durationMs: number;
  error?: string;
}

export class AuditLogger {
  private entries: AuditEntry[] = [];
  private readonly maxEntries = 1000;
  private enabled: boolean;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  log(entry: AuditEntry): void {
    if (!this.enabled) return;
    this.entries.unshift(entry);
    // 超出上限时裁剪
    if (this.entries.length > this.maxEntries) {
      this.entries.length = this.maxEntries;
    }
  }

  getEntries(limit = 100): AuditEntry[] {
    return this.entries.slice(0, limit);
  }

  clear(): void {
    this.entries = [];
  }
}