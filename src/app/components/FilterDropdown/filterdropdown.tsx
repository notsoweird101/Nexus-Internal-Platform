"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface FilterDropdownProps {
  filter: string | null;
  setFilter: (filter: string) => void;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({ filter, setFilter }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const options = ["newest", "oldest", "mostLiked", "mostViewed"];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative inline-block w-[100px]" ref={dropdownRef}>
      <button
        className="bg-transparent text-white text-xs font-medium rounded border border-white/10 px-3 py-0.5 h-6 w-full flex justify-between items-center hover:bg-zinc-700 transition"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="capitalize truncate">
          {filter || "Select Filter"}
        </span>
        {isOpen ? (
          <ChevronUp size={14} className="text-zinc-400 ml-1" />
        ) : (
          <ChevronDown size={14} className="text-zinc-400 ml-1" />
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 w-full mt-1 rounded-md shadow-xl bg-zinc-900 border border-white/10 z-50">
          <ul className="py-1">
            {options.map((option) => (
              <li
                key={option}
                onClick={() => {
                  setFilter(option);
                  setIsOpen(false);
                }}
                className="text-white px-3 py-1 text-xs hover:bg-zinc-800 cursor-pointer capitalize transition"
              >
                {option}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default FilterDropdown;
