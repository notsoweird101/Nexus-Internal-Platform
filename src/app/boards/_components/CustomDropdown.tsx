"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";

interface CustomDropdownProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  searchable?: boolean;
}

export default function CustomDropdown({
  options,
  value,
  onChange,
  placeholder = "Select an option",
  className = "",
  searchable = false
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Filter options based on search term
  const filteredOptions = searchable
    ? options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : options;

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
            prev < filteredOptions.length - 1 ? prev + 1 : 0
          );
          break;
        case "ArrowUp":
          event.preventDefault();
          setHighlightedIndex(prev =>
            prev > 0 ? prev - 1 : filteredOptions.length - 1
          );
          break;
        case "Enter":
          event.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            handleOptionSelect(filteredOptions[highlightedIndex].value);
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
  }, [isOpen, highlightedIndex, filteredOptions]);

  const handleOptionSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchTerm("");
    setHighlightedIndex(-1);
  };

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
    if (!isOpen && searchable) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Main Input */}
      <div
        className="relative cursor-pointer"
        onClick={toggleDropdown}
      >
        <div className="w-full bg-zinc-800/50 border border-white/10 text-white rounded-lg px-4 py-2 pr-10 text-sm focus:outline-none hover:border-white/20 transition-all min-h-[40px] flex items-center">
          {isOpen && searchable ? (
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search..."
              className="w-full bg-transparent outline-none text-white placeholder-zinc-400"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span
              className={`block truncate ${selectedOption ? "text-white" : "text-zinc-400"}`}
              title={selectedOption?.label || placeholder}
            >
              {selectedOption?.label || placeholder}
            </span>
          )}
        </div>

        {/* Dropdown arrow */}
        <ChevronDown
          className={`absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-white/40 pointer-events-none transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </div>

      {/* Dropdown Options */}
      {isOpen && (
        <div className="absolute z-[9999] mt-1 w-full max-h-60 overflow-auto rounded-md bg-zinc-800 border border-white/20 text-sm text-white shadow-2xl">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => (
              <button
                key={option.value}
                onClick={() => handleOptionSelect(option.value)}
                className={`w-full text-left px-4 py-2 transition-colors ${
                  index === highlightedIndex
                    ? 'bg-blue-500 text-white'
                    : 'text-white hover:bg-zinc-700'
                } ${value === option.value ? 'bg-zinc-700' : ''}`}
                title={option.label}
              >
                <span className="block truncate">
                  {option.label}
                </span>
              </button>
            ))
          ) : searchTerm ? (
            <div className="px-4 py-2 text-zinc-400 italic">
              No options found matching "{searchTerm}"
            </div>
          ) : (
            <div className="px-4 py-2 text-zinc-400 italic">
              No options available
            </div>
          )}
        </div>
      )}
    </div>
  );
}
