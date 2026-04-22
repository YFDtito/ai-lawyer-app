import type { Bindings } from "../types";

export async function logAudit(
  env: Bindings,
  entry: {
    user_id?: string | null;
    matter_id?: string | null;
    action: string;
    payload?: unknown;
    ip?: string | null;
  },
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_log (user_id, matter_id, action, payload, ip)
       VALUES (?, ?, ?, ?, ?)`,
    )
      .bind(
        entry.user_id ?? null,
        entry.matter_id ?? null,
        entry.action,
        entry.payload ? JSON.stringify(entry.payload) : null,
        entry.ip ?? null,
      )
      .run();
  } catch (e) {
    console.error("audit log failed", e);
  }
}
