import type { ReactNode } from "react";
import { EmailModal } from "@/components/email-modal";
import { ConsoleOverlay } from "@/components/console-overlay";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="relative z-content mx-auto flex min-h-dvh w-full max-w-content flex-col px-5 sm:px-8 lg:px-12">
        <main className="flex-1">{children}</main>
      </div>

      <EmailModal />
      <ConsoleOverlay />
    </>
  );
}
