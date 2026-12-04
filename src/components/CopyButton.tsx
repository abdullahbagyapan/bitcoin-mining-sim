import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  size?: 'xs' | 'sm';
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label,
  className = '',
  size = 'xs',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : `Copy ${label ?? 'value'}`}
      className={`inline-flex items-center gap-1 rounded border border-slate-300 bg-white text-slate-600 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      } ${className}`}
    >
      {copied ? (
        <Check
          className={
            size === 'xs'
              ? 'h-3 w-3 text-emerald-600 dark:text-emerald-400'
              : 'h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400'
          }
        />
      ) : (
        <Copy className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      )}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
};
