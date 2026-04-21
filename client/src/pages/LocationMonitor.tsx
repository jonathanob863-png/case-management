import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  MapPin, Users, Bell, AlertTriangle, Plus, Upload, Download,
  CheckCircle, Clock, Building2, Plane, Hotel, Server, Navigation,
  RefreshCw, Eye, Trash2, Shield
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Types ─────────────────────────────────────────────────────────────────────

const LOCATION_TYPES = [
  { value: "office", label: "Office", icon: Building2, color: "var(--primary)" },
  { value: "data_centre", label: "Data Centre", icon: Server, color: "#9c5fff" },
  { value: "event_venue", label: "Event Venue", icon: MapPin, color: "#ffa502" },
  { value: "hotel", label: "Hotel", icon: Hotel, color: "#2ed573" },
  { value: "airport", label: "Airport", icon: Plane, color: "#ff6b81" },
  { value: "custom", label: "Custom", icon: Navigation, color: "#a4b0be" },
];

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

// ── CSV Template ──────────────────────────────────────────────────────────────

const LOCATION_CSV_TEMPLATE = `name,type,address,city,country,lat,lng,alertRadiusKm,notes
London HQ,office,"1 Canada Square, Canary Wharf",London,UK,51.5055,-0.0235,25,Main UK office
Singapore Office,office,"1 Raffles Place",Singapore,Singapore,1.2840,103.8510,15,APAC hub
New York Office,office,"1 World Trade Center",New York,US,40.7127,-74.0134,20,Americas hub`;

