"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown} from "lucide-react";

interface CycleDropdownProps {
  cycles: string[];
  selectedCycle: string | null;
  onCycleChange: (cycle: string | null) => void;
  placeholder?: string;
  className?: string;
}

export default function CycleDropdown({
  cycles,
  selectedCycle,
  onCycleChange,
  placeholder = "Select Cycle",
  className = ""
}: CycleDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Filter cycles based on search term
  const filteredCycles = cycles.filter(cycle =>
    cycle.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm("");
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen) return;

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          setHighlightedIndex(prev => 
            prev < filteredCycles.length - 1 ? prev + 1 : 0
          );
          break;
        case "ArrowUp":
          event.preventDefault();
          setHighlightedIndex(prev => 
            prev > 0 ? prev - 1 : filteredCycles.length - 1
          );
          break;
        case "Enter":
          event.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredCycles.length) {
            handleCycleSelect(filteredCycles[highlightedIndex]);
          }
          break;
        case "Escape":
          setIsOpen(false);
          setSearchTerm("");
          setHighlightedIndex(-1);
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, highlightedIndex, filteredCycles]);

  const handleCycleSelect = (cycle: string) => {
    onCycleChange(cycle);
    setIsOpen(false);
    setSearchTerm("");
    setHighlightedIndex(-1);
  };

  const handleClear = () => {
    onCycleChange(null);
    setSearchTerm("");
  };

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      // Focus input when opening
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Main Input */}
      <div 
        className="relative w-64 cursor-pointer"
        onClick={toggleDropdown}
      >
        <div className="w-full bg-zinc-800 border border-white/10 text-white rounded-md px-3 py-2 pr-10 text-sm focus:outline-none min-h-[40px] flex items-center">
          {isOpen ? (
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search cycles..."
              className="w-full bg-transparent outline-none text-white placeholder-zinc-400"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span 
              className={`block truncate max-w-[200px] ${selectedCycle ? "text-white" : "text-zinc-400"}`}
              title={selectedCycle || placeholder} // Show full text on hover
            >
              {selectedCycle || placeholder}
            </span>
          )}
        </div>

        {/* Clear button */}


        {/* Dropdown arrow */}
        <ChevronDown 
          className={`absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-white pointer-events-none transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`} 
        />
      </div>

      {/* Dropdown Options */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full max-h-60 overflow-auto rounded-md bg-zinc-800 border border-white/20 text-sm text-white shadow-2xl">
          {/* Filtered Cycles */}
          {filteredCycles.length > 0 ? (
            filteredCycles.map((cycle, index) => (
              <button
                key={cycle}
                onClick={() => handleCycleSelect(cycle)}
                className={`w-full text-left px-4 py-2 transition-colors ${
                  index === highlightedIndex 
                    ? 'bg-blue-500 text-white' 
                    : 'text-white hover:bg-zinc-700'
                } ${selectedCycle === cycle ? 'bg-zinc-700' : ''}`}
                title={cycle} // Show full text on hover
              >
                <span className="block truncate max-w-[220px]">
                  {cycle}
                </span>
              </button>
            ))
          ) : searchTerm ? (
            <div className="px-4 py-2 text-zinc-400 italic">
              No cycles found matching "{searchTerm}"
            </div>
          ) : (
            <div className="px-4 py-2 text-zinc-400 italic">
              No cycles available
            </div>
          )}
        </div>
      )}
    </div>
  );
}