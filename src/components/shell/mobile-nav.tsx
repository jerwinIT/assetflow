"use client";

import { Dialog } from "radix-ui";
import { useState, type ReactNode } from "react";

import { CloseIcon, MenuIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

// The navigation drawer below 1024px (Task 7.1, docs/design.md section 6). Radix Dialog gives the
// focus trap, Escape to close and focus return to the menu button. `children` is the same
// server-rendered sidebar body as on desktop; any link or button click inside closes the drawer.
export function MobileNav({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open navigation">
          <MenuIcon className="size-5" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-canvas/70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="drawer-panel fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar focus:outline-none"
          onClickCapture={(event) => {
            if ((event.target as Element).closest("a, button[type='submit']")) setOpen(false);
          }}
        >
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close navigation"
              className="absolute top-3 right-3"
            >
              <CloseIcon className="size-5" />
            </Button>
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
