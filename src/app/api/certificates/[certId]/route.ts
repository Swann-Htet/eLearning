import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { connectDB } from "@/lib/db";
import { Certificate } from "@/lib/models";
import { getSession } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ certId: string }> }) {
  const { certId } = await params;
  const s = await getSession();
  if (!s) return new Response("Unauthorized", { status: 401 });
  await connectDB();
  const c = await Certificate.findOne({ certificateId: certId }).lean();
  if (!c) return new Response("Not found", { status: 404 });
  if (s.role !== "admin" && String(c.student) !== s.userId) return new Response("Forbidden", { status: 403 });

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const center = (t: string, y: number, size: number, f = font) =>
    page.drawText(t, { x: (842 - f.widthOfTextAtSize(t, size)) / 2, y, size, font: f, color: rgb(0.1, 0.1, 0.2) });

  page.drawRectangle({ x: 20, y: 20, width: 802, height: 555, borderColor: rgb(0.31, 0.27, 0.9), borderWidth: 4 });
  center("Certificate of Completion", 470, 36, bold);
  center("This certifies that", 410, 16);
  center(c.studentName ?? "", 360, 30, bold);
  center("has successfully completed the course", 320, 16);
  center(c.courseTitle ?? "", 280, 26, bold);
  center(`Completed on ${c.completedAt.toISOString().slice(0, 10)}`, 220, 14);
  if (c.institution) center(c.institution, 170, 14);
  center(`Instructor: ${c.lecturerName ?? ""}`, 145, 14);
  center(`Certificate ID: ${c.certificateId}  ·  Verify at /verify/${c.certificateId}`, 50, 10);

  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${c.certificateId}.pdf"`,
    },
  });
}
