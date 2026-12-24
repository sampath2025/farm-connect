"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { Sheet } from "./sheet";

interface ConfirmButtonProps extends Omit<ButtonProps, "onClick"> {
    question: string;
    detail: string;
    confirmLabel: string;
    keepLabel?: string;
    pending: boolean;
    onConfirm: () => void;
}

/** A button for something that's hard to take back. It asks first, in the app rather than in a browser pop-up. */
export function ConfirmButton({ question, detail, confirmLabel, keepLabel = "Keep it", pending, onConfirm, children, disabled, ...button }: ConfirmButtonProps) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button {...button} type="button" disabled={pending || disabled} onClick={() => setOpen(true)}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                {children}
            </Button>
            <Sheet open={open} onClose={() => setOpen(false)} title={question} description={detail}>
                <div className="grid gap-2 pt-2 sm:grid-cols-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        {keepLabel}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        className="order-first sm:order-last"
                        onClick={() => {
                            setOpen(false);
                            onConfirm();
                        }}
                    >
                        {confirmLabel}
                    </Button>
                </div>
            </Sheet>
        </>
    );
}
