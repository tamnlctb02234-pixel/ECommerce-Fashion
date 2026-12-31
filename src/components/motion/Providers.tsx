"use client";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

// reducedMotion="user": tôn trọng cài đặt "giảm chuyển động" của hệ điều hành.
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
