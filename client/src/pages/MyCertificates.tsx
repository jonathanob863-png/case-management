/**
 * My Certificates — Dedicated page for trainees to view and download all earned certificates.
 * Shows quiz-level certificates and program completion certificate with download links.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Award,
  Download,
  Search,
  ExternalLink,
  Calendar,
  Trophy,
  FileText,
  Shield,
  Loader2,
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function MyCertificates() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");

  const { data: certificates, isLoading } = trpc.trainingQuiz.myCertificates.useQuery(undefined, { staleTime: STALE_STANDARD });

  const filtered = (certificates || []).filter((cert: any) =>
    !search ||
    (cert.quizTitle || "").toLowerCase().includes(search.toLowerCase()) ||
    (cert.certificateType || "").toLowerCase().includes(search.toLowerCase())
  );

  const programCerts = filtered.filter((c: any) => c.certificateType === "program");
  const quizCerts = filtered.filter((c: any) => c.certificateType !== "program");

  const totalCerts = (certificates || []).length;
  const programComplete = programCerts.length > 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="h-6 w-6 text-amber-500" />
            My Certificates
          </h1>
          <p className="text-muted-foreground mt-1">
            View and download your earned training certificates
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-sm px-3 py-1">
            <Trophy className="h-3.5 w-3.5 mr-1" />
            {totalCerts} Certificate{totalCerts !== 1 ? "s" : ""} Earned
          </Badge>
          {programComplete && (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 px-3 py-1">
              <Shield className="h-3.5 w-3.5 mr-1" />
              Program Complete
            </Badge>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search certificates..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Program Certificate (if earned) */}
      {programCerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-500" />
            Program Completion
          </h2>
          {programCerts.map((cert: any) => (
            <Card key={cert.id || cert.certificateId} className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="h-14 w-14 rounded-xl bg-amber-500/10 flex items-center justify-center">
                      <Trophy className="h-7 w-7 text-amber-500" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">
                        {cert.quizTitle || "Onboarding Training Program"}
                      </h3>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {cert.createdAt
                            ? new Date(cert.createdAt).toLocaleDateString()
                            : "—"}
                        </span>
                        <span>Awarded to {cert.userName || user?.name || "—"}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {cert.url && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(cert.url, "_blank")}
                        >
                          <ExternalLink className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            const a = document.createElement("a");
                            a.href = cert.url;
                            a.download = `program-certificate-${cert.certificateId || "cert"}.pdf`;
                            a.click();
                          }}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Quiz Certificates */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Quiz Certificates
          <Badge variant="secondary" className="ml-1">{quizCerts.length}</Badge>
        </h2>

        {quizCerts.length === 0 && !isLoading && (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              <Award className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="text-lg font-medium">No quiz certificates yet</p>
              <p className="text-sm mt-1">
                Pass training quizzes to earn certificates. Visit the{" "}
                <a href="/training/quizzes" className="text-primary underline">
                  Training Quizzes
                </a>{" "}
                page to get started.
              </p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quizCerts.map((cert: any) => (
            <Card key={cert.id || cert.certificateId} className="group hover:border-primary/30 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Award className="h-4 w-4 text-green-500 shrink-0" />
                  <span className="truncate">{cert.quizTitle || `Quiz #${cert.quizId}`}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {cert.createdAt
                      ? new Date(cert.createdAt).toLocaleDateString()
                      : "—"}
                  </span>
                  {cert.score != null && (
                    <Badge
                      variant="secondary"
                      className="text-xs"
                    >
                      Score: {cert.score}%
                    </Badge>
                  )}
                </div>
                {cert.url && (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => window.open(cert.url, "_blank")}
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-1" />
                      View
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        const a = document.createElement("a");
                        a.href = cert.url;
                        a.download = `certificate-${cert.certificateId || cert.quizId || "cert"}.pdf`;
                        a.click();
                      }}
                    >
                      <Download className="h-3.5 w-3.5 mr-1" />
                      Download
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
