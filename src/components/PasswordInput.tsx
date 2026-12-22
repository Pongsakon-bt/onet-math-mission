import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function PasswordInput({ label = "รหัสผ่าน", ...props }: Omit<ComponentProps<typeof Input>, "type"> & { label?: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
    <Input {...props} aria-label={label} type={visible ? "text" : "password"} className="pr-12" />
    <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-9 w-10" aria-label={`${visible ? "ซ่อน" : "แสดง"}${label}`} aria-pressed={visible} onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  </div>;
}