import { describe, expect, it } from "vitest";
import { ago } from "@/components/console/ui";
import { AUDIT_VERBS } from "@/lib/console";
import { translator } from "@/lib/i18n";

describe("backend console", () => {
  it("says how long ago something happened", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(ago("2026-12-15T11:55:00Z", undefined, now)).toBe("hace 5 min");
    expect(ago("2026-12-15T09:00:00Z", undefined, now)).toBe("hace 3 h");
    expect(ago("2026-12-10T12:00:00Z", undefined, now)).toBe("hace 5 d");
    expect(ago("2026-12-15T14:00:00Z", undefined, now)).toBe("en 2 h");
    expect(ago(null, undefined, now)).toBe("—");
  });
  it("reads the times and the audit log in every language", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(ago("2026-12-15T11:55:00Z", translator("en"), now)).toBe("5 min ago");
    expect(ago("2026-12-15T14:00:00Z", translator("pt"), now)).toBe("em 2 h");
    for (const v of Object.values(AUDIT_VERBS)) {
      expect(translator("en")(v)).not.toBe(v);
      expect(translator("pt")(v)).not.toBe(v);
    }
  });
});
