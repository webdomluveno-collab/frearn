import type { AnchorHTMLAttributes, ImgHTMLAttributes } from "react";
export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} />;
}
export function Image({
  unoptimized,
  priority,
  fill,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & {
  unoptimized?: boolean;
  priority?: boolean;
  fill?: boolean;
}) {
  return <img {...props} />;
}
export function usePathname() {
  return "/dashboard/rewards";
}
export function useRouter() {
  return {
    push: (url: string) => {
      window.location.href = url;
    },
    refresh: () => {},
  };
}
