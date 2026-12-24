"use client"

import { useEffect, useState } from "react"
import { ArrowSquareOut, Copy } from "@phosphor-icons/react"
import QRCode from "qrcode"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type NetworkStatus = {
  addresses: { name: string; address: string }[]
  address: string | null
  reachable: boolean
  checkedAt: number | null
}

type Actions = {
  onCopy: (value: string, label: string) => void
  onOpen: (url: string) => void
}

function LinkCard({ title, url, onCopy, onOpen }: Actions & { title: string; url: string }) {
  const [qr, setQr] = useState({ url: "", image: "" })

  useEffect(() => {
    let cancelled = false
    if (!url) return
    QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 320 }).then((image) => {
      if (!cancelled) setQr({ url, image })
    })
    return () => {
      cancelled = true
    }
  }, [url])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid justify-items-center gap-3">
        <div className="flex size-52 items-center justify-center rounded-md bg-white p-2 text-center text-sm text-black">
          {url && qr.url === url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr.image} alt={`${title} QR code`} className="size-full" />
          ) : (
            "No network"
          )}
        </div>
        <div className="max-w-full break-all text-center text-sm">{url || "Join Wi-Fi or plug in a cable to get a link."}</div>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={!url} onClick={() => onCopy(url, `${title} link`)}>
            <Copy />
            Copy
          </Button>
          <Button variant="outline" disabled={!url} onClick={() => onOpen(url)}>
            <ArrowSquareOut />
            Open
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function ConnectLinks({
  baseUrl,
  isPublic,
  network,
  pin,
  preferred,
  onPrefer,
  ...actions
}: Actions & {
  baseUrl: string
  isPublic: boolean
  network: NetworkStatus | undefined
  pin: string | undefined
  preferred: string
  onPrefer: (address: string) => void
}) {
  const base = baseUrl.replace(/\/$/, "")
  const reachable = isPublic || Boolean(network?.reachable)
  const status = isPublic
    ? "Public link, reachable from anywhere"
    : !network?.address
      ? "No network"
      : reachable
        ? `Ready on ${network.address}`
        : "The server is not answering on this address"
  const chosen = network?.addresses.some((entry) => entry.address === preferred) ? preferred : "auto"

  return (
    <div className="grid gap-4 lg:col-span-2">
      <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-muted/25 px-4 py-3">
        <span className={`size-3 rounded-full ${reachable ? "bg-emerald-500" : "bg-amber-400"}`} />
        <span className="font-medium">{status}</span>
        {network?.checkedAt && !isPublic && (
          <span className="text-xs text-muted-foreground">checked {new Date(network.checkedAt).toLocaleTimeString()}</span>
        )}
        {pin && <span className="ml-auto font-mono text-lg font-semibold tracking-widest">PIN {pin}</span>}
      </div>
      {(network?.addresses.length || 0) > 1 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          Network to use
          <Select value={chosen} onValueChange={(value) => onPrefer(value === "auto" ? "" : value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Pick automatically</SelectItem>
              {network?.addresses.map((entry) => (
                <SelectItem key={entry.address} value={entry.address}>
                  {entry.address} ({entry.name})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <LinkCard title="Controller" url={base} {...actions} />
        <LinkCard title="Projector" url={base && `${base}/projector`} {...actions} />
      </div>
      <p className="text-xs text-muted-foreground">
        A device cannot connect? Check that it is on the same Wi-Fi, that this computer’s firewall allows Down to Earth, and that the
        router does not keep Wi-Fi devices apart (often called client or AP isolation).
      </p>
    </div>
  )
}
