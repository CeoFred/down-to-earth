import { Outfit } from "next/font/google"

import "./globals.css"

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
})

export const metadata = {
  title: "Down to Earth - Countdown timer for stages",
  description:
    "Download Down to Earth for macOS and Windows. A countdown timer, playlist and projector controller for services, conferences and live events, run from the desk or your phone.",
}

export const viewport = { themeColor: "#070b1c" }

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${outfit.variable} antialiased`}>
      <body>{children}</body>
    </html>
  )
}
