import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import { Badge } from "@/components/ui/badge";
import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Globe, Plane, User, AlertTriangle, Shield, RefreshCw,
  ChevronLeft, Clock, MapPin, CheckCircle2, AlertCircle, Info,
  Download, Zap
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const CATEGORIES = [
  { key:"idc", name:"IDC Threat & Anti-DC", emoji:"\uD83C\uDFE2", color:"#e91e63", desc:"Monitor threats and protests targeting data centers worldwide", regions:["NORAM","EMEA","APAC","LATAM"] },
  { key:"protest", name:"Protest Monitoring", emoji:"\u270A", color:"#f5576c", desc:"Track protests and demonstrations near office locations", regions:["NORAM","EMEA","APAC","LATAM"] },
  { key:"marketplace", name:"Marketplace & eBay", emoji:"\uD83D\uDED2", color:"#ff9800", desc:"Monitor Marketplace and eBay for fraud and counterfeit items", regions:["NORAM","EMEA","APAC"] },
  { key:"worldleaders", name:"World Leaders", emoji:"\uD83C\uDF0D", color:"#2196f3", desc:"Track public statements from world leaders about tech regulation", regions:["NORAM","EMEA","APAC","LATAM"] },
  { key:"elections", name:"EU Elections", emoji:"\uD83D\uDDF3\uFE0F", color:"#9c27b0", desc:"Monitor Eastern European elections for disinformation and interference", regions:["EMEA"] },
  { key:"schoolthreats", name:"Bay Area Schools", emoji:"\uD83C\uDFEB", color:"#f44336", desc:"Track school threats and incidents in the Bay Area near offices", regions:["NORAM"] },
  { key:"insider", name:"Insider Protection", emoji:"\uD83D\uDD10", color:"#607d8b", desc:"OSINT monitoring for insider threats and employee-related incidents", regions:["NORAM","EMEA","APAC"] },
  { key:"weather", name:"DC Weather", emoji:"\u26C8\uFE0F", color:"#00bcd4", desc:"Weather alerts and severe conditions affecting data centers", regions:["NORAM","EMEA","APAC"] },
  { key:"criticalevents", name:"VCC Critical Events", emoji:"\uD83D\uDEA8", color:"#ff5722", desc:"Critical security events and emergencies near assets", regions:["NORAM","EMEA","APAC","LATAM"] },
];

const OFFICES = [
  {n:"New York",lat:37.4848,lng:-122.1484},{n:"New York",lat:40.7506,lng:-74.0027},
  {n:"London",lat:51.5074,lng:-0.1278},{n:"Dublin",lat:53.3498,lng:-6.2603},
  {n:"Paris",lat:48.8566,lng:2.3522},{n:"Singapore",lat:1.3521,lng:103.8198},
  {n:"Tokyo",lat:35.6762,lng:139.6503},{n:"Sao Paulo",lat:-23.5505,lng:-46.6333},
];

const DATA_CENTERS = [
  {n:"Prineville",lat:44.3101,lng:-120.8340},{n:"Forest City",lat:35.3340,lng:-81.8651},
  {n:"Lulea",lat:65.5848,lng:22.1547},{n:"Clonee",lat:53.4197,lng:-6.4389},
  {n:"Fort Worth",lat:32.7555,lng:-97.3308},
];

const MOCK_NEWS = [
  {id:1,title:"Protesters gather outside tech campus in Dublin",source:"Reuters",time:"2h ago",region:"EMEA",severity:"medium",category:"protest"},
  {id:2,title:"Severe weather warning issued for Oregon data center corridor",source:"NWS",time:"4h ago",region:"NORAM",severity:"high",category:"weather"},
  {id:3,title:"EU Parliament debates new AI regulation framework",source:"Euronews",time:"6h ago",region:"EMEA",severity:"low",category:"elections"},
  {id:4,title:"School lockdown reported in Palo Alto — all clear issued",source:"SF Chronicle",time:"8h ago",region:"NORAM",severity:"medium",category:"schoolthreats"},
  {id:5,title:"Counterfeit electronics ring dismantled via Marketplace listings",source:"AP News",time:"10h ago",region:"NORAM",severity:"low",category:"marketplace"},
  {id:6,title:"Anti-hyperscaler coalition files injunction in Ireland",source:"Irish Times",time:"12h ago",region:"EMEA",severity:"high",category:"idc"},
  {id:7,title:"World leader calls for stricter tech regulation at G7",source:"BBC World",time:"14h ago",region:"EMEA",severity:"medium",category:"worldleaders"},
  {id:8,title:"Insider trading investigation linked to tech sector",source:"WSJ",time:"16h ago",region:"NORAM",severity:"high",category:"insider"},
];

