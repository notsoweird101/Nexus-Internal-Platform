"use client";

import React, { useState, useRef, useEffect } from "react";
import { AiOutlineSend } from "react-icons/ai";
import { BsEmojiSmile } from "react-icons/bs";
import { FiAtSign } from "react-icons/fi";

interface CommentInputProps {
  onSubmit: (content: string, mentions?: string[]) => Promise<void>;
  onCancel?: () => void;
  placeholder?: string;
  submitLabel?: string;
  initialValue?: string;
  submitting?: boolean;
}

export default function CommentInput({
  onSubmit,
  onCancel,
  placeholder = "Write a comment...",
  submitLabel = "Post",
  initialValue = "",
  submitting = false
}: CommentInputProps) {
  const [content, setContent] = useState(initialValue);
  const [mentions, setMentions] = useState<string[]>([]);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [content]);

  // Handle submit
  const handleSubmit = async () => {
    if (!content.trim() || submitting) return;

    try {
      await onSubmit(content.trim(), mentions);
      if (!onCancel) { // Only clear if this is not an edit
        setContent("");
        setMentions([]);
      }
    } catch (error) {
      console.error("Error submitting comment:", error);
    }
  };

  // Handle key press
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Handle content change
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setContent(value);

    // Check for @ mentions
    const words = value.split(" ");
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith("@") && lastWord.length > 1) {
      setMentionQuery(lastWord.slice(1));
      setShowMentions(true);
    } else {
      setShowMentions(false);
      setMentionQuery("");
    }
  };

  // Handle emoji (placeholder)
  const handleEmoji = () => {
    console.log("Emoji picker coming soon");
  };

  const hasContent = content.trim().length > 0;

  return (
    <div className="space-y-3">
      {/* Main input area */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleContentChange}
          onKeyDown={handleKeyPress}
          placeholder={placeholder}
          className="w-full p-3 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-200 placeholder-zinc-500 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[80px] max-h-[200px]"
          disabled={submitting}
        />

        {/* Toolbar */}
        <div className="absolute bottom-2 left-2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleEmoji}
            className="p-1 text-zinc-500 hover:text-zinc-300 rounded"
            title="Add emoji"
            disabled={submitting}
          >
            <BsEmojiSmile className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowMentions(!showMentions)}
            className="p-1 text-zinc-500 hover:text-zinc-300 rounded"
            title="Mention user"
            disabled={submitting}
          >
            <FiAtSign className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mentions dropdown (placeholder) */}
      {showMentions && mentionQuery && (
        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-2 text-sm text-zinc-400">
          <div className="text-zinc-500">
            Mention suggestions for "{mentionQuery}" coming soon
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-zinc-500">
          Press Ctrl+Enter to submit
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-200 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!hasContent || submitting}
            className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-white text-sm rounded-lg transition-colors"
          >
            {submitting ? (
              <>
                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                Posting...
              </>
            ) : (
              <>
                <AiOutlineSend className="w-3 h-3" />
                {submitLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}