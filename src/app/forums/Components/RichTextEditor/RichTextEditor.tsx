import React, { useEffect, useRef, useState } from "react";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import "./RichTextEditor.css";

interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  height?: string;
  maxLength?: number;
  error?: string;
  setError?: (error: string) => void;
  minWords?: number;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  id,
  value,
  onChange,
  placeholder,
  height = "h-32",
  maxLength,
  error,
  setError,
  minWords,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const quillRef = useRef<Quill | null>(null);
  const [characterCount, setCharacterCount] = useState(0);
  const [wordCount, setWordCount] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const isTextChangeFromCode = useRef(false);

  const getTailwindHeight = (heightClass: string): string => {
    const heightMap: Record<string, string> = {
      "h-20": "80px",
      "h-24": "96px",
      "h-28": "112px",
      "h-32": "128px",
      "h-36": "144px",
      "h-40": "160px",
      "h-44": "176px",
      "h-48": "192px",
    };
    return heightMap[heightClass] || "128px";
  };

  // Initialize Quill once on component mount
  useEffect(() => {
    if (containerRef.current && !quillRef.current) {
      // Initialize Quill with proper configuration
      quillRef.current = new Quill(containerRef.current, {
        theme: "snow",
        placeholder,
        modules: {
          toolbar: [
            [{ header: [1, 2, false] }],
            ["bold", "italic", "underline"],
            [{ list: "ordered" }, { list: "bullet" }],
            [{ align: ["", "center", "right", "justify"] }],
            ["link", "blockquote"],
          ],
        },
        formats: [
          "header",
          "bold",
          "italic",
          "underline",
          "list",
          "align",
          "link",
          "blockquote",
        ],
      });

      // Add essential alignment CSS dynamically
      const addAlignmentStyles = () => {
        if (!document.getElementById('quill-align-stylesheet')) {
          const styleSheet = document.createElement('style');
          styleSheet.id = 'quill-align-stylesheet';
          styleSheet.textContent = `
            /* Editor view alignment */
            .ql-editor .ql-align-center {
              text-align: center !important;
            }
            .ql-editor .ql-align-right {
              text-align: right !important;
            }
            .ql-editor .ql-align-justify {
              text-align: justify !important;
            }
            
            /* Posted content alignment (outside the editor) */
            .ql-align-center {
              text-align: center !important;
            }
            .ql-align-right {
              text-align: right !important;
            }
            .ql-align-justify {
              text-align: justify !important;
            }
          `;
          document.head.appendChild(styleSheet);
        }
      };
      
      addAlignmentStyles();

      // Set initial content
      try {
        if (value && value.includes("<") && value.includes(">")) {
          quillRef.current.root.innerHTML = value;
        } else if (value) {
          quillRef.current.setText(value);
        }
      } catch (error) {
        console.error("Error setting initial editor content:", error);
        if (value && quillRef.current) {
          quillRef.current.setText(value);
        }
      }

      // Configure editor dimensions
      const editor = containerRef.current.querySelector(".ql-editor");
      if (editor) {
        (editor as HTMLElement).style.overflowY = "auto";
        const editorHeight = height.startsWith("h-")
          ? getTailwindHeight(height)
          : height;
        const toolbarHeight = 42;
        const contentHeight = `${parseInt(editorHeight) - toolbarHeight}px`;
        (editor as HTMLElement).style.maxHeight = contentHeight;
      }

      // Set up text change handler
      quillRef.current.on("text-change", () => {
        if (!quillRef.current) return;
        if (isTextChangeFromCode.current) {
          isTextChangeFromCode.current = false;
          return;
        }

        const plainText = quillRef.current.getText().trim();
        const newCharCount = plainText.length;
        setCharacterCount(newCharCount);
        setWordCount(plainText ? plainText.split(/\s+/).length : 0);

        // Handle word count validation
        if (minWords && setError && plainText) {
          if (plainText.split(/\s+/).length < minWords) {
            setError(`Description must be at least ${minWords} words.`);
          } else {
            setError("");
          }
        }

        // Handle character limit
        if (maxLength && newCharCount > maxLength) {
          isTextChangeFromCode.current = true;
          const truncatedText = plainText.substring(0, maxLength);
          quillRef.current.setText(truncatedText);
          setCharacterCount(truncatedText.length);
          onChange(truncatedText);
          return;
        }

        // Important: Get and preserve the HTML content with styles
        const htmlContent = quillRef.current.root.innerHTML;
        onChange(htmlContent);
      });

      // Set up focus/blur handlers
      quillRef.current.root.addEventListener("focus", () => setIsFocused(true));
      quillRef.current.root.addEventListener("blur", () => setIsFocused(false));
    }
  }, [id, placeholder, minWords, setError, maxLength, height]);

  // Update editor content if value prop changes externally
  useEffect(() => {
    if (quillRef.current && value !== undefined) {
      const currentContent = quillRef.current.root.innerHTML;
      
      // Only update if the content has actually changed
      // This prevents cursor jumping issues
      if (value !== currentContent) {
        isTextChangeFromCode.current = true;
        
        try {
          if (value && value.includes("<") && value.includes(">")) {
            quillRef.current.root.innerHTML = value;
          } else if (value) {
            quillRef.current.setText(value);
          } else {
            quillRef.current.setText("");
          }
        } catch (error) {
          console.error("Error updating editor content:", error);
          quillRef.current.setText(value || "");
        }
        
        // Update counts
        const plainText = quillRef.current.getText().trim();
        setCharacterCount(plainText.length);
        setWordCount(plainText ? plainText.split(/\s+/).length : 0);
      }
    }
  }, [value]);

  const getContainerHeight = () => {
    return {
      height: height.startsWith("h-") ? getTailwindHeight(height) : height,
    };
  };

  return (
    <div className="rich-text-editor-wrapper flex flex-col gap-2 text-sm sm:text-base md:text-[16px] lg:text-[17px]">
      <div
        className={`quill-editor-container bg-zinc-900 rounded border ${
          isFocused ? "border-white/30" : "border-white/10"
        } ${error ? "border-red-400/30" : ""} transition-colors duration-200 overflow-hidden`}
        style={{ ...getContainerHeight(), display: "flex", flexDirection: "column" }}
      >
        <div
          ref={containerRef}
          className="h-full post-editor flex-1 overflow-auto hide-scrollbar"
          id={`editor-${id}`}
        />
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs sm:text-sm gap-1 sm:gap-0">
        <p className="text-gray-400 font-medium">
          {wordCount} {wordCount === 1 ? "word" : "words"}
        </p>

        <div className="flex flex-col items-end">
          {maxLength && (
            <p
              className={`font-medium ${
                characterCount > maxLength ? "text-red-400" : "text-gray-400"
              }`}
            >
              {characterCount}/{maxLength} characters
            </p>
          )}

          {error && (
            <p className="text-xs text-red-400 text-right mt-0.5 font-medium">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default RichTextEditor;