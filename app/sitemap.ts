import type { MetadataRoute } from "next";
import { siteConfig } from "./site-config";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/menu/", "/catering/", "/schedule/"].map(path => ({url: siteConfig.siteUrl + path}));
}
