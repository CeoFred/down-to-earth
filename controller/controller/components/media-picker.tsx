"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Trash, UploadSimple } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { listMedia, mediaAccept, uploadMedia, type MediaApi, type MediaFile, type MediaKind } from "@/lib/media"
import { notify } from "@/lib/notify"

type Props = {
  api: MediaApi | undefined
  kind: MediaKind
  value: string
  onChange: (name: string) => void
}

/** Choose one of the uploaded files, add one, or remove it. */
export function MediaPicker({ api, kind, value, onChange }: Props) {
  const [files, setFiles] = useState<MediaFile[]>([])
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const refresh = useCallback(() => listMedia(api, kind).then(setFiles), [api, kind])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const upload = async (file: File) => {
    setBusy(true)
    try {
      const name = await uploadMedia(api, file)
      await refresh()
      onChange(name)
      notify("success", `${file.name} uploaded`, "upload")
    } catch (error) {
      notify("error", `${file.name} was not uploaded. ${(error as Error).message}`, "upload")
    }
    setBusy(false)
  }

  const remove = async () => {
    if (!window.confirm("Delete this uploaded file?")) return
    await api?.deleteMedia?.(value)
    onChange("")
    await refresh()
  }

  return (
    <div className="flex gap-2">
      <Select value={files.some((file) => file.name === value) ? value : ""} onValueChange={onChange}>
        <SelectTrigger className="min-w-0 flex-1">
          <SelectValue placeholder={files.length ? "Choose a file" : "Nothing uploaded yet"} />
        </SelectTrigger>
        <SelectContent>
          {files.map((file) => (
            <SelectItem key={file.name} value={file.name}>
              {file.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
        <UploadSimple />
        {busy ? "Uploading…" : "Upload"}
      </Button>
      <Button variant="ghost" size="icon" title="Delete this file" disabled={!files.some((file) => file.name === value)} onClick={remove}>
        <Trash />
      </Button>
      <input
        ref={input}
        type="file"
        accept={mediaAccept[kind]}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) void upload(file)
        }}
      />
    </div>
  )
}
