import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Key, Plus, Trash2, Ban, Copy, Check, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { STALE_STABLE } from "../lib/queryConfig";

const SCOPE_COLORS: Record<string, string> = {
  read: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  write: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  admin: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function ApiKeys() {
  const { user } = useAuth();

  const utils = trpc.useUtils();

  const { data: keys = [], isLoading } = trpc.apiKeys.list.useQuery(undefined, { staleTime: STALE_STABLE });
  const createMutation = trpc.apiKeys.create.useMutation({
    onSuccess: () => utils.apiKeys.list.invalidate(),
  });
  const revokeMutation = trpc.apiKeys.revoke.useMutation({
    onSuccess: () => utils.apiKeys.list.invalidate(),
  });
  const deleteMutation = trpc.apiKeys.delete.useMutation({
    onSuccess: () => utils.apiKeys.list.invalidate(),
  });

  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(["read"]);
  const [newKeyExpiry, setNewKeyExpiry] = useState<string>("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const toggleScope = (scope: string) => {
    setNewKeyScopes(prev =>
      prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = async () => {
    if (!newKeyName.trim() || newKeyScopes.length === 0) return;
    try {
      const result = await createMutation.mutateAsync({
        name: newKeyName.trim(),
        scopes: newKeyScopes as ("read" | "write" | "admin")[],
        expiresInDays: newKeyExpiry ? parseInt(newKeyExpiry) : undefined,
      });
      setCreatedKey(result.rawKey);
      setNewKeyName("");
      setNewKeyScopes(["read"]);
      setNewKeyExpiry("");
      setShowCreate(false);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to create API key");
    }
  };

  const copyKey = async () => {
    if (!createdKey) return;
    await navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeKeys = keys.filter(k => !k.revokedAt);
  const revokedKeys = keys.filter(k => k.revokedAt);

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Key className="h-6 w-6" /> API Keys
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Programmatic access via{" "}
              <code className="bg-muted px-1 rounded text-xs">
                Authorization: Bearer tc_...
              </code>
            </p>
          </div>
          <Button onClick={() => setShowCreate(true)} className="shrink-0">
            <Plus className="h-4 w-4 mr-2" /> New API Key
          </Button>
        </div>

        {/* Active Keys */}
        {isLoading ? (
          <div className="text-muted-foreground text-sm">Loading keys…</div>
        ) : activeKeys.length === 0 ? (
          <div className="border rounded-lg p-8 text-center text-muted-foreground">
            <Key className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No active API keys</p>
            <p className="text-sm mt-1">Create a key to enable programmatic access.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeKeys.map(key => (
              <div
                key={key.id}
                className="border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium truncate">{key.name}</span>
                    {key.scopes.split(",").map(s => (
                      <span
                        key={s}
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${SCOPE_COLORS[s] ?? ""}`}
                      >
                        {s}
                      </span>
                    ))}
                    {key.expiresAt && new Date(key.expiresAt) < new Date() && (
                      <Badge variant="destructive" className="text-xs">Expired</Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 space-x-3">
                    <span>Prefix: <code className="bg-muted px-1 rounded">{key.keyPrefix}…</code></span>
                    <span>Created: {new Date(key.createdAt).toLocaleDateString()}</span>
                    {key.lastUsedAt && (
                      <span>Last used: {new Date(key.lastUsedAt).toLocaleDateString()}</span>
                    )}
                    {key.expiresAt && (
                      <span>Expires: {new Date(key.expiresAt).toLocaleDateString()}</span>
                    )}
                    {user?.role === "admin" && (
                      <span>Owner: {key.createdBy}</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevokeTarget(key.id)}
                    className="text-amber-600 hover:text-amber-700"
                  >
                    <Ban className="h-4 w-4 mr-1" /> Revoke
                  </Button>
                  {user?.role === "admin" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(key.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Revoked Keys (collapsed) */}
        {revokedKeys.length > 0 && (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
              {revokedKeys.length} revoked key{revokedKeys.length > 1 ? "s" : ""}
            </summary>
            <div className="mt-3 space-y-2">
              {revokedKeys.map(key => (
                <div
                  key={key.id}
                  className="border rounded-lg p-3 opacity-50 flex flex-col sm:flex-row sm:items-center gap-2"
                >
                  <div className="flex-1 min-w-0">
                    <span className="font-medium line-through text-sm">{key.name}</span>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Revoked: {new Date(key.revokedAt!).toLocaleDateString()} ·{" "}
                      Prefix: <code className="bg-muted px-1 rounded">{key.keyPrefix}…</code>
                    </div>
                  </div>
                  {user?.role === "admin" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(key.id)}
                      className="text-red-600 hover:text-red-700 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}

        {/* REST API Reference */}
        <div className="mt-8 border rounded-lg p-4 bg-muted/30">
          <h2 className="font-semibold text-sm mb-3">REST API Reference</h2>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex gap-2">
              <span className="text-green-600 font-bold">GET</span>
              <span>/api/v1/health</span>
              <span className="text-muted-foreground ml-auto">— public health check</span>
            </div>
            <div className="flex gap-2">
              <span className="text-green-600 font-bold">GET</span>
              <span>/api/v1/me</span>
              <span className="text-muted-foreground ml-auto">— key info (read scope)</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            All authenticated endpoints require:{" "}
            <code className="bg-muted px-1 rounded">Authorization: Bearer tc_&lt;key&gt;</code>
          </p>
        </div>
      </div>

      {/* Create Key Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Key Name</Label>
              <Input
                placeholder="e.g. CI/CD Pipeline, Zapier Integration"
                value={newKeyName}
                onChange={e => setNewKeyName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Scopes</Label>
              <div className="flex gap-2">
                {["read", "write", ...(user?.role === "admin" ? ["admin"] : [])].map(scope => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => toggleScope(scope)}
                    className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${
                      newKeyScopes.includes(scope)
                        ? SCOPE_COLORS[scope] + " border-transparent"
                        : "border-border text-muted-foreground hover:border-foreground"
                    }`}
                  >
                    {scope}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Expires in (days) — optional</Label>
              <Input
                type="number"
                placeholder="e.g. 90 (leave blank for no expiry)"
                value={newKeyExpiry}
                onChange={e => setNewKeyExpiry(e.target.value)}
                min={1}
                max={3650}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button
              onClick={handleCreate}
              disabled={!newKeyName.trim() || newKeyScopes.length === 0 || createMutation.isPending}
            >
              {createMutation.isPending ? "Creating…" : "Create Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Show Created Key */}
      <Dialog open={!!createdKey} onOpenChange={() => setCreatedKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Save your API key now
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This key will <strong>not be shown again</strong>. Copy it and store it securely.
          </p>
          <div className="flex items-center gap-2 bg-muted rounded-lg p-3 mt-2">
            <code className="flex-1 text-xs break-all">{createdKey}</code>
            <Button variant="ghost" size="icon" onClick={copyKey} className="shrink-0" aria-label="Copy API key">
              {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setCreatedKey(null)}>I've saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirm */}
      <AlertDialog open={revokeTarget !== null} onOpenChange={() => setRevokeTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API Key?</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately invalidate the key. Any integrations using it will stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-amber-600 hover:bg-amber-700"
              onClick={async () => {
                if (revokeTarget !== null) {
                  await revokeMutation.mutateAsync({ id: revokeTarget });
                  setRevokeTarget(null);
                }
              }}
            >
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete API Key?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the key record. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={async () => {
                if (deleteTarget !== null) {
                  await deleteMutation.mutateAsync({ id: deleteTarget });
                  setDeleteTarget(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
