import type {MetadataRoute} from "next";
import {siteOrigin} from "@/i18n/metadata";

export default function robots(): MetadataRoute.Robots {
  if(process.env.VERCEL_ENV==="preview")return {rules:{userAgent:"*",disallow:"/"}};
  return {
    rules: {userAgent: "*", allow: "/", disallow: ["/admin", "/admin/", "/api/"]},
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}
