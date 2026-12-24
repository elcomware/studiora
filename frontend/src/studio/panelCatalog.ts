import type { IconName } from "./icons";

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

export const panelIcons: Record<string, IconName> = {
  "page-settings": "page",
  "template-gallery": "template",
  "section-library": "template",
  "hero-patterns": "template",
  containers: "columns",
  "divider-gallery": "separator",
  shapes: "star",
  assets: "image",
  colors: "palette",
  fonts: "font",
  sizes: "fontSize",
  widths: "width",
  spacing: "spacing",
  "page-colors": "palette",
  "page-background": "background",
  "el-button": "button",
  "el-link": "link",
  "el-heading": "heading",
  "el-menu": "menu",
  "el-content": "paragraph",
  "el-posts": "posts",
  tagline: "title",
  sidebar: "sidebar",
  "header-presets": "header",
  "footer-presets": "footer",
  "menu-presets": "menu",
  menu: "menu",
  structure: "part",
  site: "settings",
};
