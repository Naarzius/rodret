import { Input } from "@/components/ui/input";
import { europeisktTal, giltigtTal } from "@/lib/sifferformat";

/** Text rather than number: browser number inputs discard localized separators. */
export function TalInput({ onBlur, onChange, ...props }: React.ComponentProps<typeof Input>) {
  return <Input {...props} type="text" inputMode="decimal" maxLength={100} onChange={onChange}
    onBlur={(event) => {
      if (giltigtTal(event.currentTarget.value)) {
        const next = europeisktTal(event.currentTarget.value);
        if (next !== event.currentTarget.value) {
          event.currentTarget.value = next;
          onChange?.(event);
        }
      }
      onBlur?.(event);
    }} />;
}