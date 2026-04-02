import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, RefreshCw, X, TrendingUp, Info } from "lucide-react";

interface RagRecommendationPanelProps {
  caseId: number;
  caseType?: string;
  title: string;
  description?: string;
  severity?: string;
  category?: string;
}

export function RagRecommendationPanel({
  caseId,
  caseType = "case",
  title,
  description,
  severity,
  category,
}: RagRecommendationPanelProps) {
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");

  const { data: recommendation, isLoading, refetch } = trpc.ragRecommender.getRecommendation.useQuery({
    caseId,
    caseType,
    title,
    description,
    severity,
    category,
    forceRefresh: false,
  });

  const overrideMutation = trpc.ragRecommender.overrideRecommendation.useMutation({
    onSuccess: () => {
      setShowOverrideForm(false);
      setOverrideReason("");
      refetch();
    },
  });

  const handleOverride = () => {
    if (!overrideReason.trim()) return;
    overrideMutation.mutate({ caseId, caseType, overrideReason });
  };

  if (isLoading) {
    return (
      <Card className="p-6 bg-card/50 border-border/50">
        <div className="flex items-center gap-3 mb-4">
          <TrendingUp className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">AI Escalation Recommender</h3>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Analysing historical cases...</span>
        </div>
      </Card>
    );
  }

  if (!recommendation) return null;

  if (recommendation.noData) {
    return (
      <Card className="p-6 bg-card/50 border-border/50">
        <div className="flex items-center gap-3 mb-4">
          <Info className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">AI Escalation Recommender</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          {recommendation.recommended_action}
        </p>
      </Card>
    );
  }

  const probabilityColor =
    recommendation.escalation_probability >= 70
      ? "text-red-500"
      : recommendation.escalation_probability >= 40
      ? "text-amber-500"
      : "text-green-500";

  const confidenceColor =
    recommendation.confidence_score >= 70
      ? "text-green-500"
      : recommendation.confidence_score >= 40
      ? "text-amber-500"
      : "text-muted-foreground";

  return (
    <Card className="p-6 bg-card/50 border-border/50">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <TrendingUp className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">AI Escalation Recommender</h3>
        </div>
        <div className="flex items-center gap-2">
          {recommendation.fromCache && (
            <Badge variant="outline" className="text-xs">
              Cached
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            className="h-7 px-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Escalation Probability */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Escalation Probability</span>
          <div className="flex items-center gap-2">
            <span className={`text-2xl font-bold ${probabilityColor}`}>
              {recommendation.escalation_probability}%
            </span>
            {recommendation.escalation_probability >= 70 ? (
              <AlertTriangle className="w-5 h-5 text-red-500" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-green-500" />
            )}
          </div>
        </div>

        {/* Confidence Score */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Confidence</span>
          <span className={`text-sm font-semibold ${confidenceColor}`}>
            {recommendation.confidence_score}%
          </span>
        </div>

        {/* Recommended Action */}
        <div className="pt-3 border-t border-border/50">
          <p className="text-sm font-medium text-foreground mb-2">Recommended Action</p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {recommendation.recommended_action}
          </p>
        </div>

        {/* Reasoning */}
        <div className="pt-3 border-t border-border/50">
          <p className="text-sm font-medium text-foreground mb-2">Reasoning</p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {recommendation.reasoning}
          </p>
        </div>

        {/* Similar Cases */}
        {recommendation.similarCaseIds && recommendation.similarCaseIds.length > 0 && (
          <div className="pt-3 border-t border-border/50">
            <p className="text-sm font-medium text-foreground mb-2">
              Based on {recommendation.similarCaseIds.length} similar case{recommendation.similarCaseIds.length > 1 ? "s" : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {recommendation.similarCaseIds.map((id: number) => (
                <Badge key={id} variant="secondary" className="text-xs">
                  Case #{id}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Override Form */}
        {showOverrideForm ? (
          <div className="pt-3 border-t border-border/50 space-y-3">
            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">
                Override Reason
              </label>
              <Textarea
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Explain why you're overriding this recommendation..."
                className="min-h-[80px]"
              />
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleOverride}
                disabled={!overrideReason.trim() || overrideMutation.isPending}
              >
                {overrideMutation.isPending ? "Saving..." : "Submit Override"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowOverrideForm(false);
                  setOverrideReason("");
                }}
              >
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowOverrideForm(true)}
            className="w-full mt-2"
          >
            Override Recommendation
          </Button>
        )}
      </div>
    </Card>
  );
}
