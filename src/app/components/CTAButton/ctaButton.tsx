import React from "react";

interface CTAButtonProps {
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  label?: string;
  type:string;
  disabled: boolean;
}

export default function CTAButton({
  onClick,
  className = "",
  label = "Create Post",
}: CTAButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`bg-slate-700 hover:bg-slate-800/50 shadow-slate-900 h-12 w-28 rounded transition ${className}`}
    >
      <p className=" text-[#f0f0f0] font-manrope">{label}</p>
    </button>
  );
}
