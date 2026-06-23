import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MdSearch, MdClose, MdSentimentVeryDissatisfied } from 'react-icons/md';
import { EMOJI_SEARCH_DATA, EMOJI_CATEGORIES } from './emojiData';

interface CustomEmojiPickerProps {
  onEmojiSelect: (emoji: string) => void;
  onClose: () => void;
}

// Words that will rotate in placeholder with fade effect
const FLIP_WORDS = ['emojis', 'emotions', 'expressions'];

// Subtle hover background colors for emoji buttons
const HOVER_COLORS = [
  'hover:bg-red-100/20', 'hover:bg-blue-100/20', 'hover:bg-green-100/20', 'hover:bg-yellow-100/20',
  'hover:bg-purple-100/20', 'hover:bg-pink-100/20', 'hover:bg-indigo-100/20', 'hover:bg-teal-100/20',
  'hover:bg-orange-100/20', 'hover:bg-cyan-100/20', 'hover:bg-lime-100/20', 'hover:bg-emerald-100/20'
];

// Helper function to get consistent hover color for each emoji
const getEmojiHoverColor = (emojiName: string): string => {
  let hash = 0;
  for (let i = 0; i < emojiName.length; i++) {
    hash = emojiName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % HOVER_COLORS.length;
  return HOVER_COLORS[index];
};

const CustomEmojiPicker: React.FC<CustomEmojiPickerProps> = ({ onEmojiSelect, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('Smileys & Emotion');
  const [wordIndex, setWordIndex] = useState(0);
  const [showPlaceholder, setShowPlaceholder] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Fade animation for placeholder text (same as CreateEvalTypeModal)
  useEffect(() => {
    const interval = setInterval(() => {
      setShowPlaceholder(false);

      setTimeout(() => {
        setWordIndex((prev) => (prev + 1) % FLIP_WORDS.length);
        setShowPlaceholder(true);
      }, 300); // fade out, then swap, then fade in
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Enhanced search function with name and tag matching
  const filteredEmojis = useMemo(() => {
    if (!searchTerm.trim()) {
      return EMOJI_CATEGORIES[activeCategory as keyof typeof EMOJI_CATEGORIES] || [];
    }

    const query = searchTerm.toLowerCase().trim();
    const searchResults: Array<{ emoji: string; name: string; tags: string[] }> = [];

    // Search through all emoji data
    Object.values(EMOJI_SEARCH_DATA).forEach(emojiData => {
      const { name, tags } = emojiData;
      
      // Search in name (exact and partial matches)
      if (name.toLowerCase().includes(query)) {
        searchResults.push(emojiData);
        return;
      }
      
      // Search in tags (exact and partial matches)
      if (tags.some(tag => tag.toLowerCase().includes(query))) {
        searchResults.push(emojiData);
        return;
      }
      
      // Search for partial matches in name parts (e.g., "cat" matches "cat_face")
      if (name.toLowerCase().split('_').some(part => part.includes(query))) {
        searchResults.push(emojiData);
        return;
      }
      
      // Search for partial matches in individual tag words
      if (tags.some(tag => tag.toLowerCase().split(' ').some(word => word.includes(query)))) {
        searchResults.push(emojiData);
        return;
      }
    });

    // Remove duplicates and prioritize exact matches
    const uniqueResults = searchResults
      .filter((item, index, self) => 
        index === self.findIndex(t => t.emoji === item.emoji)
      )
      .sort((a, b) => {
        // Prioritize exact name matches
        const aExactName = a.name.toLowerCase() === query ? 1 : 0;
        const bExactName = b.name.toLowerCase() === query ? 1 : 0;
        if (aExactName !== bExactName) return bExactName - aExactName;
        
        // Then prioritize exact tag matches
        const aExactTag = a.tags.some(tag => tag.toLowerCase() === query) ? 1 : 0;
        const bExactTag = b.tags.some(tag => tag.toLowerCase() === query) ? 1 : 0;
        if (aExactTag !== bExactTag) return bExactTag - aExactTag;
        
        // Then by name starts with
        const aStartsName = a.name.toLowerCase().startsWith(query) ? 1 : 0;
        const bStartsName = b.name.toLowerCase().startsWith(query) ? 1 : 0;
        if (aStartsName !== bStartsName) return bStartsName - aStartsName;
        
        return 0;
      })
      .slice(0, 64); // Limit to 64 results for performance

    return uniqueResults;
  }, [searchTerm, activeCategory]);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  const handleEmojiClick = (emoji: string) => {
    onEmojiSelect(emoji);
    onClose();
  };

  const clearSearch = () => {
    setSearchTerm('');
    setActiveCategory('Smileys & Emotion');
    searchInputRef.current?.focus();
  };

  const handleCategoryClick = (category: string) => {
    setActiveCategory(category);
    setSearchTerm('');
  };

  return (
    <div className="relative">
      {/* Main container with fixed Tailwind height */}
      <div 
        className="border border-white/10 rounded-lg overflow-hidden relative w-64 h-75 shadow-2xl"
        style={{
          backgroundColor: 'rgba(24, 24, 27, 0.95)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        {/* Search Bar - Fixed height with fade animation */}
        <div className="p-3 border-b border-white/10 h-15">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MdSearch className="h-4 w-4 text-zinc-400" />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-10 py-2 text-sm text-zinc-200 placeholder-transparent rounded-md bg-zinc-800/60 transition-colors duration-300"
              style={{
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
                caretColor: 'white',
              }}
            />
            {!searchTerm && (
              <span
                className={`absolute left-10 top-1/2 -translate-y-1/2 text-sm text-zinc-400 transition-opacity duration-300 pointer-events-none ${
                  showPlaceholder ? 'opacity-100' : 'opacity-0'
                }`}
              >
                Search {FLIP_WORDS[wordIndex]}...
              </span>
            )}
            {searchTerm && (
              <button
                onClick={clearSearch}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-200 transition-colors duration-200"
              >
                <MdClose className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs - Original zinc styling */}
        {!searchTerm.trim() && (
          <div className="relative flex overflow-x-auto border-b border-white/10 scrollbar-none px-2 py-2 h-10">
            {Object.keys(EMOJI_CATEGORIES).map((category) => {
              const shortName = category.split(' ')[0];
              const isActive = activeCategory === category;
              
              return (
                <button
                  key={category}
                  onClick={() => handleCategoryClick(category)}
                  className={`flex items-center justify-center h-full px-3 py-1 text-xs whitespace-nowrap transition-colors duration-200 flex-shrink-0 mx-1 rounded-md ${
                    isActive
                      ? 'text-zinc-200 bg-zinc-700/50'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/20'
                  }`}
                >
                  {shortName}
                </button>
              );
            })}
          </div>
        )}

        {/* Emoji Grid - Remaining height with scroll */}
        <div className={`p-3 overflow-y-auto overscroll-contain ${searchTerm.trim() ? 'h-52' : 'h-48'}`}>
          {filteredEmojis.length > 0 ? (
            <>
              {/* Search results header */}
              {searchTerm.trim() && (
                <div className="text-xs text-zinc-400 mb-2 px-1 flex items-center gap-1">
                  <span className="w-1 h-1 bg-blue-400 rounded-full animate-pulse"></span>
                  {filteredEmojis.length} result{filteredEmojis.length !== 1 ? 's' : ''} for "{searchTerm}"
                </div>
              )}
              
              {/* Grid - 6 columns with different hover colors */}
              <div className="grid grid-cols-6 gap-1">
                {filteredEmojis.map((emojiData, index) => {
                  const hoverColor = getEmojiHoverColor(emojiData.name);
                  
                  return (
                    <button
                      key={`${emojiData.emoji}-${index}`}
                      onClick={() => handleEmojiClick(emojiData.emoji)}
                      className={`w-8 h-8 flex items-center justify-center rounded-md text-base transition-all duration-200 min-h-[2rem] min-w-[2rem] hover:scale-110 active:scale-95 ${hoverColor}`}
                      title={`${emojiData.emoji} ${emojiData.name}`}
                    >
                      <span className="select-none">{emojiData.emoji}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Beautiful no results state */
            <div className="flex flex-col items-center justify-center h-full text-center space-y-4">

              <div className="space-y-2">
                <div className="text-zinc-300 font-medium">
                  No emojis found
                </div>
                {searchTerm.trim() && (
                  <div className="text-zinc-500 text-xs">
                    No results for <span className="text-white font-medium">"{searchTerm}"</span>
                  </div>
                )}
                <div className="text-zinc-600 text-xs">
                  Try a different search term
                </div>
              </div>
              {searchTerm.trim() && (
                <button 
                  onClick={clearSearch}
                  className="text-xs text-zinc-300 hover:text-zinc-100 px-4 py-2 rounded-lg bg-zinc-700/50 hover:bg-zinc-600/50 border border-white/10 transition-all duration-200 hover:scale-105 active:scale-95"
                >
                  Clear search
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomEmojiPicker;
