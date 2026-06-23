import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface CreateEvalTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (evalTypeName: string, categoryName: string) => void;
  isLoading?: boolean;
}

export default function CreateEvalTypeModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  isLoading = false 
}: CreateEvalTypeModalProps) {
  const [evalTypeName, setEvalTypeName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [errors, setErrors] = useState<{ evalType?: string; category?: string }>({});

const evalTypeSuggestions = [
  'Performance Tests',
  'Tool Benchmarks',
  'Model Evaluation',
  'Workflow Checks',
  'Model Scans'
];

const categorySuggestions = [
  'basic-tests',
  'advanced-cases',
  'Params-check',
  'logic-eval',
  'visual-eval'
];

const [evalIndex, setEvalIndex] = useState(0);
const [catIndex, setCatIndex] = useState(0);
const [showEvalPlaceholder, setShowEvalPlaceholder] = useState(true);
const [showCatPlaceholder, setShowCatPlaceholder] = useState(true);

useEffect(() => {
  const interval = setInterval(() => {
    setShowEvalPlaceholder(false);
    setShowCatPlaceholder(false);

    setTimeout(() => {
      setEvalIndex((prev) => (prev + 1) % evalTypeSuggestions.length);
      setCatIndex((prev) => (prev + 1) % categorySuggestions.length);
      setShowEvalPlaceholder(true);
      setShowCatPlaceholder(true);
    }, 300); // fade out, then swap, then fade in
  }, 2000);

  return () => clearInterval(interval);
}, []);

  const validateForm = () => {
    const newErrors: { evalType?: string; category?: string } = {};
    
    if (!evalTypeName.trim()) {
      newErrors.evalType = 'Eval type name is required';
    } else if (evalTypeName.trim().length < 2) {
      newErrors.evalType = 'Eval type name must be at least 2 characters';
    }
    
    if (!categoryName.trim()) {
      newErrors.category = 'Category name is required';
    } else if (categoryName.trim().length < 2) {
      newErrors.category = 'Category name must be at least 2 characters';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      onSubmit(evalTypeName.trim(), categoryName.trim());
  
      // Clear fields after successful submission
      setEvalTypeName('');
      setCategoryName('');
      setErrors({});
    }
  };
  

  const handleClose = () => {
    setEvalTypeName('');
    setCategoryName('');
    setErrors({});
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isLoading) {
      handleSubmit();
    } else if (e.key === 'Escape') {
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={handleClose}>
      <div 
        className="bg-zinc-800/60 backdrop-blur-md border border-white/10 rounded-lg p-6 w-full max-w-md mx-4 shadow-2xl"
        onKeyDown={handleKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-white">Create New Eval Type</h3>
          <button
            onClick={handleClose}
            className="text-zinc-400 hover:text-white transition-colors"
            disabled={isLoading}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="evalTypeName" className="block text-sm font-medium text-zinc-300 mb-2">
              Eval Type Name
            </label>
            <div className="relative">
  <input
    type="text"
    id="evalTypeName"
    value={evalTypeName}
    onChange={(e) => setEvalTypeName(e.target.value)}
    className={`w-full px-3 py-2 bg-zinc-900 border rounded-lg text-white placeholder-transparent focus:outline-none focus:ring-none focus:border-white/30 transition-colors ${
      errors.evalType ? 'border-red-500' : 'border-white/10'
    }`}
    disabled={isLoading}
    autoFocus
  />
  {!evalTypeName && (
    <span
    className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 transition-opacity duration-300 pointer-events-none ${
      showEvalPlaceholder ? 'opacity-100' : 'opacity-0'
    }`}
    >
      e.g., {evalTypeSuggestions[evalIndex]}
    </span>
  )}
</div>

            {errors.evalType && (
              <p className="text-red-400 text-xs mt-1">{errors.evalType}</p>
            )}
          </div>
          
          <div>
            <label htmlFor="categoryName" className="block text-sm font-medium text-zinc-300 mb-2">
              Default Category Name
            </label>
            <div className="relative">
  <input
    type="text"
    id="categoryName"
    value={categoryName}
    onChange={(e) => setCategoryName(e.target.value)}
    className={`w-full px-3 py-2 bg-zinc-900 border rounded-lg text-white placeholder-transparent focus:outline-none focus:ring-none focus:border-white/30 transition-colors ${
      errors.evalType ? 'border-red-500' : 'border-white/10'
    }`}
    disabled={isLoading}
  />
  {!categoryName && (
    <span
    className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500 transition-opacity duration-300 pointer-events-none ${
      showEvalPlaceholder ? 'opacity-100' : 'opacity-0'
    }`}
  >
      e.g., {categorySuggestions[catIndex]}
    </span>
  )}
</div>

            {errors.category && (
              <p className="text-red-400 text-xs mt-1">{errors.category}</p>
            )}
          </div>
          
          <div className="flex space-x-3 pt-4">
          <button
  onClick={handleClose}
  className="flex-1 px-4 py-2 bg-zinc-700/60 hover:bg-zinc-800 border border-white/10 text-white rounded-lg transition-colors disabled:opacity-50"
  disabled={isLoading}
>
  Cancel
</button>
<button
  onClick={handleSubmit}
  className="flex-1 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center"
  disabled={isLoading}
>
  {isLoading ? (
    <div className="w-4 h-4 border border-white/10 border-t-white rounded-full animate-spin" />
  ) : (
    'Create'
  )}
</button>

          </div>
        </div>
      </div>
    </div>
  );
}