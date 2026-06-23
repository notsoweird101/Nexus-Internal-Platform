// /boards/[id]/_components/GlobalSearchModal.tsx
/**
 * PURPOSE: Global search across tasks, files, and links within a board
 * FIXED: Updated to use new Zustand + TanStack Query architecture
 */

'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSingleBoard } from '../../_hooks/useSingleBoard'; // FIXED: Updated import

interface SearchResult {
  id: string;
  type: 'task' | 'file' | 'link';
  title: string;
  description?: string;
  url?: string;
  listName?: string;
  matchedText?: string;
  createdAt?: Date;
  taskId?: string; // For files and links to reference parent task
}

interface Link {
  url: string;
  title?: string;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

export function GlobalSearchModal({ isOpen, onClose, boardId }: GlobalSearchModalProps) {
  const { tasks, lists } = useSingleBoard(boardId); // FIXED: Pass boardId
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle keyboard navigation
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isOpen) return;

      switch (event.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowDown':
          event.preventDefault();
          setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
          break;
        case 'ArrowUp':
          event.preventDefault();
          setSelectedIndex(prev => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          event.preventDefault();
          if (results[selectedIndex]) {
            handleResultClick(results[selectedIndex]);
          }
          break;
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, selectedIndex, onClose]);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [results]);

  // Search function
  useEffect(() => {
    if (!query.trim() || !tasks || !lists) {
      setResults([]);
      return;
    }

    setIsLoading(true);
    
    // Debounce search
    const timeoutId = setTimeout(() => {
      performSearch(query.toLowerCase());
      setIsLoading(false);
    }, 150);

    return () => clearTimeout(timeoutId);
  }, [query, tasks, lists]);

  const performSearch = (searchQuery: string) => {
    const searchResults: SearchResult[] = [];

    // Search tasks
    tasks.forEach((task: any) => {
      const listName = lists.find((list: any) => list.id === task.listId)?.name || 'Unknown List';
      
      // Convert Firestore Timestamp to Date if needed
      const taskCreatedAt = task.createdAt instanceof Date 
        ? task.createdAt 
        : task.createdAt && typeof task.createdAt === 'object' && 'toDate' in task.createdAt
        ? (task.createdAt as any).toDate()
        : new Date();
      
      // Search in title
      if (task.title.toLowerCase().includes(searchQuery)) {
        searchResults.push({
          id: task.id,
          type: 'task',
          title: task.title,
          description: task.description,
          listName,
          matchedText: task.title,
          createdAt: taskCreatedAt
        });
      }
      
      // Search in description (only if title didn't match)
      else if (task.description?.toLowerCase().includes(searchQuery)) {
        searchResults.push({
          id: task.id,
          type: 'task',
          title: task.title,
          description: task.description,
          listName,
          matchedText: task.description,
          createdAt: taskCreatedAt
        });
      }
      
      // Search in tags (only if title and description didn't match)
      else if (task.tags?.some((tag: string) => tag.toLowerCase().includes(searchQuery))) {
        const matchedTag = task.tags.find((tag: string) => tag.toLowerCase().includes(searchQuery));
        searchResults.push({
          id: task.id,
          type: 'task',
          title: task.title,
          description: task.description,
          listName,
          matchedText: `Tag: ${matchedTag}`,
          createdAt: taskCreatedAt
        });
      }

      // Search in links
      if (task.links && Array.isArray(task.links)) {
        task.links.forEach((link: string | Link, linkIndex: number) => {
          // Handle both string URLs and link objects
          const linkUrl: string = typeof link === 'string' ? link : (link as Link)?.url || '';
          const linkTitle: string | undefined = typeof link === 'string' ? undefined : (link as Link)?.title;
          
          if (!linkUrl) return;

          const linkMatches = (
            linkUrl.toLowerCase().includes(searchQuery) ||
            (linkTitle && linkTitle.toLowerCase().includes(searchQuery))
          );

          if (linkMatches) {
            searchResults.push({
              id: `${task.id}-link-${linkIndex}`,
              type: 'link',
              title: linkTitle || linkUrl || 'Untitled Link',
              description: `In task: ${task.title}`,
              url: linkUrl,
              listName,
              matchedText: linkTitle || linkUrl,
              createdAt: taskCreatedAt,
              taskId: task.id
            });
          }
        });
      }

      // Search in linkPreviews
      if (task.linkPreviews && Array.isArray(task.linkPreviews)) {
        task.linkPreviews.forEach((preview: any, previewIndex: number) => {
          const previewMatches = (
            preview.url?.toLowerCase().includes(searchQuery) ||
            preview.title?.toLowerCase().includes(searchQuery) ||
            preview.description?.toLowerCase().includes(searchQuery) ||
            preview.domain?.toLowerCase().includes(searchQuery)
          );

          if (previewMatches) {
            searchResults.push({
              id: `${task.id}-preview-${previewIndex}`,
              type: 'link',
              title: preview.title || preview.url || 'Link Preview',
              description: `${preview.description || ''} (In task: ${task.title})`,
              url: preview.url,
              listName,
              matchedText: preview.title || preview.url,
              createdAt: taskCreatedAt,
              taskId: task.id
            });
          }
        });
      }

      // Search in attachments
      if (task.attachments && Array.isArray(task.attachments)) {
        task.attachments.forEach((attachment: any, attachmentIndex: number) => {
          if (attachment.name?.toLowerCase().includes(searchQuery)) {
            // Determine file type for better display
            const fileExtension = attachment.name.split('.').pop()?.toLowerCase();
            const fileType = getFileType(fileExtension);
            
            searchResults.push({
              id: `${task.id}-file-${attachmentIndex}`,
              type: 'file',
              title: attachment.name || 'Unnamed File',
              description: `${fileType} • ${attachment.size || 'Unknown size'} (In task: ${task.title})`,
              url: attachment.url,
              listName,
              matchedText: attachment.name,
              createdAt: taskCreatedAt,
              taskId: task.id
            });
          }
        });
      }
    });

    // Sort results by relevance (exact matches first, then by date)
    searchResults.sort((a, b) => {
      const aExact = a.title.toLowerCase() === searchQuery;
      const bExact = b.title.toLowerCase() === searchQuery;
      
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
      
      // Group by type: tasks first, then files, then links
      const typeOrder = { task: 0, file: 1, link: 2 };
      const typeComparison = typeOrder[a.type] - typeOrder[b.type];
      if (typeComparison !== 0) return typeComparison;
      
      // Then by date (newest first)
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

    setResults(searchResults.slice(0, 20)); // Limit to 20 results
  };

  const getFileType = (extension?: string): string => {
    if (!extension) return 'File';
    
    const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'];
    const documentTypes = ['pdf', 'doc', 'docx', 'txt', 'rtf'];
    const spreadsheetTypes = ['xls', 'xlsx', 'csv'];
    const presentationTypes = ['ppt', 'pptx'];
    const archiveTypes = ['zip', 'rar', '7z', 'tar'];
    const videoTypes = ['mp4', 'avi', 'mov', 'wmv', 'flv'];
    const audioTypes = ['mp3', 'wav', 'flac', 'aac'];

    if (imageTypes.includes(extension)) return 'Image';
    if (documentTypes.includes(extension)) return 'Document';
    if (spreadsheetTypes.includes(extension)) return 'Spreadsheet';
    if (presentationTypes.includes(extension)) return 'Presentation';
    if (archiveTypes.includes(extension)) return 'Archive';
    if (videoTypes.includes(extension)) return 'Video';
    if (audioTypes.includes(extension)) return 'Audio';
    
    return 'File';
  };

  const handleResultClick = (result: SearchResult) => {
    if (result.type === 'task') {
      // Navigate to task or highlight it
      console.log('Navigate to task:', result.id);
      
      // For now, just highlight the task card if it's visible
      const taskElement = document.querySelector(`[data-task-id="${result.id}"]`);
      if (taskElement) {
        taskElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        taskElement.classList.add('ring-2', 'ring-emerald-500');
        setTimeout(() => {
          taskElement.classList.remove('ring-2', 'ring-emerald-500');
        }, 3000);
      }
    } else if ((result.type === 'link' || result.type === 'file') && result.url) {
      // Open links and files in new tab
      window.open(result.url, '_blank', 'noopener,noreferrer');
    }
    onClose();
  };

  const getResultIcon = (type: SearchResult['type']) => {
    switch (type) {
      case 'task':
        return '📝';
      case 'file':
        return '📎';
      case 'link':
        return '🔗';
      default:
        return '📄';
    }
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query.trim() || !text) return text;
    
    try {
      const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      const parts = text.split(regex);
      
      return parts.map((part, index) => 
        regex.test(part) ? (
          <mark key={index} className="bg-yellow-400/30 text-yellow-200 px-1 rounded">
            {part}
          </mark>
        ) : part
      );
    } catch (error) {
      // If regex fails, return original text
      return text;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-start justify-center pt-[10vh] p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[70vh] overflow-hidden">
        
        {/* Search Input */}
        <div className="p-4 border-b border-zinc-800">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks, files, links..."
              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {isLoading && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-zinc-600 border-t-emerald-500 rounded-full animate-spin"></div>
              </div>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="overflow-y-auto max-h-[50vh]">
          {query.trim() === '' ? (
            <div className="p-8 text-center text-zinc-500">
              <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <p className="text-lg font-medium mb-2">Start typing to search...</p>
              <div className="flex items-center justify-center gap-6 mt-4 text-sm">
                <span className="flex items-center gap-2">
                  <span className="text-lg">📝</span>
                  <span>Tasks</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-lg">📎</span>
                  <span>Files</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-lg">🔗</span>
                  <span>Links</span>
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-4">
                Search across task titles, descriptions, tags, attachments, and links
              </p>
            </div>
          ) : results.length === 0 && !isLoading ? (
            <div className="p-8 text-center text-zinc-500">
              <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0112 15c-2.34 0-4.29-1.009-5.824-2.562M15 6.306A7.962 7.962 0 0112 5c-2.34 0-4.29 1.009-5.824 2.562" />
              </svg>
              <p className="text-lg font-medium mb-2">No results found</p>
              <p className="text-sm">No matches for "{query}" in tasks, files, or links</p>
              <p className="text-xs text-zinc-600 mt-2">
                Try searching for task names, file names, or website URLs
              </p>
            </div>
          ) : (
            <div className="py-2">
              {results.map((result, index) => (
                <button
                  key={result.id}
                  onClick={() => handleResultClick(result)}
                  className={`w-full text-left px-4 py-3 hover:bg-zinc-800/50 transition-colors ${
                    index === selectedIndex ? 'bg-zinc-800/70 border-l-2 border-emerald-500' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-lg mt-0.5 flex-shrink-0">{getResultIcon(result.type)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-zinc-100 truncate">
                          {highlightMatch(result.title, query)}
                        </h3>
                        <span className={`text-xs px-2 py-0.5 rounded capitalize flex-shrink-0 ${
                          result.type === 'task' ? 'bg-blue-500/20 text-blue-400' :
                          result.type === 'file' ? 'bg-green-500/20 text-green-400' :
                          'bg-purple-500/20 text-purple-400'
                        }`}>
                          {result.type}
                        </span>
                      </div>
                      
                      {result.description && (
                        <p className="text-sm text-zinc-400 truncate mb-1">
                          {highlightMatch(result.description, query)}
                        </p>
                      )}
                      
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span className="flex-shrink-0">{result.listName}</span>
                        {result.matchedText && result.matchedText !== result.title && (
                          <>
                            <span>•</span>
                            <span className="truncate">
                              Match: {highlightMatch(result.matchedText, query)}
                            </span>
                          </>
                        )}
                        {result.type !== 'task' && result.taskId && (
                          <>
                            <span>•</span>
                            <span className="text-zinc-600">
                              Task: {tasks.find((t: { id: string | undefined; }) => t.id === result.taskId)?.title?.substring(0, 20) || 'Unknown'}
                              {(tasks.find((t: { id: string | undefined; }) => t.id === result.taskId)?.title?.length || 0) > 20 ? '...' : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    
                    {/* External link indicator */}
                    {(result.type === 'link' || result.type === 'file') && result.url && (
                      <svg className="w-4 h-4 text-zinc-500 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {results.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-800 text-xs text-zinc-500">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded">↑↓</kbd>
                navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded">↵</kbd>
                select
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded">esc</kbd>
                close
              </span>
            </div>
            <span>
              {results.length} result{results.length !== 1 ? 's' : ''} 
              {results.length === 20 && <span className="ml-1 text-yellow-400">(showing first 20)</span>}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
