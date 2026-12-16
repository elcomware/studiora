export type Panel =
  | "page-settings"
  | "colors"
  | "fonts"
  | "sizes"
  | "widths"
  | "spacing"
  | "page-colors"
  | "page-background"
  | "el-button"
  | "el-link"
  | "el-heading"
  | "el-menu"
  | "el-content"
  | "el-posts"
  | "tagline"
  | "sidebar"
  | "header-presets"
  | "footer-presets"
  | "menu-presets"
  | "menu"
  | "assets"
  | "structure"
  | "site";

export const panelTitles: Record<Exclude<Panel, "page-settings">, string> = {
  colors: "Site colours",
  fonts: "Fonts",
  sizes: "Font sizes",
  widths: "Content width",
  spacing: "Spacing scale",
  "page-colors": "Page colours",
  "page-background": "Page background",
  "el-button": "Element defaults",
  "el-link": "Element defaults",
  "el-heading": "Element defaults",
  "el-menu": "Element defaults",
  "el-content": "Element defaults",
  "el-posts": "Element defaults",
  tagline: "Tagline",
  sidebar: "Sidebar",
  "header-presets": "Header presets",
  "footer-presets": "Footer presets",
  "menu-presets": "Menu presets",
  menu: "Menu items",
  assets: "Images and videos",
  structure: "Templates and parts",
  site: "Website settings",
};
