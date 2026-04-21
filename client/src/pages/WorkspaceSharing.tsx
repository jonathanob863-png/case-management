import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Copy, Share2, Download, Clock, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { STALE_STABLE } from "../lib/queryConfig";

export default function WorkspaceSharing() {
  const [newTenantName, setNewTenantName] = useState("");
  const [selectedItems, setSelectedItems] = useState<string[]>(["sops", "config"]);
  const [expiresInDays, setExpiresInDays] = useState(7);

  const { data: workspaces } = trpc.workspaceSharing.listWorkspaces.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: snapshot } = trpc.workspaceSharing.getWorkspaceSnapshot.useQuery({});
  const { data: cloneHistory } = trpc.workspaceSharing.listCloneHistory.useQuery(undefined, { staleTime: STALE_STABLE });

  const cloneWorkspace = trpc.workspaceSharing.cloneWorkspace.useMutation({
    onSuccess: (data) => {
      toast.success(`Workspace Cloned — Clone ref: ${data.cloneRef} — ${data.totalCloned} items cloned`);
      setNewTenantName("");
    },
    onError: (err) => {
      toast.error(`Clone Failed: ${err.message}`);
    },
  });

  const generateShareLink = trpc.workspaceSharing.generateShareLink.useMutation({
    onSuccess: (data) => {
      const fullUrl = `${window.location.origin}${data.shareUrl}`;
      navigator.clipboard.writeText(fullUrl);
      toast.success(`Share link copied to clipboard — expires ${new Date(data.expiresAt).toLocaleDateString()}`);
    },
    onError: (err) => {
      toast.error(`Failed to generate link: ${err.message}`);
    },
  });

  const handleClone = () => {
    if (!newTenantName.trim()) {
      toast.error("Enter a name for the new workspace");
      return;
    }
    cloneWorkspace.mutate({
      newTenantName: newTenantName.trim(),
      items: selectedItems as ("sops" | "monitors" | "config" | "training")[],
    });
  };

  const handleGenerateShareLink = () => {
    if (selectedItems.length === 0) {
      toast.error("Choose at least one item to share");
      return;
    }
    generateShareLink.mutate({
      items: selectedItems as ("sops" | "monitors" | "config" | "training")[],
      expiresInDays,
    });
  };

  const toggleItem = (item: string) => {
    setSelectedItems(prev =>
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  return (
    <div className="container max-w-6xl py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Workspace Sharing & Duplication</h1>
        <p className="text-muted-foreground mt-2">
          Clone your workspace to onboard new clients or generate share links for selective resource sharing.
        </p>
      </div>

      {/* Workspace Snapshot */}
      <Card>
        <CardHeader>
          <CardTitle>Current Workspace Snapshot</CardTitle>
          <CardDescription>What can be cloned from this workspace</CardDescription>
        </CardHeader>
        <CardContent>
          {snapshot ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {snapshot.cloneableItems.map(item => (
                <div key={item.key} className="p-4 border rounded-lg">
                  <div className="text-2xl font-bold text-primary">{item.count}</div>
                  <div className="text-sm font-medium mt-1">{item.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">{item.description}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading snapshot...</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clone Workspace */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Copy className="h-5 w-5" />
            Clone Workspace to New Tenant
          </CardTitle>
          <CardDescription>
            Create a new tenant workspace with selected resources from the current workspace
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="tenantName">New Tenant Name</Label>
            <Input
              id="tenantName"
              placeholder="e.g., Acme Legal Services"
              value={newTenantName}
              onChange={(e) => setNewTenantName(e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <Label>Items to Clone</Label>
            {snapshot?.cloneableItems.map(item => (
              <div key={item.key} className="flex items-start gap-3">
                <Checkbox
                  id={item.key}
                  checked={selectedItems.includes(item.key)}
                  onCheckedChange={() => toggleItem(item.key)}
                />
                <div className="flex-1">
                  <label htmlFor={item.key} className="text-sm font-medium cursor-pointer">
                    {item.label} ({item.count})
                  </label>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </div>
            ))}
          </div>

          <Button
            onClick={handleClone}
            disabled={cloneWorkspace.isPending || !newTenantName.trim()}
            className="w-full"
          >
            {cloneWorkspace.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Cloning Workspace...
              </>
            ) : (
              <>
                <Copy className="mr-2 h-4 w-4" />
                Clone Workspace
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generate Share Link */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Generate Shareable Link
          </CardTitle>
          <CardDescription>
            Create a time-limited link to share specific resources with external teams
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label>Items to Share</Label>
            {snapshot?.cloneableItems.map(item => (
              <div key={item.key} className="flex items-start gap-3">
                <Checkbox
                  id={`share-${item.key}`}
                  checked={selectedItems.includes(item.key)}
                  onCheckedChange={() => toggleItem(item.key)}
                />
                <div className="flex-1">
                  <label htmlFor={`share-${item.key}`} className="text-sm font-medium cursor-pointer">
                    {item.label} ({item.count})
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="expiresIn">Link Expires In (days)</Label>
            <Input
              id="expiresIn"
              type="number"
              min={1}
              max={30}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(Number(e.target.value))}
            />
          </div>

          <Button
            onClick={handleGenerateShareLink}
            disabled={generateShareLink.isPending || selectedItems.length === 0}
            className="w-full"
            variant="outline"
          >
            {generateShareLink.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Link...
              </>
            ) : (
              <>
                <Share2 className="mr-2 h-4 w-4" />
                Generate & Copy Link
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Clone History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Recent Clone History
          </CardTitle>
          <CardDescription>Last 20 workspace clones</CardDescription>
        </CardHeader>
        <CardContent>
          {cloneHistory && cloneHistory.length > 0 ? (
            <div className="space-y-2">
              {cloneHistory.map((clone: any, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <div>
                      <div className="text-sm font-medium">Clone Ref: {clone.clone_ref}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(clone.cloned_at).toLocaleString()} — Tenant ID: {clone.target_tenant_id}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <AlertCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No clone history yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
