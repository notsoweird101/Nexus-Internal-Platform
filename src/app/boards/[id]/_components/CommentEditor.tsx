import React, { useState, useCallback, useRef } from "react";
import { useEditor, EditorContent, ReactNodeViewRenderer, Node, mergeAttributes } from '@tiptap/react';
import { Node as ProseMirrorNode } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Strike from '@tiptap/extension-strike';
import Placeholder from '@tiptap/extension-placeholder';
import BulletList from '@tiptap/extension-bullet-list';
import OrderedList from '@tiptap/extension-ordered-list';
import HardBreak from '@tiptap/extension-hard-break';
import { NodeViewWrapper } from '@tiptap/react';
import { AnimatePresence, motion } from 'framer-motion';
import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data';
import { 
  MdFormatBold, 
  MdFormatItalic, 
  MdFormatUnderlined,
  MdFormatStrikethrough,
  MdFormatListNumbered, 
  MdFormatListBulleted,
  MdCode,
  MdAdd,
  MdSend,
  MdAttachFile,
  MdEmojiEmotions,
  MdAlternateEmail,
  MdClose,
  MdVisibilityOff
} from 'react-icons/md';
import { FaGoogleDrive } from 'react-icons/fa';
import Tooltip from './Tooltip';
import CustomEmojiPicker from "./CustomEmojiPicker";

interface FileItem {
  id: string;
  name: string;
  size: number;
  type: string;
}

interface CommentEditorProps {
  id: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  error?: string;
  setError?: (error: string) => void;
  onMention?: () => void;
  onFileUpload?: () => void;
  onSubmit?: () => void;
  isSubmitDisabled?: boolean;
  files?: FileItem[];
  onRemoveFile?: (fileId: string) => void;
}

// Custom extensions with keyboard shortcuts
const CustomBulletList = BulletList.extend({
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-8': () => this.editor.commands.toggleBulletList(),
    };
  },
});

const CustomOrderedList = OrderedList.extend({
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-7': () => this.editor.commands.toggleOrderedList(),
    };
  },
});

const CustomHardBreak = HardBreak.extend({
  addKeyboardShortcuts() {
    return {
      'Shift-Enter': () => this.editor.commands.setHardBreak(),
    };
  },
});

const CustomStrike = Strike.extend({
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-S': () => this.editor.commands.toggleStrike(),
    };
  },
});

// Enhanced Tooltip Component with tail
const EnhancedTooltip: React.FC<{
  content: string;
  shortcut?: string;
  children: React.ReactNode;
}> = ({ content, shortcut, children }) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div 
      className="relative inline-block"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50">
          <div className="bg-zinc-900 text-zinc-200 text-xs rounded-lg px-2 py-1 whitespace-nowrap border border-white/10 shadow-lg">
            <div className="font-medium">{content}</div>
            {shortcut && (
              <div className="text-zinc-400 text-xs mt-0.5">
                {shortcut}
              </div>
            )}
            <div className="absolute top-full left-1/2 transform -translate-x-1/2">
              <div className="w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-zinc-900"></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// File Chips Component
interface FileChipsComponentProps {
  node: ProseMirrorNode;
  deleteNode: () => void;
  extension: any;
}

const FileChipsComponent: React.FC<FileChipsComponentProps> = ({ node, deleteNode, extension }) => {
  const { onRemoveFile } = extension.options;
  
  const handleRemoveFile = (fileId: string) => {
    const newFiles = node.attrs.files.filter((f: FileItem) => f.id !== fileId);
    if (newFiles.length === 0) {
      deleteNode();
    }
    if (onRemoveFile) onRemoveFile(fileId);
  };

  return (
    <NodeViewWrapper className="file-chips-wrapper">
      <div className="flex flex-wrap gap-2 p-2 mb-2">
        {node.attrs.files.map((file: FileItem) => (
          <div 
            key={file.id} 
            className="inline-flex items-center bg-zinc-700/50 text-zinc-200 px-2 py-1 rounded-full text-xs border border-white/10 max-w-32"
          >
            <MdAttachFile size={10} className="mr-1 flex-shrink-0" />
            <span className="truncate max-w-20" title={file.name}>
              {file.name.length > 15 ? `${file.name.substring(0, 15)}...` : file.name}
            </span>
            <button
              type="button"
              onClick={() => handleRemoveFile(file.id)}
              className="text-zinc-400 hover:text-red-400 ml-1 flex-shrink-0"
            >
              <MdClose size={10} />
            </button>
          </div>
        ))}
      </div>
    </NodeViewWrapper>
  );
};

