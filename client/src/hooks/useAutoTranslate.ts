/**
 * useAutoTranslate — Hook that provides an AI-powered auto-translate function.
 * When enabled, it batches visible text nodes and translates them via the LLM backend.
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { trpc } from "@/lib/trpc";

const TRANSLATE_STORAGE_KEY = "triveracore-auto-translate";
const TRANSLATION_CACHE_KEY = "triveracore-translation-cache";

// In-memory cache for translated strings (persisted to sessionStorage)
function getCache(): Record<string, Record<string, string>> {
  try {
    const raw = sessionStorage.getItem(TRANSLATION_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function setCache(cache: Record<string, Record<string, string>>) {
  try { sessionStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(cache)); } catch {}
}

export function useAutoTranslate() {
  const { i18n } = useTranslation();
  const currentLang = i18n.language?.split("-")[0] || "en";

  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(TRANSLATE_STORAGE_KEY) === "true"; } catch { return false; }
  });
  const [isTranslating, setIsTranslating] = useState(false);
  const translateMut = trpc.translation.translateBatch.useMutation();
  const originalTextsRef = useRef<Map<Element, string>>(new Map());

  // Toggle auto-translate on/off
  const toggle = useCallback(() => {
    setEnabled(prev => {
      const next = !prev;
      try { localStorage.setItem(TRANSLATE_STORAGE_KEY, String(next)); } catch {}
      return next;
    });
  }, []);

  // Translate all visible text in the main content area
  const translatePage = useCallback(async () => {
    if (currentLang === "en") return; // No need to translate English
    setIsTranslating(true);

    try {
      // Find the main content area
      const mainEl = document.querySelector("main") ?? document.querySelector("[data-content]") ?? document.body;
      
      // Collect text elements that need translation
      const elements: Element[] = [];
      const textsToTranslate: string[] = [];
      const cache = getCache();
      const langCache = cache[currentLang] ?? {};

      const walker = document.createTreeWalker(
        mainEl,
        NodeFilter.SHOW_ELEMENT,
        {
          acceptNode: (node) => {
            const el = node as Element;
            // Skip script, style, code, pre, input elements
            const tag = el.tagName?.toLowerCase();
            if (["script", "style", "code", "pre", "input", "textarea", "select", "svg", "canvas"].includes(tag)) {
              return NodeFilter.FILTER_REJECT;
            }
            // Skip elements with data-no-translate
            if (el.hasAttribute("data-no-translate")) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      while (walker.nextNode()) {
        const el = walker.currentNode as Element;
        // Only translate direct text content (not child element text)
        const directText = Array.from(el.childNodes)
          .filter(n => n.nodeType === Node.TEXT_NODE)
          .map(n => n.textContent?.trim())
          .filter(Boolean)
          .join(" ");

        if (directText && directText.length > 1 && directText.length < 500) {
          // Check if already cached
          if (langCache[directText]) {
            // Apply cached translation
            for (const child of el.childNodes) {
              if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
                if (!originalTextsRef.current.has(el)) {
                  originalTextsRef.current.set(el, child.textContent);
                }
                child.textContent = langCache[directText];
                break;
              }
            }
          } else {
            elements.push(el);
            textsToTranslate.push(directText);
          }
        }
      }

      if (textsToTranslate.length === 0) {
        setIsTranslating(false);
        return;
      }

      // Batch translate in chunks of 40
      for (let i = 0; i < textsToTranslate.length; i += 40) {
        const batch = textsToTranslate.slice(i, i + 40);
        const batchElements = elements.slice(i, i + 40);

        const result = await translateMut.mutateAsync({
          texts: batch,
          targetLang: currentLang,
          sourceLang: "en",
        });

        // Apply translations
        for (let j = 0; j < batchElements.length; j++) {
          const el = batchElements[j];
          const translated = result.translations[j];
          if (translated && translated !== batch[j]) {
            // Store original
            for (const child of el.childNodes) {
              if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
                if (!originalTextsRef.current.has(el)) {
                  originalTextsRef.current.set(el, child.textContent);
                }
                child.textContent = translated;
                break;
              }
            }
            // Cache
            langCache[batch[j]] = translated;
          }
        }
      }

      // Persist cache
      cache[currentLang] = langCache;
      setCache(cache);
    } catch (err) {
      console.error("[AutoTranslate] Error:", err);
    } finally {
      setIsTranslating(false);
    }
  }, [currentLang, translateMut]);

  // Restore original text
  const restoreOriginals = useCallback(() => {
    originalTextsRef.current.forEach((original, el) => {
      for (const child of el.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          child.textContent = original;
          break;
        }
      }
    });
    originalTextsRef.current.clear();
  }, []);

  // Auto-translate when language changes and auto-translate is enabled
  useEffect(() => {
    if (enabled && currentLang !== "en") {
      // Small delay to let the page render
      const timer = setTimeout(() => translatePage(), 500);
      return () => clearTimeout(timer);
    } else if (currentLang === "en") {
      restoreOriginals();
    }
  }, [enabled, currentLang]);

  return {
    enabled,
    toggle,
    isTranslating,
    translatePage,
    restoreOriginals,
    currentLang,
  };
}
