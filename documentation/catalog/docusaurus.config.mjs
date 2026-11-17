const title = "Catalog";
const url = exactSiteOrigin(process.env.DOCS_SITE_URL || "http://localhost");

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: `${title} Help`,
  tagline: `Learn how to use ${title}`,
  url,
  baseUrl: "/docs/catalog/",
  trailingSlash: true,
  onBrokenLinks: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "throw",
    },
  },
  // Both module guides share node_modules. Keep their Webpack caches separate
  // so the ERP guide's theme/config cannot leak into this guide's output.
  plugins: [function catalogGuideCache() {
    return {
      name: "catalog-guide-cache",
      configureWebpack(config) {
        return config.cache && typeof config.cache === "object"
          ? { cache: { ...config.cache, name: `catalog-${config.cache.name}` } }
          : {};
      },
    };
  }],
  presets: [
    [
      "classic",
      {
        blog: false,
        pages: false,
        docs: {
          exclude: ["SUMMARY.md"],
          path: "../../docs/catalog",
          routeBasePath: "/",
          sidebarPath: "./sidebars.mjs",
        },
        theme: {},
      },
    ],
  ],
  themeConfig: {
    colorMode: {
      defaultMode: "dark",
      respectPrefersColorScheme: true,
    },
    navbar: {
      title,
      items: [
        {
          type: "docSidebar",
          sidebarId: "userGuideSidebar",
          position: "left",
          label: "Help",
        },
        {
          type: "html",
          position: "right",
          value: '<a class="navbar__link menu__link" href="/catalog/items">Back to application</a>',
        },
      ],
    },
  },
};

function exactSiteOrigin(raw) {
  const parsed = new URL(raw);
  if (!new Set(["http:", "https:"]).has(parsed.protocol)) {
    throw new Error("DOCS_SITE_URL must use HTTP or HTTPS.");
  }
  if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new Error("DOCS_SITE_URL must be an exact origin without credentials, path, query, or fragment.");
  }
  return parsed.origin;
}

export default config;