// Custom File Chips Node
const FileChips = Node.create({
  name: 'fileChips',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      files: {
        default: [],
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-file-chips]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-file-chips': '' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(FileChipsComponent)
  },
});

const CommentEditor: React.FC<CommentEditorProps> = ({
  id,
  value,
  onChange,
  placeholder,
  error,
  setError,
  onMention,
  onFileUpload,
  onSubmit,
  isSubmitDisabled = false,
  files = [],
  onRemoveFile,
}) => {
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showFormattingToolbar, setShowFormattingToolbar] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInsertedRef = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: false,
        orderedList: false,  
        hardBreak: false,
        strike: false,
      }),
      CustomBulletList,
      CustomOrderedList,
      CustomHardBreak,
      Underline,
      CustomStrike,
      Placeholder.configure({
        placeholder,
      }),
      FileChips.configure({
        onRemoveFile,
      }),
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      const htmlContent = editor.getHTML();
      onChange(htmlContent);
      if (setError && error) setError('');
    },
    editorProps: {
      handleKeyDown: (view, event) => {
        if (event.key === 'Enter') {
          if (event.shiftKey) {
            return false;
          } else {
            event.preventDefault();
            if (onSubmit && !isSubmitDisabled && editor?.getText().trim()) {
              onSubmit();
              setTimeout(() => {
                editor?.commands.clearContent();
              }, 100);
            }
            return true;
          }
        }
        return false;
      }
    }
  });

  React.useEffect(() => {
    if (editor && files.length > 0 && !fileInsertedRef.current) {
      setTimeout(() => {
        const hasFileChips = editor.state.doc.content.content.some(node => node.type.name === 'fileChips');
        
        if (!hasFileChips) {
          editor.commands.insertContentAt(0, {
            type: 'fileChips',
            attrs: { files }
          });
          fileInsertedRef.current = true;
        }
      }, 0);
    }
    
    if (files.length === 0) {
      fileInsertedRef.current = false;
    }
  }, [editor, files]);

