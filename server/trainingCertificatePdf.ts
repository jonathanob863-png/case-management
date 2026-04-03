/**
 * trainingCertificatePdf.ts
 * Generates a branded PDF certificate for training track completion.
 */
import PDFDocument from "pdfkit";

export interface CertificateData {
  certId: string;
  userName: string;
  trackTitle: string;
  trackId: string;
  completedAt: number;
  issuedAt: number;
}

export async function generateCertificatePdf(data: CertificateData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [842, 595], // A4 landscape
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const W = 842;
    const H = 595;

    // ── Background ────────────────────────────────────────────────────────────
    doc.rect(0, 0, W, H).fill("#060a12");

    // Decorative gradient band at top
    doc.rect(0, 0, W, 8).fill("#1e90ff");

    // Decorative gradient band at bottom
    doc.rect(0, H - 8, W, 8).fill("#1e90ff");

    // Side accent bars
    doc.rect(0, 8, 6, H - 16).fill("rgba(30,144,255,0.5)");
    doc.rect(W - 6, 8, 6, H - 16).fill("rgba(30,144,255,0.5)");

    // Subtle corner decorations
    const cornerSize = 60;
    doc.moveTo(30, 30).lineTo(30 + cornerSize, 30).stroke("#1e90ff");
    doc.moveTo(30, 30).lineTo(30, 30 + cornerSize).stroke("#1e90ff");
    doc.moveTo(W - 30, 30).lineTo(W - 30 - cornerSize, 30).stroke("#1e90ff");
    doc.moveTo(W - 30, 30).lineTo(W - 30, 30 + cornerSize).stroke("#1e90ff");
    doc.moveTo(30, H - 30).lineTo(30 + cornerSize, H - 30).stroke("#1e90ff");
    doc.moveTo(30, H - 30).lineTo(30, H - 30 - cornerSize).stroke("#1e90ff");
    doc.moveTo(W - 30, H - 30).lineTo(W - 30 - cornerSize, H - 30).stroke("#1e90ff");
    doc.moveTo(W - 30, H - 30).lineTo(W - 30, H - 30 - cornerSize).stroke("#1e90ff");

    // ── Header ────────────────────────────────────────────────────────────────
    doc.fontSize(11).fillColor("#60a5fa").font("Helvetica-Bold")
      .text("TRIVERACORE INTELLIGENCE OPERATIONS PLATFORM", 0, 55, { align: "center" });

    doc.fontSize(9).fillColor("#475569").font("Helvetica")
      .text("CERTIFICATE OF COMPLETION", 0, 72, { align: "center", characterSpacing: 4 });

    // Divider line
    doc.moveTo(W / 2 - 120, 92).lineTo(W / 2 + 120, 92)
      .lineWidth(1).strokeColor("#1e3a5f").stroke();

    // ── Main text ─────────────────────────────────────────────────────────────
    doc.fontSize(13).fillColor("#94a3b8").font("Helvetica")
      .text("This is to certify that", 0, 115, { align: "center" });

    doc.fontSize(32).fillColor("#e2e8f0").font("Helvetica-Bold")
      .text(data.userName, 0, 140, { align: "center" });

    // Name underline
    doc.fontSize(32);
    const nameWidth = Math.min(doc.widthOfString(data.userName) + 40, 400);
    doc.moveTo(W / 2 - nameWidth / 2, 182).lineTo(W / 2 + nameWidth / 2, 182)
      .lineWidth(1.5).strokeColor("#1e90ff").stroke();

    doc.fontSize(13).fillColor("#94a3b8").font("Helvetica")
      .text("has successfully completed the", 0, 196, { align: "center" });

    doc.fontSize(22).fillColor("#60a5fa").font("Helvetica-Bold")
      .text(data.trackTitle, 0, 220, { align: "center" });

    doc.fontSize(13).fillColor("#94a3b8").font("Helvetica")
      .text("demonstrating proficiency in intelligence analysis, report writing, and platform operations", 60, 255, { align: "center", width: W - 120 });

    // ── Footer ────────────────────────────────────────────────────────────────
    const completedDate = new Date(data.completedAt).toLocaleDateString("en-GB", {
      day: "numeric", month: "long", year: "numeric",
    });
    const issuedDate = new Date(data.issuedAt).toLocaleDateString("en-GB", {
      day: "numeric", month: "long", year: "numeric",
    });

    // Divider
    doc.moveTo(60, 320).lineTo(W - 60, 320).lineWidth(0.5).strokeColor("#1e3a5f").stroke();

    // Three columns: date, cert ID, issued
    const col1X = 100, col2X = W / 2 - 80, col3X = W - 200;
    const labelY = 340, valueY = 358;

    doc.fontSize(8).fillColor("#475569").font("Helvetica")
      .text("DATE OF COMPLETION", col1X, labelY, { width: 160, align: "center" });
    doc.fontSize(11).fillColor("#e2e8f0").font("Helvetica-Bold")
      .text(completedDate, col1X, valueY, { width: 160, align: "center" });

    doc.fontSize(8).fillColor("#475569").font("Helvetica")
      .text("CERTIFICATE ID", col2X, labelY, { width: 160, align: "center" });
    doc.fontSize(9).fillColor("#60a5fa").font("Helvetica-Bold")
      .text(data.certId, col2X, valueY, { width: 160, align: "center" });

    doc.fontSize(8).fillColor("#475569").font("Helvetica")
      .text("DATE ISSUED", col3X, labelY, { width: 160, align: "center" });
    doc.fontSize(11).fillColor("#e2e8f0").font("Helvetica-Bold")
      .text(issuedDate, col3X, valueY, { width: 160, align: "center" });

    // Vertical dividers between columns
    doc.moveTo(W / 2 - 10, 335).lineTo(W / 2 - 10, 380).lineWidth(0.5).strokeColor("#1e3a5f").stroke();
    doc.moveTo(W - 220, 335).lineTo(W - 220, 380).lineWidth(0.5).strokeColor("#1e3a5f").stroke();

    // Verification note
    doc.fontSize(8).fillColor("#334155").font("Helvetica")
      .text(`Verify at: triveracore.com/verify/${data.certId}`, 0, 400, { align: "center" });

    doc.end();
  });
}
