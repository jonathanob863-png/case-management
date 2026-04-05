/**
 * VerifyCertificate — Public certificate verification page
 * Accessible at /verify-certificate/:certId without login
 */
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useMemo } from "react";
import { CheckCircle, XCircle, Shield, Award, Calendar, User, BookOpen, Loader2 } from "lucide-react";

function formatDate(ts: number | string | null | undefined): string {
  if (!ts) return "—";
  const d = new Date(typeof ts === "string" ? ts : ts);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function VerifyCertificate() {
  const params = useParams<{ certId: string }>();
  const certId = params.certId ?? "";

  const { data, isLoading, isError } = trpc.certificates.verify.useQuery(
    { certId },
    { enabled: !!certId, staleTime: 60_000 }
  );

  const statusColor = useMemo(() => {
    if (!data) return "#64748b";
    return data.valid ? "#22c55e" : "#ef4444";
  }, [data]);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{ background: "linear-gradient(160deg, #060a12 0%, #0d1929 60%, #060a12 100%)" }}
    >
      {/* Header branding */}
      <div className="mb-8 flex flex-col items-center gap-2">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-1"
          style={{ background: "linear-gradient(135deg,#1e90ff,#0050cc)" }}
        >
          <Shield className="w-6 h-6 text-foreground" />
        </div>
        <h1 className="text-lg font-bold text-foreground tracking-wide">Team Operations Portal</h1>
        <p className="text-xs text-muted-foreground font-mono">Certificate Verification Portal</p>
      </div>

      {/* Card */}
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
      >
        {/* Top accent bar */}
        <div
          className="h-1 w-full"
          style={{ background: `linear-gradient(90deg, ${statusColor}, ${statusColor}88)` }}
        />

        <div className="p-8">
          {/* Loading state */}
          {isLoading && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Verifying certificate…</p>
            </div>
          )}

          {/* Error state */}
          {isError && (
            <div className="flex flex-col items-center gap-4 py-8">
              <XCircle className="w-12 h-12 text-red-400" />
              <p className="text-sm text-red-400 font-semibold">Verification failed</p>
              <p className="text-xs text-muted-foreground text-center">Unable to reach the verification service. Please try again later.</p>
            </div>
          )}

          {/* Not found */}
          {!isLoading && !isError && data && !data.valid && !data.cert && (
            <div className="flex flex-col items-center gap-4 py-8">
              <XCircle className="w-14 h-14 text-red-400" />
              <div className="text-center">
                <p className="text-lg font-bold text-red-400 mb-1">Certificate Not Found</p>
                <p className="text-sm text-muted-foreground">No certificate matching this ID exists in our records.</p>
              </div>
              <div
                className="mt-4 rounded-lg px-5 py-3 text-center"
                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}
              >
                <p className="text-xs text-muted-foreground mb-1 font-mono uppercase tracking-wider">Certificate ID</p>
                <p className="text-sm font-mono text-red-400 font-bold break-all">{certId}</p>
              </div>
            </div>
          )}

          {/* Revoked */}
          {!isLoading && !isError && data && !data.valid && data.cert === null && data.valid === false && (
            <div className="flex flex-col items-center gap-4 py-8">
              <XCircle className="w-14 h-14 text-orange-400" />
              <div className="text-center">
                <p className="text-lg font-bold text-orange-400 mb-1">Certificate Revoked</p>
                <p className="text-sm text-muted-foreground">This certificate has been revoked and is no longer valid.</p>
              </div>
            </div>
          )}

          {/* Valid certificate */}
          {!isLoading && !isError && data?.valid && data.cert && (
            <div className="space-y-6">
              {/* Status badge */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(34,197,94,0.12)", border: "2px solid rgba(34,197,94,0.4)" }}
                >
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-emerald-400">Certificate Verified</p>
                  <p className="text-sm text-muted-foreground mt-1">This is an authentic Team Operations Portal training certificate</p>
                </div>
              </div>

              {/* Certificate details */}
              <div
                className="rounded-xl p-5 space-y-4"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Award className="w-4 h-4 text-primary" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Certificate Details</span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <DetailRow
                    icon={<User className="w-3.5 h-3.5" />}
                    label="Issued To"
                    value={data.cert.user_name ?? data.cert.email ?? "—"}
                  />
                  <DetailRow
                    icon={<BookOpen className="w-3.5 h-3.5" />}
                    label="Training Track / Module"
                    value={data.cert.module_title ?? data.cert.track_id ?? "—"}
                  />
                  <DetailRow
                    icon={<Calendar className="w-3.5 h-3.5" />}
                    label="Completed"
                    value={formatDate(data.cert.completed_at)}
                  />
                  <DetailRow
                    icon={<Calendar className="w-3.5 h-3.5" />}
                    label="Certificate Issued"
                    value={formatDate(data.cert.issued_at)}
                  />
                </div>
              </div>

              {/* Certificate ID */}
              <div
                className="rounded-lg px-5 py-3 text-center"
                style={{ background: "rgba(30,144,255,0.08)", border: "1px solid rgba(30,144,255,0.2)" }}
              >
                <p className="text-xs text-muted-foreground mb-1 font-mono uppercase tracking-wider">Certificate ID</p>
                <p className="text-sm font-mono text-primary font-bold break-all">{certId}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <p className="mt-6 text-xs text-foreground text-center">
        Certificates are issued by Team Operations Portal and verified against our secure registry.
        <br />
        For queries, contact your Team Operations Portal administrator.
      </p>
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider mb-0.5">{label}</p>
        <p className="text-sm text-foreground font-medium">{value}</p>
      </div>
    </div>
  );
}
