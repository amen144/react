

import "./globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MusicPlayerProvider } from "./music-player";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});


export const metadata: Metadata = {

  title: "My Notes — Secure Online Note-Taking App",

  description:
    "My Notes is a secure online note-taking app that lets you create, organize, save, and access your notes anywhere. Share notes with friends, find users by username or email, and protect your account with two-factor authentication.",

  keywords: [
    "My Notes",
    "notes",
    "notes app",
    "note app",
    "note-taking app",
    "note taking",
    "online notes",
    "online note-taking",
    "create notes",
    "create notes online",
    "write notes online",
    "digital notes",
    "digital notebook",
    "online notebook",
    "personal notes",
    "secure notes",
    "private notes",
    "cloud notes",
    "access notes anywhere",
    "notes anywhere",
    "save notes online",
    "organize notes",
    "share notes",
    "share notes online",
    "shared notes",
    "notes with friends",
    "collaborative notes",
    "secure note-taking app",
    "two-factor authentication",
    "2FA notes app",
    "secure online notes",
    "music player",
  ],

  authors: [
    {
      name: "AmenJB",
    },
  ],

  creator: "AmenJB",

  applicationName: "My Notes",

  category: "Productivity",

  classification: "Online Note-Taking Application",

  robots: {
    index: true,
    follow: true,
    nocache: false,
  },

  openGraph: {
    type: "website",
    title: "My Notes — Secure Online Note-Taking App",
    description:
      "Create, organize, save, and access your notes anywhere. Share notes with friends and keep your account protected with two-factor authentication.",
    siteName: "My Notes",
    locale: "en_US",
  },

  twitter: {
    card: "summary_large_image",
    title: "My Notes — Secure Online Note-Taking App",
    description:
      "Create and access your notes anywhere, share them with friends, and keep your account secure with two-factor authentication.",
  },

 /* alternates: {
    canonical: "https://YOUR-DOMAIN.com/",
  },*/
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    
    <html lang="en">
      <head>
      <link rel="icon" href="/favicon.ico" />
      <title>my Notes</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
    </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <MusicPlayerProvider>
          <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 p-8 bg-[url('/fjord.jpg')] bg-cover bg-center">
            {children}
          </div>
          <footer><p></p> <p className="center">contact support on <a href="mailto:amenjaballi08@gmail.com">amenjaballi08@gmail.com  </a>  or on <a href="contact:50175966">50175966</a></p></footer>
        </MusicPlayerProvider>
      </body>
    </html>
  );
}
