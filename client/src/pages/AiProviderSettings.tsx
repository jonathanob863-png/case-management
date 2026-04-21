import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Brain, Save, TestTube, Eye, EyeOff, CheckCircle2, XCircle,
  Zap, Shield, Globe, Server, Key, Settings2
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

const PROVIDERS = [
  { id: "builtin", name: "Built-in (Platform)", desc: "Platform-provided LLM — no API key required", icon: Zap, color: "text-emerald-400" },
  { id: "openai", name: "OpenAI", desc: "GPT-4o, GPT-4, GPT-3.5 Turbo", icon: Brain, color: "text-green-400" },
  { id: "anthropic", name: "Anthropic", desc: "Claude 3.5 Sonnet, Claude 3 Opus, Claude 3 Haiku", icon: Shield, color: "text-orange-400" },
  { id: "azure", name: "Azure OpenAI", desc: "Microsoft Azure-hosted OpenAI models", icon: Globe, color: "text-primary" },
  { id: "custom", name: "Custom Endpoint", desc: "Any OpenAI-compatible API endpoint", icon: Server, color: "text-purple-400" },
];

const MODEL_OPTIONS: Record<string, string[]> = {
  builtin: ["default"],
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-4", "gpt-3.5-turbo"],
  anthropic: ["claude-3-5-sonnet-20241022", "claude-3-opus-20240229", "claude-3-haiku-20240307"],
  azure: ["gpt-4o", "gpt-4", "gpt-35-turbo"],
  custom: [],
};

interface AiConfig {
  provider: string;
  apiKey: string;
  model: string;
  endpoint: string;
  azureDeployment: string;
  azureApiVersion: string;
  maxTokens: number;
  temperature: number;
}

const DEFAULT_CONFIG: AiConfig = {
  provider: "builtin",
  apiKey: "",
  model: "default",
  endpoint: "",
  azureDeployment: "",
  azureApiVersion: "2024-02-15-preview",
  maxTokens: 2048,
  temperature: 0.3,
};

