import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../cn";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none min-h-11",
  {
    variants: {
      variant: {
        primary: "bg-ink text-on-ink hover:opacity-90",
        secondary: "border border-line bg-card text-ink hover:bg-soft",
        ghost: "text-ink hover:bg-soft",
      },
      size: { md: "px-5 text-sm", lg: "px-6 h-14 text-base", icon: "size-11" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;

export function Button({ className, variant, size, type = "button", ...props }: Props) {
  return <button type={type} className={cn(button({ variant, size }), className)} {...props} />;
}
