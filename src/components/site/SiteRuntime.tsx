"use client";

import { useEffect } from "react";
import { loadMetaPixel, loadTikTokPixel } from "./tracking";

/** Sur un site publié : pixels configurés et compteur de visites (sans cookie). */
export function SiteRuntime({ projectId, metaPixelId, tiktokPixelId }: { projectId: string; metaPixelId: string; tiktokPixelId: string }) {
  useEffect(() => {
    loadMetaPixel(metaPixelId);
    loadTikTokPixel(tiktokPixelId);
    const url = `/api/sites/${projectId}/visit`;
    if (!navigator.sendBeacon?.(url)) void fetch(url, { method: "POST", keepalive: true }).catch(() => {});
  }, [projectId, metaPixelId, tiktokPixelId]);
  return null;
}