export default function AiProviderSettings() {
  const [config, setConfig] = useState<AiConfig>(DEFAULT_CONFIG);
  const [showKey, setShowKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  // Load existing config
  const { data: savedConfig, isLoading: configLoading, error: configError } = trpc.aiWriting.getConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveMut = trpc.aiWriting.saveConfig.useMutation({
    onSuccess: () => toast.success("AI provider configuration saved"),
    onError: (e) => toast.error(e.message),
  });
  const testMut = trpc.aiWriting.testConfig.useMutation({
    onSuccess: (result) => {
      setTestResult({ success: true, message: result.response || "Connection successful" });
      setTesting(false);
    },
    onError: (e) => {
      setTestResult({ success: false, message: e.message });
      setTesting(false);
    },
  });

  useEffect(() => {
    if (savedConfig && typeof savedConfig === "object") {
      const sc = savedConfig as any;
      setConfig({
        provider: sc.provider || "builtin",
        apiKey: sc.apiKey || "",
        model: sc.model || "default",
        endpoint: sc.endpoint || "",
        azureDeployment: sc.azureDeployment || "",
        azureApiVersion: sc.azureApiVersion || "2024-02-15-preview",
        maxTokens: sc.maxTokens || 2048,
        temperature: sc.temperature || 0.3,
      });
    }
  }, [savedConfig]);

  const handleSave = () => {
    saveMut.mutate({
      provider: config.provider as any,
      apiKey: config.apiKey || undefined,
      apiUrl: config.endpoint || undefined,
      model: config.model || undefined,
    });
  };

  const handleTest = () => {
    setTesting(true);
    setTestResult(null);
    testMut.mutate();
  };

  const selectedProvider = PROVIDERS.find(p => p.id === config.provider) || PROVIDERS[0];
  const ProviderIcon = selectedProvider.icon;

  const _pageLoading = configLoading;
  const _pageError = configError;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-background/80 border-b border-border/50 px-6 py-4">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings2 className="w-6 h-6 text-purple-400" />
          AI Provider Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Configure the LLM provider for AI writing assistance, grammar checking, and report generation</p>
      </div>

      <div className="p-6 max-w-3xl mx-auto space-y-6">
        {/* Provider Selection */}
        <div className="bg-card/30 border border-border/30 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4">Select Provider</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROVIDERS.map(p => {
              const Icon = p.icon;
              const active = config.provider === p.id;
              return (
                <button key={p.id} onClick={() => setConfig(c => ({ ...c, provider: p.id, model: MODEL_OPTIONS[p.id]?.[0] || "" }))}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    active ? "border-purple-500/50 bg-purple-500/10" : "border-border/30 bg-card/20 hover:border-border"
                  }`}>
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`w-4 h-4 ${p.color}`} />
                    <span className="font-medium text-sm text-foreground">{p.name}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-purple-400 ml-auto" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{p.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Configuration */}
        <div className="bg-card/30 border border-border/30 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
            <ProviderIcon className={`w-4 h-4 ${selectedProvider.color}`} />
            {selectedProvider.name} Configuration
          </h2>

          <div className="space-y-4">
            {/* API Key (not for builtin) */}
            {config.provider !== "builtin" && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-1"><Key className="w-3 h-3" /> API Key</label>
                <div className="relative">
                  <Input type={showKey ? "text" : "password"} value={config.apiKey}
                    onChange={e => setConfig(c => ({ ...c, apiKey: e.target.value }))}
                    placeholder={config.provider === "openai" ? "sk-..." : config.provider === "anthropic" ? "sk-ant-..." : "Enter API key"}
                    className="bg-card border-border text-foreground pr-10" />
                  <button onClick={() => setShowKey(!showKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Endpoint (for Azure and Custom) */}
            {(config.provider === "azure" || config.provider === "custom") && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">API Endpoint</label>
                <Input value={config.endpoint} onChange={e => setConfig(c => ({ ...c, endpoint: e.target.value }))}
                  placeholder={config.provider === "azure" ? "https://your-resource.openai.azure.com" : "https://api.example.com/v1"}
                  className="bg-card border-border text-foreground" />
              </div>
            )}

            {/* Azure-specific fields */}
            {config.provider === "azure" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Deployment Name</label>
                  <Input value={config.azureDeployment} onChange={e => setConfig(c => ({ ...c, azureDeployment: e.target.value }))}
                    placeholder="gpt-4o-deployment" className="bg-card border-border text-foreground" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">API Version</label>
                  <Input value={config.azureApiVersion} onChange={e => setConfig(c => ({ ...c, azureApiVersion: e.target.value }))}
                    className="bg-card border-border text-foreground" />
                </div>
              </div>
            )}

            {/* Model Selection */}
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Model</label>
              {MODEL_OPTIONS[config.provider]?.length ? (
                <Select value={config.model} onValueChange={v => setConfig(c => ({ ...c, model: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {MODEL_OPTIONS[config.provider].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={config.model} onChange={e => setConfig(c => ({ ...c, model: e.target.value }))}
                  placeholder="Model name" className="bg-card border-border text-foreground" />
              )}
            </div>

            {/* Advanced Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Max Tokens</label>
                <Input type="number" value={config.maxTokens} onChange={e => setConfig(c => ({ ...c, maxTokens: parseInt(e.target.value) || 2048 }))}
                  className="bg-card border-border text-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Temperature (0-1)</label>
                <Input type="number" step="0.1" min="0" max="1" value={config.temperature}
                  onChange={e => setConfig(c => ({ ...c, temperature: parseFloat(e.target.value) || 0.3 }))}
                  className="bg-card border-border text-foreground" />
              </div>
            </div>
          </div>
        </div>

        {/* Test & Save */}
        <div className="bg-card/30 border border-border/30 rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button onClick={handleTest} variant="outline" className="border-border text-foreground gap-1.5" disabled={testing}>
                <TestTube className="w-4 h-4" /> {testing ? "Testing..." : "Test Connection"}
              </Button>
              {testResult && (
                <div className={`flex items-center gap-1.5 text-sm ${testResult.success ? "text-emerald-400" : "text-red-400"}`}>
                  {testResult.success ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  {testResult.message}
                </div>
              )}
            </div>
            <Button onClick={handleSave} className="bg-purple-600 hover:bg-purple-700 gap-1.5" disabled={saveMut.isPending}>
              <Save className="w-4 h-4" /> Save Configuration
            </Button>
          </div>
        </div>

        {/* Info box */}
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4 text-sm text-primary/80">
          <p className="font-medium text-primary mb-1">How this works</p>
          <p>The AI provider you configure here powers all AI writing assistance features across the platform — grammar checking, spelling correction, sentence improvement, and report generation. The built-in provider works out of the box. To use your own provider, enter your API key and select a model. All API keys are encrypted at rest and never exposed to the frontend.</p>
        </div>
      </div>
    </div>
    </PageLoadingState>
  );
}
