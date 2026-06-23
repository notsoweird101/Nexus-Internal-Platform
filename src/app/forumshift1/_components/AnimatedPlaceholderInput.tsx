"use client";

import { useState, useEffect } from 'react';

interface AnimatedPlaceholderInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  className?: string;
  required?: boolean;
  type?: string;
  as?: 'input' | 'textarea';
  rows?: number;
  [key: string]: any; // for other props like disabled, autoFocus, etc.
}

export default function AnimatedPlaceholderInput({
  value,
  onChange,
  suggestions,
  className = "",
  required = false,
  type = "text",
  as = "input",
  rows = 3,
  ...props
}: AnimatedPlaceholderInputProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showPlaceholder, setShowPlaceholder] = useState(true);

  useEffect(() => {
    if (suggestions.length === 0) return;

    const interval = setInterval(() => {
      setShowPlaceholder(false);

      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % suggestions.length);
        setShowPlaceholder(true);
      }, 300); // fade out, then swap, then fade in
    }, 2500);

    return () => clearInterval(interval);
  }, [suggestions.length]);

  const baseClassName = "w-full px-3 py-2 bg-zinc-800/40 border border-zinc-700/50 rounded-lg text-zinc-100 placeholder-transparent focus:border-zinc-600 outline-none transition-colors resize-none";

  return (
    <div className="relative">
      {as === 'textarea' ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseClassName} ${className}`}
          required={required}
          rows={rows}
          {...props}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseClassName} ${className}`}
          required={required}
          {...props}
        />
      )}
      {!value && suggestions.length > 0 && (
        <span
          className={`absolute left-3 ${as === 'textarea' ? 'top-3' : 'top-1/2 -translate-y-1/2'} text-sm text-zinc-500 transition-opacity duration-300 pointer-events-none ${
            showPlaceholder ? 'opacity-100' : 'opacity-0'
          }`}
        >
          e.g., {suggestions[currentIndex]}
        </span>
      )}
    </div>
  );
}