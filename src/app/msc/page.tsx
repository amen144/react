"use client"; // omit this line if not using Next.js App Router

import { useEffect, useState } from "react";
import { Music2, Pause, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { CoverThumb, prettifyName, useMusicPlayer, type Song } from "../music-player";

export default function MusicLibrary() {
  const router = useRouter();
  const { currentSong, isPlaying, playSong, setPlaylist } = useMusicPlayer();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/audio")
      .then(async (res) => {
        const data: unknown = await res.json();
        if (!res.ok) {
          const message =
            typeof data === "object" &&
            data !== null &&
            "error" in data &&
            typeof data.error === "string"
              ? data.error
              : "Failed to load songs";
          throw new Error(message);
        }
        if (!Array.isArray(data)) {
          throw new Error("Invalid response from audio service");
        }
        return data as Song[];
      })
      .then((data) => {
        setSongs(data);
        setPlaylist(data);
      })
      .catch((error: unknown) => {
        setLoadError(
          error instanceof Error ? error.message : "Failed to load songs"
        );
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-black text-white">
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {/* Header */}
      <button
        onClick={() => router.push("/home")}
        className="mx-4 mt-4 self-start rounded-md bg-green-700 px-4 py-2 text-white sm:mx-8"
      >
        Go home
      </button>
      <div className="px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
        <h1 className="text-3xl font-bold tracking-tight">Your Library</h1>
        <p className="text-neutral-400 text-sm mt-1">
          {songs.length} {songs.length === 1 ? "song" : "songs"}
        </p>
      </div>

      {/* Track list */}
      <div className={`mx-auto w-full min-w-0 max-w-5xl px-4 sm:px-8 ${currentSong ? "pb-40 sm:pb-32" : "pb-8"}`}>
        {loading ? (
          <p className="text-neutral-400">Loading...</p>
        ) : loadError ? (
          <p className="text-red-400">{loadError}</p>
        ) : songs.length === 0 ? (
          <p className="text-neutral-400">No songs found.</p>
        ) : (
          <table className="w-full table-fixed border-collapse text-left">
            <thead>
              <tr className="text-neutral-400 text-xs uppercase border-b border-neutral-800">
                <th className="py-2 w-10 font-normal">#</th>
                <th className="py-2 font-normal">Title</th>
                <th className="hidden py-2 pr-4 text-right font-normal sm:table-cell">Added</th>
              </tr>
            </thead>
            <tbody>
              {songs.map((song, index) => {
                const isActive = currentSong?.id === song.id;
                return (
                  <tr
                    key={song.id}
                    onClick={() => playSong(song)}
                    className={`group cursor-pointer transition-colors ${
                      isActive ? "bg-neutral-800/60" : "hover:bg-neutral-800/40"
                    }`}
                  >
                    <td className="py-3 pl-2 w-10 text-neutral-400">
                      <div className="relative w-4 h-4">
                        <span
                          className={`absolute inset-0 flex items-center ${
                            isActive ? "hidden" : "group-hover:hidden"
                          }`}
                        >
                          {isActive && isPlaying ? (
                            <Music2 size={14} className="text-green-500" />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span
                          className={`absolute inset-0 items-center ${
                            isActive ? "flex" : "hidden group-hover:flex"
                          }`}
                        >
                          {isActive && isPlaying ? (
                            <Pause size={14} />
                          ) : (
                            <Play size={14} />
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="min-w-0 py-3 pr-4">
                      <div className="flex min-w-0 items-center gap-3">
                        {/* CHANGED: was a generic icon box, now shows the real cover */}
                        <CoverThumb song={song} size={40} />
                        <span
                          className={`block min-w-0 truncate text-sm ${
                            isActive ? "text-green-500" : "text-white"
                          }`}
                        >
                          {prettifyName(song.filename)}
                        </span>
                      </div>
                    </td>
                    <td className="hidden py-3 pr-4 text-right text-sm text-neutral-400 sm:table-cell">
                      {new Date(song.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      </main>

    </div>
  );
}
