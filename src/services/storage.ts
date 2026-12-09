import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";

export async function saveFile(path: string, blob: Blob) {
  const data = await blobToBase64(blob);
  await Filesystem.writeFile({ path, data, directory: Directory.Data, recursive: true });
  return path;
}

export async function fileUrl(path: string, mime = "audio/mp4") {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.getUri({ path, directory: Directory.Data });
    return Capacitor.convertFileSrc(uri);
  }
  const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
  return typeof data === "string" ? `data:${mime};base64,${data}` : URL.createObjectURL(data);
}

export async function readFileBlob(path: string, mime: string) {
  const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
  if (typeof data !== "string") return data;
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function download(name: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportFile(name: string, text: string, mime: string) {
  if (!Capacitor.isNativePlatform()) return download(name, text, mime);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Documents, encoding: "utf8" as never });
  return uri;
}
