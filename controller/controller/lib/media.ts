// Uploading backgrounds and sounds to the host.

export type MediaKind = "image" | "video" | "audio"
export type MediaFile = { name: string; kind: MediaKind }

export type MediaApi = {
  mediaToken?: () => unknown
  listMedia?: () => unknown
  deleteMedia?: (name: string) => unknown
}

export const mediaAccept: Record<MediaKind, string> = {
  image: ".png,.jpg,.jpeg,.gif,.webp",
  video: ".mp4,.webm",
  audio: ".mp3,.wav,.ogg,.m4a",
}

export async function listMedia(api: MediaApi | undefined, kind: MediaKind) {
  const reply = (await api?.listMedia?.()) as { files?: MediaFile[] } | undefined
  return (reply?.files || []).filter((file) => file.kind === kind)
}

export async function uploadMedia(api: MediaApi | undefined, file: File) {
  const grant = (await api?.mediaToken?.()) as { token?: string; error?: string } | undefined
  if (!grant?.token) throw new Error(grant?.error || "Unlock the controller and try again.")

  const response = await fetch(`/media?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "x-upload-token": grant.token },
    body: file,
  })
  const result = (await response.json()) as { ok: boolean; name?: string; error?: string }
  if (!result.ok || !result.name) throw new Error(result.error || "The upload failed.")
  return result.name
}
