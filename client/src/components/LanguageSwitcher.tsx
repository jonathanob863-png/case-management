import { useTranslation } from "react-i18next";
import { LANGUAGES, type LangCode } from "@/i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Globe, Check } from "lucide-react";
import { toast } from "sonner";

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const currentLang = (i18n.language?.split("-")[0] || "en") as LangCode;
  const currentConfig = LANGUAGES.find(l => l.code === currentLang) ?? LANGUAGES[0];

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
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{currentConfig.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
