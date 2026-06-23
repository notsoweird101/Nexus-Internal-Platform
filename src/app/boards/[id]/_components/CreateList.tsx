// // /boards/[id]/_components/CreateList.tsx
// /**
//  * PURPOSE: Modal for creating new lists with color selection
//  * USED BY: BoardLists component
//  * FEATURES: List name input, color picker, zinc translucent theme
//  */

// 'use client';

// import React, { useState } from 'react';

// interface CreateListProps {
//   isOpen: boolean;
//   onClose: () => void;
//   onSubmit: (name: string, color: string) => Promise<void>;
//   isCreating: boolean;
// }

// const LIST_COLORS = [
//   { name: 'Zinc', value: '#71717a' },
//   { name: 'Blue', value: '#3b82f6' },
//   { name: 'Amber', value: '#f59e0b' },
//   { name: 'Emerald', value: '#10b981' },
//   { name: 'Red', value: '#ef4444' },
//   { name: 'Violet', value: '#8b5cf6' },
//   { name: 'Cyan', value: '#06b6d4' },
// ];

// export function CreateList({ isOpen, onClose, onSubmit, isCreating }: CreateListProps) {
//   const [name, setName] = useState('');
//   const [selectedColor, setSelectedColor] = useState(LIST_COLORS[0].value);
//   const [error, setError] = useState<string | null>(null);

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (!name.trim()) return;

//     setError(null);
    
//     try {
//       await onSubmit(name.trim(), selectedColor);
//       // Reset form
//       setName('');
//       setSelectedColor(LIST_COLORS[0].value);
//     } catch (err) {
//       setError('Failed to create list. Please try again.');
//     }
//   };

//   const handleClose = () => {
//     if (!isCreating) {
//       setName('');
//       setSelectedColor(LIST_COLORS[0].value);
//       setError(null);
//       onClose();
//     }
//   };

//   if (!isOpen) return null;

//   return (
//     <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
//       <div className="bg-zinc-800/95 backdrop-blur-md border border-zinc-700/50 rounded-xl shadow-2xl max-w-md w-full">
        
//         {/* Header */}
//         <div className="flex items-center justify-between p-6 border-b border-zinc-700/40">
//           <h2 className="text-lg font-semibold text-zinc-100">Create New List</h2>
//           <button
//             onClick={handleClose}
//             disabled={isCreating}
//             className="text-zinc-400 hover:text-zinc-200 transition-colors duration-200 p-1"
//           >
//             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
//             </svg>
//           </button>
//         </div>

//         {/* Error Message */}
//         {error && (
//           <div className="mx-6 mt-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg">
//             <p className="text-red-400 text-sm">{error}</p>
//           </div>
//         )}

//         <form onSubmit={handleSubmit} className="p-6 space-y-5">
          
//           {/* List Name */}
//           <div>
//             <label className="block text-sm font-medium text-zinc-300 mb-2">
//               List Name *
//             </label>
//             <input
//               type="text"
//               value={name}
//               onChange={(e) => setName(e.target.value)}
//               placeholder="e.g., To Do, In Progress, Done"
//               className="w-full p-3 bg-zinc-700/80 border border-zinc-600/40 rounded-lg text-zinc-100 placeholder-zinc-500 focus:border-zinc-400/60 focus:ring-1 focus:ring-zinc-400/20 transition-colors duration-200"
//               required
//               disabled={isCreating}
//               maxLength={30}
//               autoFocus
//             />
//           </div>

//           {/* Color Selection */}
//           <div>
//             <label className="block text-sm font-medium text-zinc-300 mb-3">
//               List Color
//             </label>
//             <div className="grid grid-cols-7 gap-3">
//               {LIST_COLORS.map((color) => (
//                 <button
//                   key={color.value}
//                   type="button"
//                   onClick={() => setSelectedColor(color.value)}
//                   disabled={isCreating}
//                   className={`relative w-10 h-10 rounded-lg transition-all duration-200 ${
//                     selectedColor === color.value 
//                       ? 'ring-2 ring-zinc-400 ring-offset-2 ring-offset-zinc-800 scale-110' 
//                       : 'hover:scale-105'
//                   }`}
//                   style={{ backgroundColor: color.value }}
//                   title={color.name}
//                 >
//                   {selectedColor === color.value && (
//                     <svg className="w-5 h-5 text-white absolute inset-0 m-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
//                     </svg>
//                   )}
//                 </button>
//               ))}
//             </div>
//             <p className="text-xs text-zinc-500 mt-2">
//               Selected: {LIST_COLORS.find(c => c.value === selectedColor)?.name}
//             </p>
//           </div>

//           {/* Preview */}
//           <div className="bg-zinc-700/40 border border-zinc-600/30 p-4 rounded-lg">
//             <h4 className="text-sm font-medium text-zinc-300 mb-3">Preview:</h4>
//             <div className="bg-zinc-800/60 border border-zinc-700/40 rounded-lg overflow-hidden">
//               <div 
//                 className="p-3 border-b border-zinc-700/40 flex items-center gap-3"
//                 style={{ backgroundColor: `${selectedColor}20`, borderColor: `${selectedColor}50` }}
//               >
//                 <div 
//                   className="w-3 h-3 rounded-full"
//                   style={{ backgroundColor: selectedColor }}
//                 />
//                 <span className="font-medium text-zinc-100">
//                   {name || 'List Name'}
//                 </span>
//                 <span className="bg-zinc-700/60 text-zinc-300 text-xs px-2 py-1 rounded-full">
//                   0
//                 </span>
//               </div>
//               <div className="p-3 text-center text-zinc-500 text-sm">
//                 Tasks will appear here
//               </div>
//             </div>
//           </div>

//           {/* Actions */}
//           <div className="flex gap-3 pt-4 border-t border-zinc-700/40">
//             <button
//               type="submit"
//               disabled={!name.trim() || isCreating}
//               className="flex-1 px-4 py-3 bg-emerald-600/90 hover:bg-emerald-500/90 disabled:bg-zinc-600/50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors duration-200"
//             >
//               {isCreating ? (
//                 <span className="flex items-center justify-center gap-2">
//                   <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
//                   Creating...
//                 </span>
//               ) : (
//                 'Create List'
//               )}
//             </button>
//             <button
//               type="button"
//               onClick={handleClose}
//               disabled={isCreating}
//               className="px-4 py-3 bg-zinc-600/80 hover:bg-zinc-500/80 disabled:opacity-50 text-zinc-200 font-medium rounded-lg transition-colors duration-200"
//             >
//               Cancel
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// }