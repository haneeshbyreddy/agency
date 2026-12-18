"use client";

import { createContext, use, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";

/** The two forms that open in place under the client's name. One at a time. */
export type ClientFormName = "newJob" | "details";

/** Ids for aria-controls: there is one of each on the page. */
export const FORM_ID: Record<ClientFormName, string> = { newJob: "client-new-job", details: "client-details" };

type Forms = {
  open: ClientFormName | null;
  /** Open a form; focus goes back to `opener` when it closes. */
  show: (name: ClientFormName, opener: HTMLElement | null) => void;
  close: () => void;
};

const FormsContext = createContext<Forms | null>(null);

/**
 * Holds which form is open, so the hero's "New job" and the empty Jobs
 * state's "New job" open the same form, and Escape or Cancel returns focus to
 * whichever button opened it.
 */
export function ClientForms({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<ClientFormName | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const forms = useMemo<Forms>(
    () => ({
      open,
      show: (name, el) => {
        opener.current = el;
        setOpen(name);
      },
      close: () => {
        setOpen(null);
        requestAnimationFrame(() => opener.current?.focus());
      },
    }),
    [open],
  );
  return <FormsContext value={forms}>{children}</FormsContext>;
}

export function useClientForms(): Forms {
  const forms = use(FormsContext);
  if (!forms) throw new Error("useClientForms needs <ClientForms> around it");
  return forms;
}

/** "New job": opens the quick form under the client's name, or closes it. */
export function NewJobButton({ large }: { large?: boolean }) {
  const forms = useClientForms();
  const isOpen = forms.open === "newJob";
  return (
    <Button
      variant={large ? "primary" : "secondary"}
      size={large ? "large" : undefined}
      aria-expanded={isOpen}
      aria-controls={FORM_ID.newJob}
      onClick={(e) => (isOpen ? forms.close() : forms.show("newJob", e.currentTarget))}
    >
      New job
    </Button>
  );
}
