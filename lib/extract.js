/**
 * Reading the teacher's file.
 *
 * PDFs and photos of a page are handed to the model as bytes: the model reads the page
 * itself, which is what keeps Arabic PDFs readable (text extraction turns Arabic into
 * broken glyph runs). Word files carry no page to look at, so their text is pulled out
 * first and sent as text.
 */

/** Text pulled out of a Word file, or "" when nothing usable came out. */
export async function textFromWord(bytes) {
  try {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: bytes });
    const text = String(result.value || "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return text.slice(0, 20000);
  } catch (error) {
    console.error("word extraction failed", error && error.message);
    return "";
  }
}

export function kindOf(fileName, mime) {
  const name = (fileName || "").toLowerCase();
  const type = (mime || "").toLowerCase();
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  )
    return "docx";
  if (type === "application/msword" || name.endsWith(".doc")) return "doc";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/.test(name)) return "image";
  if (type.startsWith("text/") || /\.(txt|md|csv)$/.test(name)) return "text";
  return "unknown";
}
