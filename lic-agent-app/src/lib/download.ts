import { runtime } from "../ai/client";

/** Save a generated file. Inside claude.ai the page must ask the platform; elsewhere a normal download. */
export async function saveFile(filename: string, blob: Blob): Promise<"saved" | "declined" | "failed"> {
  const rt = runtime();
  if (rt) {
    try {
      const d = await rt.use("downloads");
      if (!d) return "failed";
      await d.save({ filename, data: blob });
      return "saved";
    } catch (e) {
      return (e as { code?: string })?.code === "declined" ? "declined" : "failed";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return "saved";
}