function SeverityBadge({severity}:{severity:string}) {
  const m:Record<string,string> = {
    critical:"bg-red-500/20 text-red-400 border-red-500/30",
    high:"bg-orange-500/20 text-orange-400 border-orange-500/30",
    medium:"bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    low:"bg-blue-500/20 text-primary border-blue-500/30",
  };
  return <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${m[severity]??m.medium}`}>{severity.toUpperCase()}</span>;
}

function StatusBadge({status}:{status:string}) {
  const m:Record<string,string> = {
    pending:"bg-yellow-500/20 text-yellow-400",
    reviewed:"bg-blue-500/20 text-primary",
    escalated:"bg-red-500/20 text-red-400",
    closed:"bg-muted/20 text-muted-foreground",
  };
  return <span className={`px-2 py-0.5 rounded text-xs font-semibold ${m[status]??m.pending}`}>{status.charAt(0).toUpperCase()+status.slice(1)}</span>;
}

function CategoryDetail({category,onBack}:{category:typeof CATEGORIES[0];onBack:()=>void}) {
  const [activeTab, setActiveTab] = useState<"feed"|"alerts"|"escalate">("feed");
  const [form, setForm] = useState({title:"",summary:"",severity:"medium" as "low"|"medium"|"high"|"critical",sourceUrl:"",sourceLabel:"",region:"",assignedTo:"",escalationRef:""});

  const {data:alerts=[],refetch} = trpc.monitorEscalation.listAlerts.useQuery({categoryKey:category.key});

  const createAlert = trpc.monitorEscalation.createAlert.useMutation({
    onSuccess:()=>{
      toast.success("Alert created — logged successfully.");
      setForm({title:"",summary:"",severity:"medium",sourceUrl:"",sourceLabel:"",region:"",assignedTo:"",escalationRef:""});
      refetch(); setActiveTab("alerts");
    },
    onError:()=>toast.error("Failed to create alert."),
  });

  const updateStatus = trpc.monitorEscalation.updateStatus.useMutation({
    onSuccess:()=>{toast.success("Status updated");refetch();},
  });

  const catNews = MOCK_NEWS.filter(n=>n.category===category.key);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-white/10 bg-background">
        <button onClick={onBack} className="p-1.5 rounded hover:bg-white/10 transition-colors">
          <ChevronLeft size={18} className="text-muted-foreground"/>
        </button>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center text-lg" style={{background:`${category.color}20`,border:`1px solid ${category.color}40`}}>
          {category.emoji}
        </div>
        <div>
          <h2 className="text-foreground font-semibold text-base">{category.name}</h2>
          <p className="text-muted-foreground text-xs">{category.desc}</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Badge variant="outline" className="text-xs border-white/20 text-muted-foreground">{alerts.length} alerts</Badge>
          <Badge variant="outline" className="text-xs border-orange-500/30 text-orange-400">{alerts.filter(a=>a.status==="pending").length} pending</Badge>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[320px] flex-shrink-0 border-r border-white/10 flex flex-col">
          <div className="px-4 py-2 border-b border-white/10 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"/>
            <span className="text-xs font-semibold text-foreground uppercase tracking-wide">Live Map</span>
          </div>
          <div className="flex-1 relative min-h-[300px]">
            <MapView onMapReady={(map:google.maps.Map)=>{
              OFFICES.forEach(o=>{
                new google.maps.Marker({position:{lat:o.lat,lng:o.lng},map,title:o.n,icon:{path:google.maps.SymbolPath.CIRCLE,scale:7,fillColor:"#0668E1",fillOpacity:1,strokeColor:"#fff",strokeWeight:2}});
              });
              DATA_CENTERS.forEach(dc=>{
                new google.maps.Marker({position:{lat:dc.lat,lng:dc.lng},map,title:dc.n,icon:{path:google.maps.SymbolPath.CIRCLE,scale:5,fillColor:"#2ed573",fillOpacity:1,strokeColor:"#fff",strokeWeight:1.5}});
              });
            }}/>
          </div>
          <div className="px-4 py-2 border-t border-white/10 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0668E1] border border-white/50"/>Offices</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#2ed573] border border-white/50"/>Data Centers</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex border-b border-white/10">
            {(["feed","alerts","escalate"] as const).map(tab=>(
              <button key={tab} onClick={()=>setActiveTab(tab)}
                className={`px-5 py-3 text-sm font-medium transition-colors ${activeTab===tab?"text-foreground border-b-2 border-blue-500":"text-muted-foreground hover:text-foreground"}`}>
                {tab==="feed"?"Live Feed":tab==="alerts"?`Alerts (${alerts.length})`:"Escalate"}
              </button>
            ))}
          </div>

          {activeTab==="feed" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {catNews.length===0?(
                <div className="text-center py-12 text-muted-foreground">
                  <Info size={32} className="mx-auto mb-3 opacity-40"/>
                  <p className="text-sm">No recent items for this category</p>
                </div>
              ):catNews.map(item=>(
                <div key={item.id} className="bg-white/5 rounded-lg p-3 border border-white/10 hover:border-white/20 transition-colors">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm text-foreground leading-snug">{item.title}</p>
                    <SeverityBadge severity={item.severity}/>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock size={10}/>{item.time}</span>
                    <span className="flex items-center gap-1"><MapPin size={10}/>{item.region}</span>
                    <span>{item.source}</span>
                  </div>
                  <button onClick={()=>{setActiveTab("escalate");setForm(f=>({...f,title:item.title,sourceLabel:item.source,region:item.region}));}}
                    className="mt-2 text-xs text-primary hover:text-primary transition-colors">
                    + Log as alert
                  </button>
                </div>
              ))}
              {MOCK_NEWS.filter(n=>n.category!==category.key).slice(0,3).map(item=>(
                <div key={`other-${item.id}`} className="bg-white/5 rounded-lg p-3 border border-white/5 opacity-50">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-xs text-foreground leading-snug">{item.title}</p>
                    <SeverityBadge severity={item.severity}/>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock size={10}/>{item.time}</span>
                    <span>{item.source}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab==="alerts" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {alerts.length===0?(
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 size={32} className="mx-auto mb-3 opacity-40"/>
                  <p className="text-sm">No alerts logged yet</p>
                  <p className="text-xs mt-1">Use the Escalate tab to log new alerts</p>
                </div>
              ):alerts.map(alert=>(
                <div key={alert.id} className="bg-white/5 rounded-lg p-3 border border-white/10">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm text-foreground leading-snug">{alert.title}</p>
                    <SeverityBadge severity={alert.severity}/>
                  </div>
                  {alert.summary&&<p className="text-xs text-muted-foreground mb-2 leading-relaxed">{alert.summary}</p>}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                    {alert.region&&<span className="flex items-center gap-1"><MapPin size={10}/>{alert.region}</span>}
                    {alert.sourceLabel&&<span>{alert.sourceLabel}</span>}
                    <span>{new Date(alert.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={alert.status}/>
                    {alert.status==="pending"&&<>
                      <button onClick={()=>updateStatus.mutate({id:alert.id,status:"reviewed"})} className="text-xs text-primary hover:text-primary transition-colors">Mark Reviewed</button>
                      <button onClick={()=>updateStatus.mutate({id:alert.id,status:"escalated"})} className="text-xs text-red-400 hover:text-red-300 transition-colors">Escalate</button>
                    </>}
                    {alert.status==="reviewed"&&<button onClick={()=>updateStatus.mutate({id:alert.id,status:"closed"})} className="text-xs text-muted-foreground hover:text-foreground transition-colors">Close</button>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab==="escalate" && (
            <div className="flex-1 overflow-y-auto p-4">
              <div className="max-w-lg">
                <h3 className="text-sm font-semibold text-foreground mb-4">Log New Alert — {category.name}</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Title *</label>
                    <Input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Brief description of the incident" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Summary</label>
                    <Textarea value={form.summary} onChange={e=>setForm(f=>({...f,summary:e.target.value}))} placeholder="Detailed summary..." rows={3} className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm resize-none"/>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Severity</label>
                      <Select value={form.severity} onValueChange={v=>setForm(f=>({...f,severity:v as any}))}>
                        <SelectTrigger className="bg-white/5 border-white/20 text-foreground text-sm"><SelectValue/></SelectTrigger>
                        <SelectContent className="bg-card border-white/20">
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Region</label>
                      <Select value={form.region} onValueChange={v=>setForm(f=>({...f,region:v}))}>
                        <SelectTrigger className="bg-white/5 border-white/20 text-foreground text-sm"><SelectValue placeholder="Select region"/></SelectTrigger>
                        <SelectContent className="bg-card border-white/20">
                          {category.regions.map(r=><SelectItem key={r} value={r}>{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Source</label>
                      <Input value={form.sourceLabel} onChange={e=>setForm(f=>({...f,sourceLabel:e.target.value}))} placeholder="e.g. Reuters, BBC" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Assigned To</label>
                      <Input value={form.assignedTo} onChange={e=>setForm(f=>({...f,assignedTo:e.target.value}))} placeholder="Analyst name" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Source URL</label>
                    <Input value={form.sourceUrl} onChange={e=>setForm(f=>({...f,sourceUrl:e.target.value}))} placeholder="https://..." className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Escalation Reference</label>
                    <Input value={form.escalationRef} onChange={e=>setForm(f=>({...f,escalationRef:e.target.value}))} placeholder="Ticket ID, case number..." className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
                  </div>
                  <Button onClick={()=>createAlert.mutate({categoryKey:category.key,...form})} disabled={!form.title||createAlert.isPending} className="w-full" style={{background:category.color}}>
                    {createAlert.isPending?"Logging...":"Log Alert"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QuickEscalateModal({category,open,onClose}:{category:typeof CATEGORIES[0]|null;open:boolean;onClose:()=>void}) {
  const [form, setForm] = useState({title:"",summary:"",severity:"medium" as "low"|"medium"|"high"|"critical",sourceLabel:"",region:"",assignedTo:""});
  const utils = trpc.useUtils();
  const createAlert = trpc.monitorEscalation.createAlert.useMutation({
    onSuccess:()=>{
      toast.success("Alert logged via Quick Escalate");
      setForm({title:"",summary:"",severity:"medium",sourceLabel:"",region:"",assignedTo:""});
      utils.monitorEscalation.categoryStats.invalidate();
      onClose();
    },
    onError:()=>toast.error("Failed to log alert."),
  });
  if(!category) return null;
  return (
    <Dialog open={open} onOpenChange={v=>!v&&onClose()}>
      <DialogContent className="max-w-md bg-card border-white/20">
        <DialogHeader><DialogTitle className="text-foreground flex items-center gap-2"><Zap size={16} style={{color:category.color}}/> Quick Escalate — {category.name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Title *</label>
            <Input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Brief description" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground"/>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Summary</label>
            <Textarea value={form.summary} onChange={e=>setForm(f=>({...f,summary:e.target.value}))} placeholder="Details..." rows={2} className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground resize-none"/>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Severity</label>
              <Select value={form.severity} onValueChange={v=>setForm(f=>({...f,severity:v as any}))}>
                <SelectTrigger className="bg-white/5 border-white/20 text-foreground text-sm"><SelectValue/></SelectTrigger>
                <SelectContent className="bg-card border-white/20">
                  <SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem><SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Region</label>
              <Select value={form.region} onValueChange={v=>setForm(f=>({...f,region:v}))}>
                <SelectTrigger className="bg-white/5 border-white/20 text-foreground text-sm"><SelectValue placeholder="Region"/></SelectTrigger>
                <SelectContent className="bg-card border-white/20">
                  {(category.regions).map(r=><SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Source</label>
              <Input value={form.sourceLabel} onChange={e=>setForm(f=>({...f,sourceLabel:e.target.value}))} placeholder="e.g. Reuters" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Assigned To</label>
              <Input value={form.assignedTo} onChange={e=>setForm(f=>({...f,assignedTo:e.target.value}))} placeholder="Analyst" className="bg-white/5 border-white/20 text-foreground placeholder:text-muted-foreground text-sm"/>
            </div>
          </div>
          <Button onClick={()=>category&&createAlert.mutate({categoryKey:category.key,...form,sourceUrl:"",escalationRef:""})} disabled={!form.title||createAlert.isPending} className="w-full" style={{background:category.color}}>
            {createAlert.isPending?"Logging...":"Log Alert"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function MonitoringEscalation() {
  const [selectedCategory, setSelectedCategory] = useState<typeof CATEGORIES[0]|null>(null);
  const [view, setView] = useState<"dashboard"|"global"|"flights"|"actors">("dashboard");
  const [quickEscalateCategory, setQuickEscalateCategory] = useState<typeof CATEGORIES[0]|null>(null);
  const [quickEscalateOpen, setQuickEscalateOpen] = useState(false);
  const {data:stats=[],isLoading,refetch} = trpc.monitorEscalation.categoryStats.useQuery(undefined, { staleTime: STALE_STANDARD });

  const totalAlerts = stats.reduce((s,c)=>s+c.total,0);
  const totalPending = stats.reduce((s,c)=>s+c.pending,0);
  const totalEscalated = stats.reduce((s,c)=>s+c.escalated,0);

  if (selectedCategory) {
    return (
      <div className="h-full flex flex-col bg-background">
        <CategoryDetail category={selectedCategory} onBack={()=>setSelectedCategory(null)}/>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background overflow-y-auto">
      <div className="px-6 py-4 border-b border-white/10 bg-background sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Shield size={20} className="text-primary"/>
              Security Monitoring Dashboard
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">Select a monitoring category to view alerts and escalate incidents</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"/>
            <span className="text-xs text-muted-foreground">Live</span>
            <button onClick={()=>refetch()} className="p-1.5 rounded hover:bg-white/10 transition-colors ml-2">
              <RefreshCw size={14} className="text-muted-foreground"/>
            </button>
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={()=>setView("global")} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{background:"linear-gradient(135deg,#ff4757,#ff6b9d)",color:"#fff"}}>
            <Globe size={14}/> Global Monitor
          </button>
          <button onClick={()=>setView("flights")} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{background:"linear-gradient(135deg,#39c5cf,#1e88e5)",color:"#fff"}}>
            <Plane size={14}/> Flight Tracker
          </button>
          <button onClick={()=>setView("actors")} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{background:"linear-gradient(135deg,#f85149,#d29922)",color:"#fff"}}>
            <User size={14}/> Threat Actors
          </button>
        </div>
      </div>

      <div className="flex gap-6 px-6 py-3 border-b border-white/10 bg-background">
        <div className="flex items-center gap-2">
          <AlertCircle size={14} className="text-muted-foreground"/>
          <span className="text-xs text-muted-foreground">Total Alerts:</span>
          <span className="text-sm font-bold text-foreground">{totalAlerts}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-yellow-400"/>
          <span className="text-xs text-muted-foreground">Pending:</span>
          <span className="text-sm font-bold text-yellow-400">{totalPending}</span>
        </div>
        <div className="flex items-center gap-2">
          <AlertTriangle size={14} className="text-red-400"/>
          <span className="text-xs text-muted-foreground">Escalated:</span>
          <span className="text-sm font-bold text-red-400">{totalEscalated}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"/>
          <span className="text-xs text-muted-foreground">Auto-refresh every 5 min</span>
        </div>
      </div>

      {view!=="dashboard" && (
        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-3 px-6 py-4 border-b border-white/10">
            <button onClick={()=>setView("dashboard")} className="p-1.5 rounded hover:bg-white/10 transition-colors">
              <ChevronLeft size={18} className="text-muted-foreground"/>
            </button>
            <h2 className="text-foreground font-semibold">
              {view==="global"?"\uD83C\uDF0D Global Monitor":view==="flights"?"\u2708\uFE0F Flight Tracker":"\uD83D\uDC64 Threat Actors"}
            </h2>
          </div>
          <div className="flex-1 p-6">
            {view==="global" && (
              <div className="h-[500px] rounded-xl overflow-hidden border border-white/10">
                <MapView onMapReady={(map:google.maps.Map)=>{
                  map.setCenter({lat:20,lng:0}); map.setZoom(2);
                  OFFICES.forEach(o=>new google.maps.Marker({position:{lat:o.lat,lng:o.lng},map,title:o.n,icon:{path:google.maps.SymbolPath.CIRCLE,scale:8,fillColor:"#0668E1",fillOpacity:1,strokeColor:"#fff",strokeWeight:2}}));
                  DATA_CENTERS.forEach(dc=>new google.maps.Marker({position:{lat:dc.lat,lng:dc.lng},map,title:dc.n,icon:{path:google.maps.SymbolPath.CIRCLE,scale:6,fillColor:"#2ed573",fillOpacity:1,strokeColor:"#fff",strokeWeight:1.5}}));
                }}/>
              </div>
            )}
            {view==="flights" && (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <Plane size={48} className="mb-4 opacity-30"/>
                <p className="text-lg font-medium">Flight Tracker</p>
                <p className="text-sm mt-1">ADS-B aircraft monitoring near data centers</p>
                <p className="text-xs mt-3 text-muted-foreground">Integration with FlightAware / ADS-B Exchange</p>
              </div>
            )}
            {view==="actors" && (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <User size={48} className="mb-4 opacity-30"/>
                <p className="text-lg font-medium">Threat Actors Database</p>
                <p className="text-sm mt-1">Known threat actors, groups, and individuals</p>
                <p className="text-xs mt-3 text-muted-foreground">Linked to Case Management and Monitoring Searches</p>
              </div>
            )}
          </div>
        </div>
      )}

      {view==="dashboard" && (
        <div className="flex-1 p-6">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({length:9}).map((_,i)=><div key={i} className="h-40 rounded-xl bg-white/5 animate-pulse"/>)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CATEGORIES.map(cat=>{
                const stat = stats.find(s=>s.key===cat.key);
                const total=stat?.total??0, pending=stat?.pending??0, escalated=stat?.escalated??0;
                return (
                  <div key={cat.key}
                    className="text-left rounded-xl p-5 border-2 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg relative overflow-hidden"
                    style={{background:"rgba(42,42,74,0.4)",borderColor:`${cat.color}30`}}
                    onMouseEnter={e=>(e.currentTarget.style.borderColor=cat.color)}
                    onMouseLeave={e=>(e.currentTarget.style.borderColor=`${cat.color}30`)}>
                    <div className="absolute top-0 left-0 right-0 h-1" style={{background:cat.color}}/>
                    {escalated>0&&<div className="absolute top-3 right-3 px-2 py-0.5 rounded-full text-xs font-bold text-foreground" style={{background:cat.color}}>{escalated} ESC</div>}
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-3xl">{cat.emoji}</span>
                      <h3 className="text-foreground font-semibold text-sm leading-tight">{cat.name}</h3>
                    </div>
                    <p className="text-muted-foreground text-xs mb-3 leading-relaxed cursor-pointer" onClick={()=>setSelectedCategory(cat)}>{cat.desc}</p>
                    <div className="flex gap-2 mb-3">
                      <button onClick={()=>setSelectedCategory(cat)} className="flex-1 py-1.5 rounded text-xs font-medium text-foreground hover:text-foreground transition-colors" style={{background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)"}}>
                        View Alerts
                      </button>
                      <button onClick={e=>{e.stopPropagation();setQuickEscalateCategory(cat);setQuickEscalateOpen(true);}} className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold text-foreground transition-colors" style={{background:`${cat.color}33`,border:`1px solid ${cat.color}55`}}>
                        <Zap size={10}/> Quick Log
                      </button>
                    </div>
                    <div className="flex gap-3">
                      <div className="bg-black/20 rounded-lg px-3 py-2 flex-1">
                        <div className="text-lg font-bold" style={{color:cat.color}}>{total}</div>
                        <div className="text-xs text-muted-foreground">Total</div>
                      </div>
                      <div className="bg-black/20 rounded-lg px-3 py-2 flex-1">
                        <div className="text-lg font-bold text-yellow-400">{pending}</div>
                        <div className="text-xs text-muted-foreground">Pending</div>
                      </div>
                      <div className="bg-black/20 rounded-lg px-3 py-2 flex-1">
                        <div className="text-lg font-bold text-red-400">{escalated}</div>
                        <div className="text-xs text-muted-foreground">Escalated</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"/>
                Recent Activity Feed
              </h2>
              <button onClick={()=>{
                const rows = MOCK_NEWS.map(n=>`"${n.title}","${n.source}","${n.region}","${n.severity}","${n.time}"`);
                const csv = ["Title,Source,Region,Severity,Time",...rows].join("\n");
                const a=document.createElement("a");a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(csv);a.download="monitoring_feed.csv";a.click();
              }} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-foreground hover:text-foreground transition-colors" style={{background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)"}}>
                <Download size={12}/> Export CSV
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {MOCK_NEWS.map(item=>(
                <div key={item.id} className="bg-white/5 rounded-lg p-3 border border-white/10 hover:border-white/20 transition-colors cursor-pointer"
                  onClick={()=>{const cat=CATEGORIES.find(c=>c.key===item.category);if(cat)setSelectedCategory(cat);}}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm text-foreground leading-snug">{item.title}</p>
                    <SeverityBadge severity={item.severity}/>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock size={10}/>{item.time}</span>
                    <span className="flex items-center gap-1"><MapPin size={10}/>{item.region}</span>
                    <span>{item.source}</span>
                    <span className="ml-auto px-2 py-0.5 rounded text-xs" style={{background:`${CATEGORIES.find(c=>c.key===item.category)?.color??"#666"}20`,color:CATEGORIES.find(c=>c.key===item.category)?.color??"#666"}}>
                      {CATEGORIES.find(c=>c.key===item.category)?.name??item.category}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    <QuickEscalateModal category={quickEscalateCategory} open={quickEscalateOpen} onClose={()=>setQuickEscalateOpen(false)}/>
    </div>
  );
}
