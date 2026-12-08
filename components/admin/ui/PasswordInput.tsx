"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { inputClass, focusRing } from "@/components/admin/ui/ui";
import { EyeIcon, EyeOffIcon } from "@/components/admin/ui/icons";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { id: string };

/**
 * Password field with a show/hide button inside it. The button keeps focus
 * in the field (so the caret and mobile keyboard stay put), and the field
 * goes back to hidden whenever its form is submitted.
 */
const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput({ id, className = "", ...props }, ref) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const hide = () => setVisible(false);
    form.addEventListener("submit", hide);
    return () => form.removeEventListener("submit", hide);
  }, []);

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...props}
        className={`${inputClass} pr-12 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        onMouseDown={(e) => e.preventDefault()}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={id}
        aria-pressed={visible}
        title={visible ? "Hide password" : "Show password"}
        className={`absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-white/55 transition-colors hover:text-white ${focusRing}`}
      >
        {visible ? <EyeOffIcon className="h-[18px] w-[18px]" /> : <EyeIcon className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );
});

export default PasswordInput;
