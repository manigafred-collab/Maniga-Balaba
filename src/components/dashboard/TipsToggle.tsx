"use client";

import { useState } from "react";
import { api } from "@/components/studio/api";

export function TipsToggle({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={enabled}
        disabled={busy}
        onChange={async (e) => {
          const next = e.target.checked;
          setBusy(true);
          try {
            await api("/api/account/tips", { body: { enabled: next } });
            setEnabled(next);
          } finally {
            setBusy(false);
          }
        }}
      />
      Recevoir les conseils de démarrage par e-mail (trois au plus, pendant les premiers jours)
    </label>
  );
}
