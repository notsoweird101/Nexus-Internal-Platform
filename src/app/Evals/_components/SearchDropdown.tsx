'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronDown } from 'lucide-react';
import { useEvalContext } from '../_context/EvalContext';

interface SearchOption {
  id: string;
  name: string;
  category: string;
  evalType: string;
  route: string;
}

export default function SearchDropdown() {
  const { allEvals } = useEvalContext();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [options, setOptions] = useState<SearchOption[]>([]);
  const [filteredOptions, setFilteredOptions] = useState<SearchOption[]>([]);
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Build search options from all evals
  useEffect(() => {
    if (!allEvals) return;

    const searchOptions: SearchOption[] = [];

    Object.entries(allEvals).forEach(([evalType, evalData]) => {
      if (!evalData || typeof evalData !== 'object') return;

      const routeType = evalType === 'toolsByCategory' ? 'tool-based-evals' 
                      : evalType === 'opsByCategory' ? 'op-based-evals'
                      : 'misc-evals';

      Object.entries(evalData).forEach(([category, categoryData]) => {
        if (!categoryData || typeof categoryData !== 'object') return;

        Object.entries(categoryData).forEach(([evalKey, evalItem]) => {
          if (!evalItem || typeof evalItem !== 'object' || !('name' in evalItem)) return;

          searchOptions.push({
            id: evalKey,
            name: evalItem.name,
            category: category.replace(/-/g, ' '),
            evalType: evalType === 'toolsByCategory' ? 'Tool' 
                     : evalType === 'opsByCategory' ? 'Operation' 
                     : 'Misc',
            route: `/Evals/${routeType}/${category}/${evalKey}`
          });
        });
      });
    });

    setOptions(searchOptions);
  }, [allEvals]);

  // Filter options based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredOptions(options.slice(0, 10)); // Show first 10 by default
      return;
    }

    const filtered = options.filter(option =>
      option.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      option.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      option.evalType.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setFilteredOptions(filtered.slice(0, 10)); // Limit to 10 results
  }, [searchTerm, options]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOptionSelect = (option: SearchOption) => {
    setIsOpen(false);
    setSearchTerm('');
    router.push(option.route);
  };

  return (
    <div ref={dropdownRef} className="relative">
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-gray-400" />
        </div>
        <input
          type="text"
          placeholder="Search evaluations..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => setIsOpen(true)}
          className="block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
        />
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
          <ChevronDown className="h-4 w-4 text-gray-400" />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <div
                key={option.id}
                onClick={() => handleOptionSelect(option)}
                className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-blue-50"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-gray-900 block truncate">
                      {option.name}
                    </span>
                    <span className="text-gray-500 text-xs">
                      {option.evalType} • {option.category}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="relative cursor-default select-none py-2 pl-3 pr-9 text-gray-500">
              No evaluations found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
