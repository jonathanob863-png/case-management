import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { STALE_STATIC } from "@/lib/queryConfig";

interface TagAutoCompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Tag input with auto-complete suggestions from existing SOP tags.
 * Stores tags as comma-separated string to match existing form state.
 */
export function TagAutoComplete({ value, onChange, placeholder = "Tags (comma separated)", className }: TagAutoCompleteProps) {
  const [inputValue, setInputValue] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: allTags } = trpc.sop.getAllTags.useQuery(undefined, {
    ...STALE_STATIC,
  });

  // Parse current tags from the comma-separated value
  const currentTags = useMemo(() => {
    if (!value) return [];
    return value.split(",").map(t => t.trim()).filter(Boolean);
  }, [value]);

  // Filter suggestions based on input
  const suggestions = useMemo(() => {
    if (!allTags || !inputValue.trim()) return [];
    const query = inputValue.trim().toLowerCase();
    const currentSet = new Set(currentTags.map(t => t.toLowerCase()));
    return allTags
      .filter(t => !currentSet.has(t.tag) && t.tag.includes(query))
      .slice(0, 8);
  }, [allTags, inputValue, currentTags]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const addTag = useCallback((tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    if (!trimmed) return;
    const currentSet = new Set(currentTags.map(t => t.toLowerCase()));
    if (currentSet.has(trimmed)) return;
    const newTags = [...currentTags, trimmed];
    onChange(newTags.join(", "));
    setInputValue("");
    setHighlightIdx(-1);
    setShowSuggestions(false);
    inputRef.current?.focus();
  }, [currentTags, onChange]);

  const removeTag = useCallback((idx: number) => {
    const newTags = currentTags.filter((_, i) => i !== idx);
    onChange(newTags.join(", "));
  }, [currentTags, onChange]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (highlightIdx >= 0 && highlightIdx < suggestions.length) {
        addTag(suggestions[highlightIdx].tag);
      } else if (inputValue.trim()) {
        addTag(inputValue);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx(prev => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx(prev => Math.max(prev - 1, -1));
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setHighlightIdx(-1);
    } else if (e.key === "Backspace" && !inputValue && currentTags.length > 0) {
      removeTag(currentTags.length - 1);
    }
  };

  return (
    <div className={`relative ${className || ""}`}>
      <div
        className="flex flex-wrap gap-1 items-center min-h-[36px] rounded-md border border-input bg-transparent px-2 py-1 text-sm focus-within:ring-1 focus-within:ring-ring cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {currentTags.map((tag, idx) => (
          <Badge
            key={`${tag}-${idx}`}
            variant="secondary"
            className="text-xs gap-1 py-0.5 px-2 shrink-0"
          >
            {tag}
            <X
              className="w-3 h-3 cursor-pointer hover:text-destructive"
              onClick={e => { e.stopPropagation(); removeTag(idx); }}
            />
          </Badge>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={e => {
            setInputValue(e.target.value);
            setShowSuggestions(true);
            setHighlightIdx(-1);
          }}
          onFocus={() => { if (inputValue.trim()) setShowSuggestions(true); }}
          onKeyDown={handleKeyDown}
          placeholder={currentTags.length === 0 ? placeholder : "Add tag..."}
          className="flex-1 min-w-[80px] bg-transparent outline-none text-sm placeholder:text-muted-foreground"
        />
      </div>

      {/* Suggestions dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          {suggestions.map((s, idx) => (
            <div
              key={s.tag}
              className={`flex items-center justify-between px-3 py-1.5 text-sm cursor-pointer ${
                idx === highlightIdx ? "bg-accent text-accent-foreground" : "hover:bg-accent/50"
              }`}
              onMouseDown={e => { e.preventDefault(); addTag(s.tag); }}
              onMouseEnter={() => setHighlightIdx(idx)}
            >
              <span>{s.tag}</span>
              <span className="text-xs text-muted-foreground ml-2">used {s.count}x</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
