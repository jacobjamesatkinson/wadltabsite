import type { ThemeConfig } from "antd";

const ink = "#1f1d14";
const yellow = "#ffdd00";
const yellowTint = "#fff6bf";

/**
 * WADL branding. Yellow is only ever a fill behind dark text (yellow on white is
 * unreadable), so the primary colour used for text, borders and ticks is dark ink.
 */
export const wadlTheme: ThemeConfig = {
  token: {
    colorPrimary: ink,
    colorPrimaryBg: yellowTint,
    colorPrimaryBgHover: "#ffef8a",
    controlItemBgActive: yellowTint,
    controlItemBgActiveHover: "#ffef8a",
    colorText: ink,
    colorTextSecondary: "#595959",
    colorTextDescription: "#696969",
    colorTextPlaceholder: "#757575",
    colorLink: ink,
    colorLinkHover: "#6b5c00",
    colorLinkActive: "#6b5c00",
    colorError: "#cf1322",
    colorSuccess: "#237804",
    colorWarning: "#ad6800",
    // The colours above are darkened for text, so their tints are set by hand.
    colorSuccessBg: "#f6ffed",
    colorSuccessBorder: "#b7eb8f",
    colorWarningBg: "#fffbe6",
    colorWarningBorder: "#ffe58f",
    colorErrorBg: "#fff2f0",
    colorErrorBorder: "#ffccc7",
    linkDecoration: "underline",
    linkHoverDecoration: "underline",
    fontFamily: '"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif',
    fontFamilyCode: '"IBM Plex Mono", ui-monospace, monospace',
    borderRadius: 8,
  },
  components: {
    Button: {
      colorPrimary: yellow,
      colorPrimaryHover: "#ffe74d",
      colorPrimaryActive: "#f0cf00",
      primaryColor: ink,
      defaultHoverColor: ink,
      defaultHoverBorderColor: ink,
      defaultActiveColor: ink,
      defaultActiveBorderColor: ink,
      primaryShadow: "none",
      defaultShadow: "none",
      dangerShadow: "none",
    },
    Layout: { siderBg: "#fafafa", bodyBg: "#ffffff" },
    Menu: {
      itemBg: "transparent",
      subMenuItemBg: "transparent",
      itemSelectedBg: yellow,
      itemSelectedColor: ink,
      subMenuItemSelectedColor: ink,
      itemHeight: 36,
      iconSize: 16,
    },
    Table: { headerBg: "#fafafa" },
  },
};
