import type { ComponentProps } from "react";

import {
  DomainIcon,
  HostingIcon,
  OtherIcon,
  SocialAccountIcon,
  WebsiteIcon,
} from "@/components/icons";
import type { AssetCategoryValue } from "@/lib/assets";

const ICONS = {
  DOMAIN: DomainIcon,
  WEBSITE: WebsiteIcon,
  HOSTING: HostingIcon,
  SOCIAL_ACCOUNT: SocialAccountIcon,
  OTHER: OtherIcon,
} satisfies Record<AssetCategoryValue, unknown>;

// Decorative (aria-hidden): the category label next to it is the text.
export function CategoryIcon({
  category,
  ...props
}: { category: AssetCategoryValue } & Omit<ComponentProps<"svg">, "children">) {
  const Glyph = ICONS[category];
  return <Glyph {...props} />;
}
