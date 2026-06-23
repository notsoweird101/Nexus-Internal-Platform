import { useState, useRef, useEffect } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const CommentFilterDropdown = ({
    commentFilter,
    setCommentFilter,
}: {
    commentFilter: string;
    setCommentFilter: (value: string) => void;
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const options = ["newest", "oldest", "mostLiked"];

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node)
            ) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative w-[100px]" ref={dropdownRef}>
            <div
                className={`w-full bg-transparent px-3 py-0.5 text-left rounded border ${isOpen ? "border-white/20" : "border-white/10"
                    } focus-within:ring-2 focus-within:ring-blue-500 shadow-sm transition h-6 flex items-center justify-between gap-2 cursor-pointer`}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className="text-xs font-medium text-white tracking-wide capitalize truncate">
                    {commentFilter || "Select"}
                </span>
                {isOpen ? (
                    <ChevronUp size={14} className="text-zinc-400" />
                ) : (
                    <ChevronDown size={14} className="text-zinc-400" />
                )}
            </div>

            {isOpen && (
                <div className="absolute z-50 mt-1 w-full bg-zinc-900 border border-white/10 rounded-md shadow-xl max-h-48 overflow-y-auto animate-fade-in">
                    <ul>
                        {options.map((opt, idx) => (
                            <li
                                key={idx}
                                onClick={() => {
                                    setCommentFilter(opt);
                                    setIsOpen(false);
                                }}
                                className="px-3 py-1 text-xs text-white hover:bg-zinc-800 cursor-pointer transition-colors font-normal capitalize tracking-wide"
                            >
                                {opt}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default CommentFilterDropdown;
