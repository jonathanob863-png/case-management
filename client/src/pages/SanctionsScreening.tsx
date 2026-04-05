import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Shield,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  Loader2,
  FileText,
  Clock,
  User,
  Building2,
  Ship,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";

const RESULT_CONFIG = {
  clear: { label: "Clear", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", icon: CheckCircle2 },
  potential_match: { label: "Potential Match", color: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: AlertTriangle },
  confirmed_match: { label: "Confirmed Match", color: "bg-red-500/10 text-red-400 border-red-500/20", icon: XCircle },
  review_required: { label: "Review Required", color: "bg-blue-500/10 text-blue-400 border-blue-500/20", icon: Eye },
};

const TYPE_ICONS = {
  person: User,
  company: Building2,
  vessel: Ship,
  other: HelpCircle,
};

export default function SanctionsScreening() {
  const [subjectName, setSubjectName] = useState("");
  const [subjectType, setSubjectType] = useState<"person" | "company" | "vessel" | "other">("person");
  const [gdprConsent, setGdprConsent] = useState(false);
  const [filterResult, setFilterResult] = useState("all");
  const [selectedScreening, setSelectedScreening] = useState<any>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewResult, setReviewResult] = useState("");

  const statsQuery = trpc.sanctionsScreening.stats.useQuery();
  const listQuery = trpc.sanctionsScreening.list.useQuery({
    result: filterResult === "all" ? undefined : filterResult,
    limit: 50,
  });

  const screenMutation = trpc.sanctionsScreening.screen.useMutation({
    onSuccess: (data) => {
      toast.success(`Screening Complete: ${data.result.replace("_", " ").toUpperCase()}`, {
        description: `${data.matchCount} match(es) found for "${data.subjectName}"`,
      });
      listQuery.refetch();
      statsQuery.refetch();
      setSubjectName("");
    },
    onError: (err) => {
      toast.error("Screening Failed", { description: err.message });
    },
  });

  const reviewMutation = trpc.sanctionsScreening.review.useMutation({
    onSuccess: () => {
      toast.success("Review Saved");
      listQuery.refetch();
      setSelectedScreening(null);
      setReviewNotes("");
      setReviewResult("");
    },
  });

  const detailQuery = trpc.sanctionsScreening.getById.useQuery(
    { id: selectedScreening?.id },
    { enabled: !!selectedScreening }
  );

  const handleScreen = () => {
    if (!subjectName.trim()) return;
    screenMutation.mutate({ subjectName: subjectName.trim(), subjectType, gdprConsent });
  };

  const stats = statsQuery.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-7 w-7 text-blue-400" />
            Sanctions & PEP Screening
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Screen entities against international sanctions lists, PEP databases, and watchlists
          </p>
        </div>
      </div>

      {/* Stats Row */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Card className="bg-card/50 border-border/50">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-muted-foreground">Total Screenings</div>
            </CardContent>
          </Card>
          <Card className="bg-emerald-500/5 border-emerald-500/20">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-emerald-400">{stats.clear}</div>
              <div className="text-xs text-emerald-400/70">Clear</div>
            </CardContent>
          </Card>
          <Card className="bg-amber-500/5 border-amber-500/20">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-amber-400">{stats.potential_match}</div>
              <div className="text-xs text-amber-400/70">Potential Matches</div>
            </CardContent>
          </Card>
          <Card className="bg-red-500/5 border-red-500/20">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-red-400">{stats.confirmed_match}</div>
              <div className="text-xs text-red-400/70">Confirmed Matches</div>
            </CardContent>
          </Card>
          <Card className="bg-blue-500/5 border-blue-500/20">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-400">{stats.review_required}</div>
              <div className="text-xs text-blue-400/70">Review Required</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Screening Form */}
      <Card className="border-blue-500/20 bg-blue-500/5">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5" />
            New Screening
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Enter entity name to screen..."
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleScreen()}
                className="bg-background"
              />
            </div>
            <Select value={subjectType} onValueChange={(v: any) => setSubjectType(v)}>
              <SelectTrigger className="w-[160px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="person">Person</SelectItem>
                <SelectItem value="company">Company</SelectItem>
                <SelectItem value="vessel">Vessel</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm text-muted-foreground whitespace-nowrap">
              <input
                type="checkbox"
                checked={gdprConsent}
                onChange={(e) => setGdprConsent(e.target.checked)}
                className="rounded"
              />
              GDPR Consent
            </label>
            <Button
              onClick={handleScreen}
              disabled={!subjectName.trim() || screenMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {screenMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Screening...
                </>
              ) : (
                <>
                  <Shield className="h-4 w-4 mr-2" />
                  Screen Entity
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Checks against: UN, EU, OFAC, UK HMT, Interpol, World Bank, PEP databases, OpenSanctions
          </p>
        </CardContent>
      </Card>

      {/* Results List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Screening History</h2>
          <Select value={filterResult} onValueChange={setFilterResult}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by result" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Results</SelectItem>
              <SelectItem value="clear">Clear</SelectItem>
              <SelectItem value="potential_match">Potential Match</SelectItem>
              <SelectItem value="confirmed_match">Confirmed Match</SelectItem>
              <SelectItem value="review_required">Review Required</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {listQuery.isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : listQuery.data?.screenings.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-muted-foreground">
              <Shield className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No screenings yet. Enter an entity name above to begin.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {listQuery.data?.screenings.map((s: any) => {
              const config = RESULT_CONFIG[s.result as keyof typeof RESULT_CONFIG] || RESULT_CONFIG.clear;
              const TypeIcon = TYPE_ICONS[s.subjectType as keyof typeof TYPE_ICONS] || HelpCircle;
              const ResultIcon = config.icon;

              return (
                <Card
                  key={s.id}
                  className="hover:border-border/80 transition-colors cursor-pointer"
                  onClick={() => setSelectedScreening(s)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-muted/50">
                          <TypeIcon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <div className="font-medium">{s.subjectName}</div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <Clock className="h-3 w-3" />
                            {new Date(s.createdAt).toLocaleString()}
                            <span className="mx-1">·</span>
                            <span>by {s.screenedBy}</span>
                            {s.matchCount > 0 && (
                              <>
                                <span className="mx-1">·</span>
                                <span>{s.matchCount} match(es), score: {s.highestScore}%</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.reviewNotes && (
                          <Badge variant="outline" className="text-xs">
                            <FileText className="h-3 w-3 mr-1" />
                            Reviewed
                          </Badge>
                        )}
                        <Badge className={`${config.color} border`}>
                          <ResultIcon className="h-3 w-3 mr-1" />
                          {config.label}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selectedScreening} onOpenChange={() => setSelectedScreening(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-400" />
              Screening Details
            </DialogTitle>
          </DialogHeader>

          {detailQuery.data && (
            <div className="space-y-4">
              {/* Subject Info */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs text-muted-foreground">Subject</div>
                  <div className="font-medium">{detailQuery.data.subjectName}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Type</div>
                  <div className="capitalize">{detailQuery.data.subjectType}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Result</div>
                  {(() => {
                    const config = RESULT_CONFIG[detailQuery.data.result as keyof typeof RESULT_CONFIG] || RESULT_CONFIG.clear;
                    const ResultIcon = config.icon;
                    return (
                      <Badge className={`${config.color} border`}>
                        <ResultIcon className="h-3 w-3 mr-1" />
                        {config.label}
                      </Badge>
                    );
                  })()}
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Screened By</div>
                  <div>{detailQuery.data.screenedBy}</div>
                </div>
              </div>

              {/* Matches */}
              {detailQuery.data.matchDetails && (
                <div>
                  <h3 className="text-sm font-semibold mb-2">
                    Matches ({(detailQuery.data.matchDetails as any[]).length})
                  </h3>
                  <div className="space-y-2">
                    {(detailQuery.data.matchDetails as any[]).map((match: any, i: number) => (
                      <Card key={i} className="bg-muted/30">
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium">{match.name}</span>
                            <Badge
                              variant="outline"
                              className={
                                match.score >= 90
                                  ? "text-red-400 border-red-500/30"
                                  : match.score >= 70
                                  ? "text-amber-400 border-amber-500/30"
                                  : "text-blue-400 border-blue-500/30"
                              }
                            >
                              {match.score}% match
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                            {match.countries?.length > 0 && (
                              <div>Countries: {match.countries.join(", ")}</div>
                            )}
                            {match.sanctionsRegimes?.length > 0 && (
                              <div>Regimes: {match.sanctionsRegimes.join(", ")}</div>
                            )}
                            {match.listingDate && <div>Listed: {match.listingDate}</div>}
                            {match.birthDate && <div>DOB: {match.birthDate}</div>}
                            {match.aliases?.length > 0 && (
                              <div className="col-span-2">Aliases: {match.aliases.join(", ")}</div>
                            )}
                          </div>
                          {match.description && (
                            <p className="text-xs mt-2 text-muted-foreground">{match.description}</p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Data Sources */}
              {detailQuery.data.dataSources && (
                <div>
                  <h3 className="text-sm font-semibold mb-1">Data Sources Checked</h3>
                  <p className="text-xs text-muted-foreground">{detailQuery.data.dataSources}</p>
                </div>
              )}

              {/* Review Section */}
              <div className="border-t pt-4">
                <h3 className="text-sm font-semibold mb-2">Analyst Review</h3>
                {detailQuery.data.reviewNotes ? (
                  <div className="bg-muted/30 rounded-lg p-3">
                    <p className="text-sm">{detailQuery.data.reviewNotes}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Reviewed by {detailQuery.data.reviewedBy} on{" "}
                      {detailQuery.data.reviewedAt
                        ? new Date(detailQuery.data.reviewedAt).toLocaleString()
                        : "N/A"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Textarea
                      placeholder="Add review notes..."
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      rows={3}
                    />
                    <div className="flex items-center gap-3">
                      <Select value={reviewResult} onValueChange={setReviewResult}>
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="Override result..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="clear">Clear</SelectItem>
                          <SelectItem value="potential_match">Potential Match</SelectItem>
                          <SelectItem value="confirmed_match">Confirmed Match</SelectItem>
                          <SelectItem value="review_required">Review Required</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        onClick={() =>
                          reviewMutation.mutate({
                            id: selectedScreening.id,
                            reviewNotes,
                            result: reviewResult as any || undefined,
                          })
                        }
                        disabled={!reviewNotes.trim() || reviewMutation.isPending}
                        size="sm"
                      >
                        {reviewMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Save Review"
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
