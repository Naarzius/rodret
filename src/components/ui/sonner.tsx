import { useLayoutEffect } from "react";
import { Info } from "lucide-react";
import { Toaster as Sonner, toast, useSonner } from "sonner";
import { formularmeddelande } from "@/lib/formularmeddelande";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { toasts } = useSonner();
  // Update the original notification before paint, retaining its ID and callbacks.
  useLayoutEffect(() => {
    for (const current of toasts) {
      if (current.type !== "error" || current.delete) continue;
      const message = formularmeddelande(current.title, current.description);
      if (!message) continue;
      toast.info(message.titel, {
        ...current,
        description: message.beskrivning,
        richColors: false,
        icon: <Info className="size-5 text-brand-teal" />,
        duration: Math.max(current.duration ?? 0, 10000),
        closeButton: true,
        className: "formularhjalp",
      });
    }
  }, [toasts]);
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