const toolbarVariants = {
  hidden: { 
    opacity: 0,
    scaleY: 0,
    transformOrigin: "top",
    transition: { duration: 0.3, ease: "easeInOut" }
  },
  visible: { 
    opacity: 1,
    scaleY: 1,
    transformOrigin: "top", 
    transition: { duration: 0.3, ease: "easeInOut" }
  },
};


  // Custom Toolbar Component with Framer Motion
  const CustomToolbar = useCallback(() => (
    <AnimatePresence>
      {showFormattingToolbar && (
        <motion.div 
          variants={toolbarVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          className="flex items-center gap-1 p-2 border-b border-white/10 overflow-hidden"
        >
          <div className="flex items-center gap-1">
            <EnhancedTooltip content="Bold" shortcut="⌘B">
              <button 
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('bold') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Bold"
              >
                <MdFormatBold size={14} />
              </button>
            </EnhancedTooltip>
            
            <EnhancedTooltip content="Italic" shortcut="⌘I">
              <button 
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('italic') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Italic"
              >
                <MdFormatItalic size={14} />
              </button>
            </EnhancedTooltip>
            
            <EnhancedTooltip content="Underline" shortcut="⌘U">
              <button 
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('underline') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Underline"
              >
                <MdFormatUnderlined size={14} />
              </button>
            </EnhancedTooltip>

            <EnhancedTooltip content="Strikethrough" shortcut="⌘⇧S">
              <button 
                onClick={() => editor?.chain().focus().toggleStrike().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('strike') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Strikethrough"
              >
                <MdFormatStrikethrough size={14} />
              </button>
            </EnhancedTooltip>
          </div>
          
          <div className="w-px h-4 bg-white/10 mx-2"></div>
          
          <div className="flex items-center gap-1">
            <EnhancedTooltip content="Numbered List" shortcut="⌘⇧7">
              <button 
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('orderedList') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Numbered List"
              >
                <MdFormatListNumbered size={14} />
              </button>
            </EnhancedTooltip>
            
            <EnhancedTooltip content="Bullet List" shortcut="⌘⇧8">
              <button 
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('bulletList') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Bullet List"
              >
                <MdFormatListBulleted size={14} />
              </button>
            </EnhancedTooltip>
            
            <EnhancedTooltip content="Code Block" shortcut="⌘⇧C">
              <button 
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                  editor?.isActive('codeBlock') ? 'bg-white/10 text-zinc-200' : ''
                }`}
                type="button"
                aria-label="Code Block"
              >
                <MdCode size={14} />
              </button>
            </EnhancedTooltip>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  ), [showFormattingToolbar, editor]);

  // Bottom Toolbar Component
  const BottomToolbar = useCallback(() => (
    <div className="flex items-center justify-between p-2 border-t border-white/10">
      <div className="flex items-center gap-2">
        <div className="relative">
          <EnhancedTooltip content="Upload options">
            <button
              type="button"
              onClick={() => setShowPlusMenu(!showPlusMenu)}
              className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                showPlusMenu ? 'bg-white/10 text-zinc-200' : ''
              }`}
              aria-label="Upload options"
            >
              <MdAdd size={16} />
            </button>
          </EnhancedTooltip>
          
          {showPlusMenu && (
            <div className="absolute bottom-full left-0 mb-2 bg-zinc-900/90 border border-white/10 rounded-lg backdrop-blur-sm shadow-xl py-1 z-20 min-w-44">
              <button
                type="button"
                onClick={() => {
                  if (onFileUpload) onFileUpload();
                  setShowPlusMenu(false);
                }}
                className="flex items-center gap-3 w-full px-3 py-2 text-sm text-zinc-300 hover:bg-white/10 transition-colors"
              >
                <MdAttachFile size={14} />
                Upload from device
              </button>
              <button
                type="button"
                onClick={() => {
                  console.log('Google Drive upload');
                  setShowPlusMenu(false);
                }}
                className="flex items-center gap-3 w-full px-3 py-2 text-sm text-zinc-300 hover:bg-white/10 transition-colors"
              >
                <FaGoogleDrive size={14} />
                Upload from Drive
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <EnhancedTooltip content="Emoji picker">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
                showEmojiPicker ? 'bg-white/10 text-zinc-200' : ''
              }`}
              aria-label="Emoji picker"
            >
              <MdEmojiEmotions size={16} />
            </button>
          </EnhancedTooltip>

          {/* ✅ NEW: Custom styled emoji picker */}
{showEmojiPicker && (
  <div className="absolute bottom-full right-0 mb-2 z-50">
    <CustomEmojiPicker
      onEmojiSelect={(emoji) => {
        editor?.chain().focus().insertContent(emoji).run();
        setShowEmojiPicker(false);
      }}
      onClose={() => setShowEmojiPicker(false)}
    />
  </div>
)}
        </div>

        <EnhancedTooltip content="Mention" shortcut="@">
          <button
            type="button"
            onClick={() => {
              if (onMention) onMention();
              editor?.chain().focus().insertContent('@').run();
            }}
            className="w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors"
            aria-label="Mention"
          >
            <MdAlternateEmail size={16} />
          </button>
        </EnhancedTooltip>

        <EnhancedTooltip content={showFormattingToolbar ? 'Hide formatting' : 'Show formatting'}>
          <button
            type="button"
            onClick={() => setShowFormattingToolbar(!showFormattingToolbar)}
            className={`w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors ${
              showFormattingToolbar ? 'bg-white/10 text-zinc-200' : ''
            }`}
            aria-label="Toggle formatting toolbar"
          >
            <MdVisibilityOff size={16} />
          </button>
        </EnhancedTooltip>
      </div>

      <EnhancedTooltip content="Send comment" shortcut="↵">
        <button
          type="button"
          onClick={() => {
            if (onSubmit && !isSubmitDisabled && editor?.getText().trim()) {
              onSubmit();
              setTimeout(() => {
                editor?.commands.clearContent();
              }, 100);
            }
          }}
          disabled={isSubmitDisabled || !editor?.getText().trim()}
          className="w-7 h-7 flex items-center justify-center bg-blue-600/80 hover:bg-blue-600 disabled:bg-zinc-600/50 disabled:opacity-50 text-white rounded transition-colors"
          aria-label="Send comment"
        >
          <MdSend size={14} />
        </button>
      </EnhancedTooltip>
    </div>
  ), [showPlusMenu, onFileUpload, onSubmit, isSubmitDisabled, onMention, showFormattingToolbar, editor, showEmojiPicker]);

  // Close dropdowns when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.comment-editor-wrapper')) {
        setShowPlusMenu(false);
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  return (
    <div className="comment-editor-wrapper relative">
      {/* Right-pointing message tail */}
      <div className="absolute -top-2 left-4">
        <div 
          className="w-0 h-0"
          style={{
            borderTop: '8px solid transparent',
            borderBottom: '8px solid transparent', 
            borderLeft: '8px solid rgba(63, 63, 70, 0.5)'
          }}
        ></div>
      </div>

      {/* Main comment dialog with custom theme */}
      <div className="bg-zinc-800/50 border border-white/10 rounded-lg backdrop-blur-sm">
        {/* Animated formatting toolbar */}
        <CustomToolbar />
        
        {/* Editor content area */}
        <div className={`${showFormattingToolbar ? '' : 'rounded-t-lg'} relative min-h-[40px] max-h-[100px] overflow-hidden`}>
          <EditorContent 
            editor={editor}
            className="prose prose-invert max-w-none p-3 text-zinc-200 focus-within:outline-none"
            style={{
              minHeight: '40px',
              maxHeight: '100px',
              overflowY: 'auto'
            }}
          />
        </div>

        {/* Bottom toolbar */}
        <BottomToolbar />
      </div>

      {/* Error display */}
      {error && (
        <div className="text-red-400 text-xs mt-2">
          {error}
        </div>
      )}

      {/* Enhanced styles with proper list indentation */}
      <style jsx global>{`
        .ProseMirror {
          outline: none !important;
          color: #e4e4e7 !important;
          font-size: 14px !important;
          line-height: 1.5 !important;
          word-break: break-word !important;
          overflow-wrap: break-word !important;
        }
        
        .ProseMirror p.is-editor-empty:first-child::before {
          color: rgba(255, 255, 255, 0.4) !important;
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }
        
        .ProseMirror::-webkit-scrollbar {
          width: 4px;
        }
        
        .ProseMirror::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 2px;
        }
        
        .ProseMirror strong {
          font-weight: 600 !important;
        }
        
        .ProseMirror em {
          font-style: italic !important;
        }
        
        .ProseMirror u {
          text-decoration: underline !important;
        }
        
        .ProseMirror s {
          text-decoration: line-through !important;
        }
        
        .ProseMirror ol {
          list-style-type: decimal !important;
          padding-left: 1.25rem !important;
          margin: 0.5rem 0 !important;
        }
        
        .ProseMirror ul {
          list-style-type: disc !important;
          padding-left: 1.25rem !important;
          margin: 0.5rem 0 !important;
        }
        
        .ProseMirror ol li,
        .ProseMirror ul li {
          display: list-item !important;
          margin: 0.25rem 0 !important;
          padding-left: 0 !important;
        }
        
        .ProseMirror pre {
          background: rgba(255, 255, 255, 0.1) !important;
          border: 1px solid rgba(255, 255, 255, 0.1) !important;
          border-radius: 4px !important;
          padding: 0.75rem !important;
          margin: 0.5rem 0 !important;
        }
        
        .ProseMirror code {
          background: rgba(255, 255, 255, 0.1) !important;
          border-radius: 3px !important;
          padding: 0.2rem 0.4rem !important;
          font-size: 0.85em !important;
        }
      `}</style>
    </div>
  );
};

export default CommentEditor;
