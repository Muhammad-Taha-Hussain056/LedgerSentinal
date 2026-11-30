import type { ButtonHTMLAttributes } from 'react';

export function Button({ busy = false, disabled = false, className = '', type = 'button', onClick, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { readonly busy?: boolean }) {
  return <button {...props} type={type} className={`ui-button ${className}`.trim()}
    aria-busy={busy} aria-disabled={disabled || busy} disabled={disabled}
    onClick={(event) => {
      if (disabled || busy) { event.preventDefault(); return; }
      onClick?.(event);
    }} />;
}
