import type { MetadataRoute } from "next";
import { PLATFORM } from "@/config/platform";

/** robots.txt de la plateforme (les sites publiés ont le leur). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/admin", "/api"] }],
    sitemap: `${PLATFORM.url.replace(/\/$/, "")}/sitemap.xml`,
  };
}
