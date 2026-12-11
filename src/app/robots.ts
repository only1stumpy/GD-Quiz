import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: "/quiz/",
      },
    ],
    sitemap: "https://www.gdquiz.com/sitemap.xml",
  };
}
