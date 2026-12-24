// The newest published release, and the one that carries the features added since.
export const version = "1.1.1"
export const nextVersion = "1.2.0"

const release = `https://github.com/CeoFred/down-to-earth/releases/download/${version}`

export const downloads = {
  mac: {
    label: "Download for macOS",
    detail: "Universal build for Apple Silicon and Intel Macs (.zip)",
    size: "194 MB",
    href: `${release}/Down.to.Earth-${version}-mac-universal.zip`,
  },
  windows: {
    label: "Download for Windows",
    detail: "Windows x64 installer (.exe)",
    size: "96 MB",
    href: `${release}/Down.to.Earth-${version}-windows-x64-setup.exe`,
  },
}
