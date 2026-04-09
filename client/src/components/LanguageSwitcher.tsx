import { useTranslation } from "react-i18next";
import { LANGUAGES, type LangCode } from "@/i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Globe, Check, Wand2, Loader2, Languages } from "lucide-react";
import { toast } from "sonner";
import { useAutoTranslate } from "@/hooks/useAutoTranslate";

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const currentLang = (i18n.language?.split("-")[0] || "en") as LangCode;
  const currentConfig = LANGUAGES.find(l => l.code === currentLang) ?? LANGUAGES[0];
  const {
    enabled: autoTranslateEnabled,
    toggle: toggleAutoTranslate,
    isTranslating,
    translatePage,
    translateAllPages,
    bulkProgress,
    isBulkTranslating,
  } = useAutoTranslate();

  const handleChange = (code: LangCode) => {
    if (code === currentLang) return;
    i18n.changeLanguage(code);

    // Set document direction for RTL languages
    const langConfig = LANGUAGES.find(l => l.code === code);
    if (langConfig) {
      document.documentElement.dir = langConfig.dir;
      document.documentElement.lang = code;
    }

    const label = langConfig?.label ?? code;
    toast.success(`Language changed to ${label}`);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs font-medium bg-transparent border-none hover:bg-accent"
          title={`Current language: ${currentConfig.label}`}
        >
          {isTranslating || isBulkTranslating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Globe className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">{currentConfig.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {LANGUAGES.map(lang => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleChange(lang.code)}
            className="cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <span className="text-base">{lang.flag}</span>
              <span className="text-sm">{lang.label}</span>
            </div>
            {lang.code === currentLang && (
              <Check className="h-4 w-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        {/* Auto-translate toggle */}
        <DropdownMenuItem
          onClick={(e) => {
            e.preventDefault();
            toggleAutoTranslate();
            toast.info(autoTranslateEnabled ? "AI auto-translate disabled" : "AI auto-translate enabled — page content will be translated automatically");
          }}
          className="cursor-pointer flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-purple-400" />
            <span className="text-sm">AI Auto-Translate</span>
          </div>
          <div className={`w-8 h-4 rounded-full transition-colors ${autoTranslateEnabled ? "bg-purple-500" : "bg-muted-foreground/30"} relative`}>
            <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${autoTranslateEnabled ? "translate-x-4" : "translate-x-0.5"}`} />
          </div>
        </DropdownMenuItem>

        {/* Manual translate button (when not English) */}
        {currentLang !== "en" && (
          <>
            <DropdownMenuItem
              onClick={() => {
                translatePage();
                toast.info("Translating page content...");
              }}
              disabled={isTranslating || isBulkTranslating}
              className="cursor-pointer flex items-center gap-2"
            >
              {isTranslating ? (
                <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
              ) : (
                <Globe className="h-4 w-4 text-blue-400" />
              )}
              <span className="text-sm">Translate This Page</span>
            </DropdownMenuItem>

            {/* Translate All Pages — bulk mode */}
            <DropdownMenuItem
              onClick={() => {
                translateAllPages();
                toast.info("Pre-caching translations for all pages...");
              }}
              disabled={isTranslating || isBulkTranslating}
              className="cursor-pointer flex items-center gap-2"
            >
              {isBulkTranslating ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              ) : (
                <Languages className="h-4 w-4 text-emerald-400" />
              )}
              <div className="flex-1">
                <span className="text-sm">Translate All Pages</span>
                {bulkProgress && (
                  <div className="mt-1">
                    <div className="text-[10px] text-muted-foreground truncate">{bulkProgress.pageName}</div>
                    <div className="w-full bg-muted/30 rounded-full h-1 mt-0.5">
                      <div
                        className="h-1 rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
