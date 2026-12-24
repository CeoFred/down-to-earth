// The newest published release.
export const version = "1.2.0"

const release = `https://github.com/CeoFred/down-to-earth/releases/download/${version}`

export const downloads = {
  mac: {
    label: "Download for macOS",
    detail: "Universal disk image for Apple Silicon and Intel Macs (.dmg)",
    size: "212 MB",
    href: `${release}/Down-to-Earth-${version}-mac-universal.dmg`,
  },
  windows: {
    label: "Download for Windows",
    detail: "Windows x64 installer (.exe)",
    size: "105 MB",
    href: `${release}/Down-to-Earth-${version}-windows-x64-setup.exe`,
  },
}