function downloadTemplate() {
  const blob = new Blob([LOCATION_CSV_TEMPLATE], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "location_monitor_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ── Add Location Dialog ───────────────────────────────────────────────────────

function AddLocationDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", type: "office" as const, lat: "", lng: "", address: "", city: "", country: "",
    alertRadiusKm: "25", alertSeverityThreshold: "medium" as const,
    notificationEmails: "", dateFrom: "", dateTo: "", isOngoing: true, notes: "",
  });

  const addMutation = trpc.locationMonitor.addLocation.useMutation({
    onSuccess: () => {
      toast.success("Location added", { description: `${form.name} is now being monitored` });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error"),
  });

  const handleSubmit = () => {
    if (!form.name || !form.lat || !form.lng) {
      toast.error("Required fields missing", { description: "Name, latitude, and longitude are required" });
      return;
    }
    addMutation.mutate({
      name: form.name,
      type: form.type,
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      address: form.address || undefined,
      city: form.city || undefined,
      country: form.country || undefined,
      alertRadiusKm: parseInt(form.alertRadiusKm),
      alertSeverityThreshold: form.alertSeverityThreshold,
      notificationEmails: form.notificationEmails || undefined,
      dateFrom: form.dateFrom || undefined,
      dateTo: form.dateTo || undefined,
      isOngoing: form.isOngoing,
      notes: form.notes || undefined,
    });
  };


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus size={14} /> Add Location</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Monitored Location</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Location Name *</Label>
              <Input placeholder="e.g. London HQ" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LOCATION_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Country</Label>
              <Input placeholder="e.g. UK" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
            </div>
            <div>
              <Label>Latitude *</Label>
              <Input type="number" step="0.0001" placeholder="51.5074" value={form.lat} onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} />
            </div>
            <div>
              <Label>Longitude *</Label>
              <Input type="number" step="0.0001" placeholder="-0.1278" value={form.lng} onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <Label>Address</Label>
              <Input placeholder="Full street address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Alert Parameters</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Alert Radius (km)</Label>
                <Input type="number" min="1" max="500" value={form.alertRadiusKm} onChange={e => setForm(f => ({ ...f, alertRadiusKm: e.target.value }))} />
              </div>
              <div>
                <Label>Min Severity to Alert</Label>
                <Select value={form.alertSeverityThreshold} onValueChange={v => setForm(f => ({ ...f, alertSeverityThreshold: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low & above</SelectItem>
                    <SelectItem value="medium">Medium & above</SelectItem>
                    <SelectItem value="high">High & above</SelectItem>
                    <SelectItem value="critical">Critical only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label>Notification Emails (comma-separated)</Label>
                <Input placeholder="security@company.com, manager@company.com" value={form.notificationEmails} onChange={e => setForm(f => ({ ...f, notificationEmails: e.target.value }))} />
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Monitoring Period</h4>
            <div className="flex items-center gap-3 mb-3">
              <Switch checked={form.isOngoing} onCheckedChange={v => setForm(f => ({ ...f, isOngoing: v }))} />
              <Label>Ongoing (permanent location — no expiry)</Label>
            </div>
            {!form.isOngoing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Monitor From</Label>
                  <Input type="datetime-local" value={form.dateFrom} onChange={e => setForm(f => ({ ...f, dateFrom: e.target.value }))} />
                </div>
                <div>
                  <Label>Monitor Until</Label>
                  <Input type="datetime-local" value={form.dateTo} onChange={e => setForm(f => ({ ...f, dateTo: e.target.value }))} />
                </div>
              </div>
            )}
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea placeholder="Additional context..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={addMutation.isPending}>
              {addMutation.isPending ? "Adding..." : "Add Location"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Add Personnel Dialog ──────────────────────────────────────────────────────

function AddPersonnelDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", role: "", email: "",
    currentLocationName: "", currentLocationLat: "", currentLocationLng: "", currentLocationCountry: "",
    alertRadiusKm: "10", alertSeverityThreshold: "medium" as const,
    travelDateFrom: "", travelDateTo: "", isOngoing: false, notes: "",
    gdprAcknowledged: false,
  });

  const addMutation = trpc.locationMonitor.addPersonnel.useMutation({
    onSuccess: () => {
      toast.success("Personnel added", { description: `${form.name} is now being monitored` });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error"),
  });

  const handleSubmit = () => {
    if (!form.name) {
      toast.error("Name required");
      return;
    }
    if (!form.gdprAcknowledged) {
      toast.error("GDPR compliance required", { description: "You must confirm the lawful basis for monitoring this individual before proceeding." });
      return;
    }
    addMutation.mutate({
      name: form.name,
      role: form.role || undefined,
      email: form.email || undefined,
      currentLocationName: form.currentLocationName || undefined,
      currentLocationLat: form.currentLocationLat ? parseFloat(form.currentLocationLat) : undefined,
      currentLocationLng: form.currentLocationLng ? parseFloat(form.currentLocationLng) : undefined,
      currentLocationCountry: form.currentLocationCountry || undefined,
      alertRadiusKm: parseInt(form.alertRadiusKm),
      alertSeverityThreshold: form.alertSeverityThreshold,
      travelDateFrom: form.travelDateFrom || undefined,
      travelDateTo: form.travelDateTo || undefined,
      isOngoing: form.isOngoing,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2"><Plus size={14} /> Add Person</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Monitored Individual</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* GDPR Gate */}
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Shield size={18} className="text-amber-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-300 mb-1">GDPR / Privacy Compliance Required</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Adding an individual to the monitoring register constitutes processing of personal data. You must confirm a lawful basis exists before proceeding. Refer to your organisation's data protection policy and the regional framework applicable to this individual.
                </p>
                <div className="flex items-center gap-2">
                  <Switch checked={form.gdprAcknowledged} onCheckedChange={v => setForm(f => ({ ...f, gdprAcknowledged: v }))} />
                  <Label className="text-xs">I confirm a documented lawful basis exists for monitoring this individual and this has been recorded in the GDPR Compliance Register</Label>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Full Name *</Label>
              <Input placeholder="e.g. John Smith" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>Role / Title</Label>
              <Input placeholder="e.g. CEO" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" placeholder="john@company.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Current Location</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label>Location Name</Label>
                <Input placeholder="e.g. Singapore Office" value={form.currentLocationName} onChange={e => setForm(f => ({ ...f, currentLocationName: e.target.value }))} />
              </div>
              <div>
                <Label>Latitude</Label>
                <Input type="number" step="0.0001" placeholder="1.2840" value={form.currentLocationLat} onChange={e => setForm(f => ({ ...f, currentLocationLat: e.target.value }))} />
              </div>
              <div>
                <Label>Longitude</Label>
                <Input type="number" step="0.0001" placeholder="103.8510" value={form.currentLocationLng} onChange={e => setForm(f => ({ ...f, currentLocationLng: e.target.value }))} />
              </div>
              <div>
                <Label>Country</Label>
                <Input placeholder="Singapore" value={form.currentLocationCountry} onChange={e => setForm(f => ({ ...f, currentLocationCountry: e.target.value }))} />
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Alert Parameters</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Alert Radius (km)</Label>
                <Input type="number" min="1" max="200" value={form.alertRadiusKm} onChange={e => setForm(f => ({ ...f, alertRadiusKm: e.target.value }))} />
              </div>
              <div>
                <Label>Min Severity</Label>
                <Select value={form.alertSeverityThreshold} onValueChange={v => setForm(f => ({ ...f, alertSeverityThreshold: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low & above</SelectItem>
                    <SelectItem value="medium">Medium & above</SelectItem>
                    <SelectItem value="high">High & above</SelectItem>
                    <SelectItem value="critical">Critical only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Monitoring Period</h4>
            <div className="flex items-center gap-3 mb-3">
              <Switch checked={form.isOngoing} onCheckedChange={v => setForm(f => ({ ...f, isOngoing: v }))} />
              <Label>Ongoing monitoring</Label>
            </div>
            {!form.isOngoing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Travel From</Label>
                  <Input type="datetime-local" value={form.travelDateFrom} onChange={e => setForm(f => ({ ...f, travelDateFrom: e.target.value }))} />
                </div>
                <div>
                  <Label>Travel Until</Label>
                  <Input type="datetime-local" value={form.travelDateTo} onChange={e => setForm(f => ({ ...f, travelDateTo: e.target.value }))} />
                </div>
              </div>
            )}
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea placeholder="Travel purpose, additional context..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={addMutation.isPending || !form.gdprAcknowledged}>
              {addMutation.isPending ? "Adding..." : "Add Individual"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Bulk Upload Dialog ────────────────────────────────────────────────────────

function BulkUploadDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const bulkMutation = trpc.locationMonitor.bulkUploadLocations.useMutation({
    onSuccess: (data) => {
      toast.success("Bulk upload complete", { description: `${data.created} locations added, ${data.skipped} skipped (missing coordinates)` });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Upload failed"),
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const lines = text.split("\n").filter(l => l.trim());
      const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
      const locations = lines.slice(1).map(line => {
        const vals = line.split(",").map(v => v.trim().replace(/"/g, ""));
        const obj: any = {};
        headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
        return {
          name: obj.name,
          type: obj.type || "office",
          address: obj.address || undefined,
          city: obj.city || undefined,
          country: obj.country || undefined,
          lat: obj.lat ? parseFloat(obj.lat) : undefined,
          lng: obj.lng ? parseFloat(obj.lng) : undefined,
          alertRadiusKm: obj.alertRadiusKm ? parseInt(obj.alertRadiusKm) : 25,
          notes: obj.notes || undefined,
        };
      }).filter(l => l.name);
      bulkMutation.mutate({ locations });
    };
    reader.readAsText(file);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2"><Upload size={14} /> Bulk Upload</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Bulk Upload Locations</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <p className="text-sm text-muted-foreground">Upload a CSV file with your office locations. Download the template to see the required format.</p>
          <Button variant="outline" size="sm" className="gap-2 w-full" onClick={downloadTemplate}>
            <Download size={14} /> Download CSV Template
          </Button>
          <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
            <Upload size={24} className="mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-3">Select your CSV file</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
            <Button size="sm" onClick={() => fileRef.current?.click()} disabled={bulkMutation.isPending}>
              {bulkMutation.isPending ? "Uploading..." : "Choose File"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function LocationMonitor() {
  const utils = trpc.useUtils();

  const { data: stats , isLoading: _mainLoading, error: _mainError } = trpc.locationMonitor.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: locations, refetch: refetchLocations } = trpc.locationMonitor.getLocations.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: personnel, refetch: refetchPersonnel } = trpc.locationMonitor.getPersonnel.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: alerts, refetch: refetchAlerts } = trpc.locationMonitor.getAlerts.useQuery({ limit: 100 });

  const deleteLocationMutation = trpc.locationMonitor.deleteLocation.useMutation({
    onSuccess: () => { refetchLocations(); toast.success("Location removed"); },
  });

  const deletePersonnelMutation = trpc.locationMonitor.deletePersonnel.useMutation({
    onSuccess: () => { refetchPersonnel(); toast.success("Individual removed from monitoring"); },
  });

  const acknowledgeAlertMutation = trpc.locationMonitor.acknowledgeAlert.useMutation({
    onSuccess: () => { refetchAlerts(); toast.success("Alert acknowledged"); },
  });

  const runCheckMutation = trpc.locationMonitor.runProximityCheck.useMutation({
    onSuccess: (data) => {
      refetchAlerts();
      toast.success("Proximity check complete", { description: `Checked ${data.checked} monitors, ${data.alerts} new alerts triggered` });
    },
  });

  const refetchAll = () => { refetchLocations(); refetchPersonnel(); refetchAlerts(); };

  const unacknowledgedAlerts = alerts?.filter(a => !a.is_acknowledged) ?? [];

  if (_mainLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Location & Personnel Monitor</h1>
          <p className="text-muted-foreground text-sm mt-1">Monitor office locations and individuals — receive proximity alerts when RAZOR intelligence falls within configured radius</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2" onClick={() => runCheckMutation.mutate()} disabled={runCheckMutation.isPending}>
            <RefreshCw size={14} className={runCheckMutation.isPending ? "animate-spin" : ""} />
            Run Check Now
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Monitored Locations", value: stats?.totalLocations ?? 0, icon: MapPin, color: "text-primary" },
          { label: "Monitored Personnel", value: stats?.totalPersonnel ?? 0, icon: Users, color: "text-purple-400" },
          { label: "Active Alerts", value: stats?.activeAlerts ?? 0, icon: AlertTriangle, color: unacknowledgedAlerts.length > 0 ? "text-red-400" : "text-green-400" },
          { label: "Active Alerts", value: stats?.activeAlerts ?? 0, icon: CheckCircle, color: "text-green-400" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold">{s.value}</p>
                </div>
                <s.icon size={24} className={s.color} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Active Alerts Banner */}
      {unacknowledgedAlerts.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={18} className="text-red-400" />
            <span className="font-semibold text-red-300">{unacknowledgedAlerts.length} Active Proximity Alert{unacknowledgedAlerts.length > 1 ? "s" : ""}</span>
          </div>
          <div className="space-y-2">
            {unacknowledgedAlerts.slice(0, 5).map(alert => (
              <div key={alert.id} className="flex items-center justify-between bg-background/50 rounded p-3">
                <div>
                  <p className="text-sm font-medium">{alert.location_name ?? alert.personnel_name ?? "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">"{alert.razor_entry_title}" — {parseFloat(alert.distance_km).toFixed(1)}km away</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={SEVERITY_COLORS[alert.razor_entry_severity ?? "low"]}>{alert.razor_entry_severity?.toUpperCase()}</Badge>
                  <Button size="sm" variant="outline" onClick={() => acknowledgeAlertMutation.mutate({ id: alert.id })}>
                    Acknowledge
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="locations">
        <TabsList>
          <TabsTrigger value="locations" className="gap-2">
            <MapPin size={14} /> Locations ({locations?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="personnel" className="gap-2">
            <Users size={14} /> Personnel ({personnel?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="alerts" className="gap-2">
            <Bell size={14} /> Alert History ({alerts?.length ?? 0})
          </TabsTrigger>
        </TabsList>

        {/* Locations Tab */}
        <TabsContent value="locations" className="mt-4">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">Office locations, data centres, event venues, and other monitored sites</p>
            <div className="flex gap-2">
              <BulkUploadDialog onSuccess={refetchAll} />
              <AddLocationDialog onSuccess={refetchAll} />
            </div>
          </div>

          {!locations || locations.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <MapPin size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No locations monitored yet</p>
              <p className="text-sm mt-1">Add office locations or bulk upload from CSV</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {locations.map((loc: any) => {
                const typeInfo = LOCATION_TYPES.find(t => t.value === loc.type) ?? LOCATION_TYPES[0];
                const TypeIcon = typeInfo.icon;
                return (
                  <Card key={loc.id} className="hover:bg-accent/30 transition-colors">
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: typeInfo.color + "20" }}>
                            <TypeIcon size={18} style={{ color: typeInfo.color }} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold">{loc.name}</p>
                              {loc.active_alerts > 0 && (
                                <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">{loc.active_alerts} alert{loc.active_alerts > 1 ? "s" : ""}</Badge>
                              )}
                              <Badge variant="outline" className="text-xs">{typeInfo.label}</Badge>
                              {loc.is_ongoing ? (
                                <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">Ongoing</Badge>
                              ) : (
                                <Badge className="bg-blue-500/20 text-primary border-blue-500/30 text-xs">Temporary</Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground mt-0.5">
                              {[loc.address, loc.city, loc.country].filter(Boolean).join(", ") || `${parseFloat(loc.lat).toFixed(4)}, ${parseFloat(loc.lng).toFixed(4)}`}
                            </p>
                            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                              <span>Radius: {loc.alert_radius_km}km</span>
                              <span>Min severity: {loc.alert_severity_threshold}</span>
                              {!loc.is_ongoing && loc.date_from && <span>Until: {new Date(loc.date_to).toLocaleDateString()}</span>}
                            </div>
                          </div>
                        </div>
                        <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => deleteLocationMutation.mutate({ id: loc.id })}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Personnel Tab */}
        <TabsContent value="personnel" className="mt-4">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">Individuals being monitored — executives, travellers, field staff</p>
            <AddPersonnelDialog onSuccess={refetchAll} />
          </div>

          {!personnel || personnel.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Users size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No individuals monitored yet</p>
              <p className="text-sm mt-1">Add executives, travellers, or field staff to monitor their locations</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {personnel.map((person: any) => (
                <Card key={person.id} className="hover:bg-accent/30 transition-colors">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-purple-500/20 flex items-center justify-center">
                          <Users size={18} className="text-purple-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{person.name}</p>
                            {person.active_alerts > 0 && (
                              <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">{person.active_alerts} alert{person.active_alerts > 1 ? "s" : ""}</Badge>
                            )}
                            {person.role && <Badge variant="outline" className="text-xs">{person.role}</Badge>}
                            {person.is_ongoing ? (
                              <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">Ongoing</Badge>
                            ) : (
                              <Badge className="bg-blue-500/20 text-primary border-blue-500/30 text-xs">Travel</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {person.current_location_name ?? "Location not set"}{person.current_location_country ? `, ${person.current_location_country}` : ""}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            <span>Radius: {person.alert_radius_km}km</span>
                            <span>Min severity: {person.alert_severity_threshold}</span>
                            {!person.is_ongoing && person.travel_date_to && <span>Until: {new Date(person.travel_date_to).toLocaleDateString()}</span>}
                          </div>
                        </div>
                      </div>
                      <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => deletePersonnelMutation.mutate({ id: person.id })}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts" className="mt-4">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-muted-foreground">All proximity alerts triggered by RAZOR intelligence entries</p>
          </div>

          {!alerts || alerts.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Bell size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No alerts yet</p>
              <p className="text-sm mt-1">Alerts will appear here when RAZOR entries fall within a monitored location's radius</p>
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.map((alert: any) => (
                <div key={alert.id} className={`flex items-center justify-between p-4 rounded-lg border ${alert.is_acknowledged ? "bg-background/30 opacity-60" : "bg-red-500/5 border-red-500/20"}`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-2 ${alert.is_acknowledged ? "bg-green-400" : "bg-red-400"}`} />
                    <div>
                      <p className="font-medium text-sm">{alert.location_name ?? alert.personnel_name ?? "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">"{alert.razor_entry_title}" — {parseFloat(alert.distance_km).toFixed(1)}km away</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(alert.triggered_at).toLocaleString()}
                        {alert.is_acknowledged && alert.acknowledged_by && ` · Acknowledged by ${alert.acknowledged_by}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={SEVERITY_COLORS[alert.razor_entry_severity ?? "low"]}>{alert.razor_entry_severity?.toUpperCase()}</Badge>
                    {!alert.is_acknowledged && (
                      <Button size="sm" variant="outline" onClick={() => acknowledgeAlertMutation.mutate({ id: alert.id })}>
                        <CheckCircle size={14} className="mr-1" /> Acknowledge
                      </Button>
                    )}
                    {alert.is_acknowledged && <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Acknowledged</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
