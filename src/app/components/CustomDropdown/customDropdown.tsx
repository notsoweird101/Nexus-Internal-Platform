// import { useEffect, useRef, useState } from "react";
// import { ChevronDown, ChevronUp, X } from "lucide-react";

// interface CustomDropdownProps {
//   options: string[];
//   selected: string;
//   onSelect: (value: string) => void;
//   placeholder?: string;
//   width?: string;
// }

// export default function CustomDropdown({
//   options = [],
//   selected,
//   onSelect,
//   placeholder = "Select",
//   width = "w-full",
// }: CustomDropdownProps) {
//   const [isOpen, setIsOpen] = useState(false);
//   const [searchQuery, setSearchQuery] = useState(selected);
//   const dropdownRef = useRef<HTMLDivElement>(null);

//   useEffect(() => {
//     const handleClickOutside = (event: MouseEvent) => {
//       if (
//         dropdownRef.current &&
//         !dropdownRef.current.contains(event.target as Node)
//       ) {
//         setIsOpen(false);
//       }
//     };
//     document.addEventListener("mousedown", handleClickOutside);
//     return () => document.removeEventListener("mousedown", handleClickOutside);
//   }, []);

//   const filteredOptions = options.filter((opt) =>
//     opt.toLowerCase().includes(searchQuery.toLowerCase())
//   );

//   const handleClear = () => {
//     setSearchQuery("");
//     onSelect("");
//     setIsOpen(true);
//   };

//   return (
//     <div className={`relative ${width}`} ref={dropdownRef}>
//       <div className="relative">
//         <span
//           className={`absolute left-4 transition-all duration-200 pointer-events-none ${
//             searchQuery || isOpen
//               ? "text-[10px] top-1 text-zinc-400 bg-zinc-900 font-medium"
//               : "text-sm top-4 text-zinc-500 font-medium"
//           }`}
//         >
//           {placeholder}
//         </span>

//         <div
//           className={`w-full bg-transparent pt-5 pb-1.5 px-4 text-left rounded border ${
//             isOpen ? "border-white/20" : "border-white/10"
//           } focus-within:ring-2 focus-within:ring-blue-500 focus-within:outline-none shadow-sm transition min-h-[48px] flex items-center justify-between gap-2`}
//         >
//           <input
//             type="text"
//             value={searchQuery}
//             onChange={(e) => setSearchQuery(e.target.value)}
//             onFocus={() => setIsOpen(true)}
//             className="bg-transparent text-sm font-light leading-[1.2rem] text-white uppercase tracking-wide w-full focus:outline-none"
//           />
//           {searchQuery && (
//             <button
//               type="button"
//               onClick={handleClear}
//               className="text-zinc-500 hover:text-white"
//             >
//               <X size={14} />
//             </button>
//           )}
//           <div className="flex items-center">
//             {isOpen ? (
//               <ChevronUp size={16} className="text-zinc-400" />
//             ) : (
//               <ChevronDown size={16} className="text-zinc-400" />
//             )}
//           </div>
//         </div>
//       </div>

//       {isOpen && (
//         <div className="absolute z-50 mt-1 w-full bg-zinc-900 border border-white/10 rounded-xl shadow-xl max-h-60 overflow-y-auto animate-fade-in">
//           <ul>
//             {filteredOptions.length > 0 ? (
//               filteredOptions.map((opt, idx) => (
//                 <li
//                   key={idx}
//                   onClick={() => {
//                     onSelect(opt);
//                     setIsOpen(false);
//                     setSearchQuery(opt);
//                   }}
//                   className="px-4 py-2 text-white hover:bg-zinc-800 cursor-pointer transition-colors text-sm font-light tracking-wide"
//                 >
//                   {opt}
//                 </li>
//               ))
//             ) : (
//               <li className="px-4 py-2 text-zinc-500 text-sm">
//                 No results found
//               </li>
//             )}
//           </ul>
//         </div>
//       )}
//     </div>
//   );
// }


import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

interface CustomDropdownProps {
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
  placeholder?: string;
  width?: string;
}

export default function CustomDropdown({
  options = [],
  selected,
  onSelect,
  placeholder = "Select",
  width = "w-full",
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(selected);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // ✅ Sync search input with parent-selected value
  useEffect(() => {
    setSearchQuery(selected || "");
  }, [selected]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter((opt) =>
    opt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleClear = () => {
    setSearchQuery("");
    onSelect("");
    setIsOpen(true);
  };

  return (
    <div className={`relative ${width}`} ref={dropdownRef}>
      <div className="relative">
        <span
          className={`absolute left-4 transition-all duration-200 pointer-events-none ${
            searchQuery || isOpen
              ? "text-[10px] top-1 text-zinc-400 bg-zinc-900 font-medium"
              : "text-sm top-4 text-zinc-500 font-medium"
          }`}
        >
          {placeholder}
        </span>

        <div
          className={`w-full bg-transparent pt-5 pb-1.5 px-4 text-left rounded border ${
            isOpen ? "border-white/20" : "border-white/10"
          } focus-within:ring-2 focus-within:ring-zinc-500 focus-within:outline-none shadow-sm transition min-h-[48px] flex items-center justify-between gap-2`}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsOpen(true)}
            className="bg-transparent text-sm font-light leading-[1.2rem] text-white uppercase tracking-wide w-full focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="text-zinc-500 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
          <div className="flex items-center">
            {isOpen ? (
              <ChevronUp size={16} className="text-zinc-400" />
            ) : (
              <ChevronDown size={16} className="text-zinc-400" />
            )}
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-zinc-900 border border-white/10 rounded-xl shadow-xl max-h-30 overflow-y-auto animate-fade-in" style={{zIndex:"1000000"}}>
          <ul>
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt, idx) => (
                <li
                  key={idx}
                  onClick={() => {
                    onSelect(opt);
                    setIsOpen(false);
                    setSearchQuery(opt);
                  }}
                  className="px-4 py-2 text-white hover:bg-zinc-800 cursor-pointer transition-colors text-sm font-light tracking-wide"
                >
                  {opt}
                </li>
              ))
            ) : (
              <li className="px-4 py-2 text-zinc-500 text-sm">
                No results found
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
