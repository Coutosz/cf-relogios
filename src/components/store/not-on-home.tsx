"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Renders `children` everywhere except the home page (which has its own feature version). */
export function NotOnHome({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return usePathname() === "/" ? fallback : children;
}
