"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/**
 * A panel over the page, built on the browser's own <dialog>: it keeps focus inside, closes with
 * Escape or the phone's Back button, and gives focus back to whatever opened it.
 */
export function Sheet({
    open,
    onClose,
    title,
    description,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
        document.body.style.overflow = open ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [open]);

    return (
        <dialog
            ref={ref}
            className="sheet"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            onClose={onClose}
            // A tap on the dimmed page outside the panel lands on the dialog element itself.
            onClick={(event) => {
                if (event.target === event.currentTarget) event.currentTarget.close();
            }}
        >
            {open && (
                <div className="flex max-h-[90dvh] flex-col">
                    <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5">
                        <div className="min-w-0">
                            <h2 id={titleId} className="text-lg font-semibold leading-snug">
                                {title}
                            </h2>
                            {description && (
                                <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => ref.current?.close()}
                            aria-label="Close"
                            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>
                    <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
                </div>
            )}
        </dialog>
    );
}
