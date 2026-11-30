import { NextResponse } from "next/server";
import { getTenantContext } from "@/lib/tenant/context";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const tenantCtx = await getTenantContext();
    if (!tenantCtx) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";

    // 1. Direct External Media URL / CDN Link Support (No Vercel 4.5MB body limit)
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const mediaUrl = body.mediaUrl || body.fileUrl || body.url;
      const fileName = body.fileName || body.name || "External Asset";

      if (!mediaUrl) {
        return NextResponse.json({ success: false, error: "Media URL is required" }, { status: 400 });
      }

      const isVideo = mediaUrl.match(/\.(mp4|mov|webm|avi)(\?.*)?$/i) || mediaUrl.includes("youtube.com") || mediaUrl.includes("vimeo.com");
      const isImage = mediaUrl.match(/\.(jpg|jpeg|png|webp|gif|svg)(\?.*)?$/i);
      const mediaType = isVideo ? "video" : isImage ? "image" : "document";

      return NextResponse.json({
        success: true,
        data: {
          fileUrl: mediaUrl.trim(),
          fileName: fileName.trim(),
          fileSize: 0,
          mimeType: isVideo ? "video/mp4" : isImage ? "image/jpeg" : "application/octet-stream",
          mediaType,
        },
      });
    }

    // 2. Form Data File Upload Support
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const directUrl = formData.get("mediaUrl") as string | null;

    if (directUrl && directUrl.trim()) {
      const isVideo = directUrl.match(/\.(mp4|mov|webm|avi)(\?.*)?$/i);
      const isImage = directUrl.match(/\.(jpg|jpeg|png|webp|gif|svg)(\?.*)?$/i);
      return NextResponse.json({
        success: true,
        data: {
          fileUrl: directUrl.trim(),
          fileName: (formData.get("fileName") as string) || "Cloud Asset",
          fileSize: 0,
          mimeType: isVideo ? "video/mp4" : isImage ? "image/jpeg" : "application/octet-stream",
          mediaType: isVideo ? "video" : isImage ? "image" : "document",
        },
      });
    }

    if (!file) {
      return NextResponse.json({ success: false, error: "No file or URL provided" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Vercel serverless functions hard-limit body to 4.5MB
    if (buffer.length > 4.5 * 1024 * 1024) {
      return NextResponse.json(
        {
          success: false,
          error: "File exceeds 4.5MB Vercel serverless upload limit. Please provide a direct Cloudflare R2, Google Drive, or S3 link instead.",
        },
        { status: 413 }
      );
    }

    const mimeType = file.type || "application/octet-stream";
    const base64Data = buffer.toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    const mediaType = mimeType.startsWith("video/")
      ? "video"
      : mimeType.startsWith("image/")
      ? "image"
      : "document";

    return NextResponse.json({
      success: true,
      data: {
        fileUrl: dataUrl,
        fileName: file.name,
        fileSize: file.size,
        mimeType,
        mediaType,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to process uploaded file" },
      { status: 500 }
    );
  }
}

