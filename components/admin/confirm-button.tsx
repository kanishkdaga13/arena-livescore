"use client";
import { Button } from "../ui/button";

/** Submit button that asks before destructive actions. */
export function ConfirmButton({ message, children, ...p }: React.ComponentProps<typeof Button> & { message: string }) {
  return (
    <Button
      type="submit"
      {...p}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
