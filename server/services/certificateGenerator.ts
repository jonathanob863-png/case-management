/**
 * Certificate Generator Service
 *
 * Generates a professional PDF completion certificate for trainees
 * who pass all required onboarding quizzes.
 */
import PDFDocument from "pdfkit";
import { storagePut } from "../storage";
import { rawQuery } from "../rawDb";

interface CertificateData {
  userName: string;
  userId: number;
  quizTitle?: string;       // Single quiz certificate
  programTitle?: string;    // Full program certificate
  score: number;
  passingScore: number;
  completedAt: Date;
  certificateId: string;
}

/** Generate a unique certificate ID */
function generateCertId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "CERT-";
  for (let i = 0; i < 8; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

/** Format date for certificate display */
function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Generate a PDF certificate and upload to S3.
 * Returns the public URL of the certificate.
 */
export async function generateCertificate(data: CertificateData): Promise<{ url: string; certId: string }> {
  const certId = data.certificateId || generateCertId();

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margins: { top: 40, bottom: 40, left: 60, right: 60 },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", async () => {
      try {
        const pdfBuffer = Buffer.concat(chunks);
        const fileKey = `certificates/${data.userId}/${certId}.pdf`;
        const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");
        resolve({ url, certId });
      } catch (err) {
        reject(err);
      }
    });
    doc.on("error", reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const centerX = pageW / 2;

    // ─── Background ──────────────────────────────────────────────────────
    doc.rect(0, 0, pageW, pageH).fill("#FAFBFC");

    // ─── Outer border ────────────────────────────────────────────────────
    doc.lineWidth(3).strokeColor("#1a7a5c").rect(25, 25, pageW - 50, pageH - 50).stroke();
    doc.lineWidth(1).strokeColor("#2ed573").rect(30, 30, pageW - 60, pageH - 60).stroke();

    // ─── Decorative corner accents ───────────────────────────────────────
    const cornerSize = 30;
    const corners = [
      [35, 35], [pageW - 35 - cornerSize, 35],
      [35, pageH - 35 - cornerSize], [pageW - 35 - cornerSize, pageH - 35 - cornerSize],
    ];
    for (const [cx, cy] of corners) {
      doc.lineWidth(2).strokeColor("#1a7a5c")
        .moveTo(cx, cy + cornerSize).lineTo(cx, cy).lineTo(cx + cornerSize, cy).stroke();
    }

    // ─── Header ──────────────────────────────────────────────────────────
    let y = 65;
    doc.fontSize(14).fillColor("#1a7a5c").font("Helvetica-Bold")
      .text("TRIVERACORE", 0, y, { align: "center", width: pageW });

    y += 30;
    doc.fontSize(32).fillColor("#1a1a2e").font("Helvetica-Bold")
      .text("Certificate of Completion", 0, y, { align: "center", width: pageW });

    // ─── Decorative line ─────────────────────────────────────────────────
    y += 50;
    doc.lineWidth(2).strokeColor("#1a7a5c")
      .moveTo(centerX - 120, y).lineTo(centerX + 120, y).stroke();

    // ─── Body ────────────────────────────────────────────────────────────
    y += 25;
    doc.fontSize(13).fillColor("#555").font("Helvetica")
      .text("This is to certify that", 0, y, { align: "center", width: pageW });

    y += 30;
    doc.fontSize(26).fillColor("#1a1a2e").font("Helvetica-Bold")
      .text(data.userName, 0, y, { align: "center", width: pageW });

    y += 40;
    doc.fontSize(13).fillColor("#555").font("Helvetica")
      .text("has successfully completed", 0, y, { align: "center", width: pageW });

    y += 30;
    const title = data.programTitle || data.quizTitle || "Training Program";
    doc.fontSize(20).fillColor("#1a7a5c").font("Helvetica-Bold")
      .text(title, 0, y, { align: "center", width: pageW });

    y += 35;
    doc.fontSize(12).fillColor("#555").font("Helvetica")
      .text(`with a score of ${data.score}% (passing score: ${data.passingScore}%)`, 0, y, { align: "center", width: pageW });

    // ─── Date and Certificate ID ─────────────────────────────────────────
    y += 45;
    doc.lineWidth(1).strokeColor("#ccc")
      .moveTo(centerX - 100, y).lineTo(centerX + 100, y).stroke();

    y += 15;
    doc.fontSize(11).fillColor("#777").font("Helvetica")
      .text(`Date: ${formatDate(data.completedAt)}`, 0, y, { align: "center", width: pageW });

    y += 20;
    doc.fontSize(9).fillColor("#999").font("Helvetica")
      .text(`Certificate ID: ${certId}`, 0, y, { align: "center", width: pageW });

    // ─── Footer ──────────────────────────────────────────────────────────
    doc.fontSize(8).fillColor("#aaa").font("Helvetica")
      .text(
        "This certificate was automatically generated by TriveraCore Training Platform.",
        0,
        pageH - 55,
        { align: "center", width: pageW }
      );

    doc.end();
  });
}

/**
 * Check if a user has passed all active quizzes and generate a program completion certificate.
 * Returns the certificate URL if eligible, null otherwise.
 */
export async function checkAndGenerateProgramCertificate(
  userId: number,
  userName: string
): Promise<{ url: string; certId: string } | null> {
  // Get all active quizzes
  const activeQuizzes = await rawQuery<any>(
    "SELECT id, passingScore FROM training_quizzes WHERE status = 'active'",
    []
  );
  if (!activeQuizzes.length) return null;

  // Get user's best score per quiz
  const bestScores = await rawQuery<any>(
    `SELECT quizId, MAX(percentage) as bestScore
     FROM training_quiz_attempts
     WHERE userId = ?
     GROUP BY quizId`,
    [userId]
  );

  const scoreMap = new Map<number, number>();
  for (const s of bestScores) {
    scoreMap.set(s.quizId, Number(s.bestScore));
  }

  // Check if all active quizzes are passed
  for (const q of activeQuizzes) {
    const best = scoreMap.get(q.id);
    if (best === undefined || best < q.passingScore) {
      return null; // Not all quizzes passed
    }
  }

  // Check if certificate already exists
  const existing = await rawQuery<any>(
    "SELECT url FROM quiz_certificates WHERE userId = ? AND certificateType = 'program' ORDER BY createdAt DESC LIMIT 1",
    [userId]
  );
  if (existing.length) return { url: existing[0].url, certId: "" };

  // Calculate overall average score
  const avgScore = Math.round(
    [...scoreMap.values()].reduce((a, b) => a + b, 0) / scoreMap.size
  );

  // Generate certificate
  const certId = generateCertId();
  const result = await generateCertificate({
    userName,
    userId,
    programTitle: "Onboarding Training Program",
    score: avgScore,
    passingScore: 80,
    completedAt: new Date(),
    certificateId: certId,
  });

  // Store in DB
  try {
    await rawQuery(
      `INSERT INTO quiz_certificates (userId, userName, certificateType, certificateId, quizId, score, url, createdAt)
       VALUES (?, ?, 'program', ?, NULL, ?, ?, NOW())`,
      [userId, userName, certId, avgScore, result.url]
    );
  } catch {
    // Table might not exist yet, that's OK — certificate was still generated
  }

  return result;
}
