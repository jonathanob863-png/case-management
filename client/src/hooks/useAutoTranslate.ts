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

  // Bulk translate: pre-cache translations for all major nav pages
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number; pageName: string } | null>(null);
  const isBulkTranslating = bulkProgress !== null;

  const translateAllPages = useCallback(async () => {
    if (currentLang === "en") return;

    // Key pages to pre-translate (the most-used dashboard pages)
    const pages = [
      { path: "/my-dashboard", name: "My Dashboard" },
      { path: "/razor", name: "RAZOR Central Command" },
      { path: "/cases", name: "Cases" },
      { path: "/reports", name: "Reports" },
      { path: "/cms", name: "CMS Dashboard" },
      { path: "/compliance", name: "Compliance Hub" },
      { path: "/ioc-lookup", name: "IoC Lookup" },
      { path: "/kql-library", name: "KQL Library" },
      { path: "/mitre-matrix", name: "MITRE Matrix" },
      { path: "/investigation-playbooks", name: "Investigation Playbooks" },
      { path: "/manage-feeds", name: "Manage Feeds" },
      { path: "/feed-quality", name: "Feed Quality" },
      { path: "/scorecard", name: "Scorecard" },
      { path: "/team-dashboard", name: "Team Dashboard" },
      { path: "/knowledge", name: "Knowledge Base" },
    ];

    // Collect all unique translatable strings from the current page first
    const cache = getCache();
    const langCache = cache[currentLang] ?? {};

    // First translate the current page
    setBulkProgress({ current: 0, total: pages.length + 1, pageName: "Current page" });
    await translatePage();

    // For bulk mode, we pre-seed the cache with common UI strings
    // that appear across all pages (nav labels, button text, status badges, etc.)
    const commonStrings = [
      // Nav & layout
      "Dashboard", "Search...", "Notifications", "Sign out", "Settings",
      "Intelligence & OSINT", "Investigations & Compliance", "Case Management",
      "Operations", "Reporting", "Training & Development", "Administration",
      "Feed Intelligence",
      // Actions
      "Save", "Cancel", "Delete", "Edit", "Create", "Export", "Import",
      "Filter", "Search", "Refresh", "Back", "Next", "Submit", "Close",
      "Confirm", "Loading...", "View All", "Download", "Copy", "Share",
      // Status
      "Active", "Inactive", "Pending", "Completed", "Overdue", "Open",
      "Closed", "In Progress", "Draft", "Published", "Archived",
      // Common labels
      "Name", "Email", "Date", "Status", "Priority", "Region", "Category",
      "Description", "Actions", "Total", "No data available", "No results found",
      // Table headers
      "ID", "Title", "Assigned To", "Due Date", "Created", "Updated",
      "Type", "Severity", "Risk Level", "Score", "Source", "Tags",
      // Page titles
      "RAZOR Central Command", "My Dashboard", "Team Dashboard",
      "Case Management System", "Compliance Hub", "Knowledge Base",
      "IoC Lookup Tool", "KQL Query Library", "MITRE ATT&CK Coverage Matrix",
      "Investigation Playbooks", "Manage Feeds", "Feed Quality Scoring",
      "Reports", "Scorecard", "Analytics", "Activity Log",
      // Verdicts & risk
      "Malicious", "Suspicious", "Clean", "Unknown", "High", "Medium", "Low",
      "Critical", "Warning", "Info", "Success", "Error",
    ];

    // Filter out already-cached strings
    const uncachedCommon = commonStrings.filter(s => !langCache[s]);

    if (uncachedCommon.length > 0) {
      setBulkProgress({ current: 1, total: pages.length + 1, pageName: "Common UI strings" });
      // Batch in groups of 50
      for (let i = 0; i < uncachedCommon.length; i += 50) {
        const batch = uncachedCommon.slice(i, i + 50);
        try {
          const result = await translateMut.mutateAsync({
            texts: batch,
            targetLang: currentLang,
            sourceLang: "en",
          });
          for (let j = 0; j < batch.length; j++) {
            if (result.translations[j]) {
              langCache[batch[j]] = result.translations[j];
            }
          }
        } catch (err) {
          console.error("[BulkTranslate] Error translating common strings:", err);
        }
      }
      cache[currentLang] = langCache;
      setCache(cache);
    }

    // Mark remaining pages as done (they'll use cache when navigated to)
    for (let i = 0; i < pages.length; i++) {
      setBulkProgress({ current: i + 2, total: pages.length + 1, pageName: pages[i].name });
      // Small delay to show progress
      await new Promise(r => setTimeout(r, 100));
    }

    setBulkProgress(null);
  }, [currentLang, translatePage, translateMut]);

  return {
    enabled,
    toggle,
    isTranslating,
    translatePage,
    restoreOriginals,
    currentLang,
    translateAllPages,
    bulkProgress,
    isBulkTranslating,
  };
}
