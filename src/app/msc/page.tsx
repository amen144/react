"use client"; // omit this line if not using Next.js App Router

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, Music2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface Song {
  id: number;
  filename: string;
  mimeType: string;
  createdAt: string;
  coverMime: string | null;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Strips extension + underscores for a cleaner display title
function prettifyName(filename: string): string {
  return filename.replace(/\.mp3$/i, "").replace(/[_-]+/g, " ");
}

function CoverThumb({ song, size }: { song: Song | null; size: number }) {
  const hasCover = song && song.coverMime;

  return (
    <div
      className="rounded bg-neutral-700 flex items-center justify-center shrink-0 overflow-hidden"
      style={{ width: size, height: size }}
    >
      {hasCover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/audio/${song!.id}/cover`}
          alt=""
          className="w-full h-full object-cover"
        />
      ) : (
        <Music2 size={size * 0.4} className="text-neutral-400" />
      )}
    </div>
  );
}

export default function MusicLibrary() {
  const router = useRouter();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);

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
      })
      .catch((error: unknown) => {
        setLoadError(
          error instanceof Error ? error.message : "Failed to load songs"
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration);
    const onEnded = () => handleNext();

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong]);

  function playSong(song: Song) {
    if (currentSong?.id === song.id) {
      togglePlayPause();
      return;
    }
    setCurrentSong(song);
    setIsPlaying(true);
    setProgress(0);
    // Wait a tick for the <audio> src to update before playing
    setTimeout(() => audioRef.current?.play(), 0);
  }

  function togglePlayPause() {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play();
      setIsPlaying(true);
    }
  }

  function handleNext() {
    if (!currentSong) return;
    const idx = songs.findIndex((s) => s.id === currentSong.id);
    const next = songs[idx + 1];
    if (next) playSong(next);
    else setIsPlaying(false);
  }

  function handlePrev() {
    if (!currentSong) return;
    const idx = songs.findIndex((s) => s.id === currentSong.id);
    const prev = songs[idx - 1];
    if (prev) playSong(prev);
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const value = parseFloat(e.target.value);
    audio.currentTime = value;
    setProgress(value);
  }

  function handleVolumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = parseFloat(e.target.value);
    setVolume(value);
    if (audioRef.current) audioRef.current.volume = value;
  }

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

      {/* Hidden native audio element - we drive it via custom controls */}
      <audio
        ref={audioRef}
        src={currentSong ? `/api/audio/${currentSong.id}` : undefined}
      />

      {/* Bottom player bar */}
      {currentSong && (
        <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 border-t border-neutral-800 bg-neutral-900 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:h-20 sm:flex-row sm:items-center sm:justify-between sm:gap-0 sm:px-4 sm:py-0 sm:pb-0">
          {/* Now playing info */}
          <div className="flex min-w-0 items-center gap-3 sm:w-1/4">
            {/* CHANGED: was a generic icon box, now shows the real cover */}
            <CoverThumb song={currentSong} size={40} />
            <div className="min-w-0">
              <p className="text-sm truncate">{prettifyName(currentSong.filename)}</p>
              <p className="text-xs text-neutral-400 truncate">MP3</p>
            </div>
          </div>

          {/* Playback controls */}
          <div className="flex w-full max-w-xl flex-col items-center gap-1 sm:w-1/2">
            <div className="flex items-center gap-4">
              <button
                onClick={handlePrev}
                className="text-neutral-400 hover:text-white text-sm"
                aria-label="Previous"
              >
                ⏮
              </button>
              <button
                onClick={togglePlayPause}
                className="bg-white text-black rounded-full w-8 h-8 flex items-center justify-center hover:scale-105 transition-transform"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
              </button>
              <button
                onClick={handleNext}
                className="text-neutral-400 hover:text-white text-sm"
                aria-label="Next"
              >
                ⏭
              </button>
            </div>
            <div className="flex w-full items-center gap-2">
              <span className="text-xs text-neutral-400 w-9 text-right">
                {formatTime(progress)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={progress}
                onChange={handleSeek}
                className="flex-1 h-1 accent-white cursor-pointer"
              />
              <span className="text-xs text-neutral-400 w-9">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Volume */}
          <div className="hidden items-center justify-end gap-2 sm:flex sm:w-1/4">
            <Volume2 size={16} className="text-neutral-400" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={handleVolumeChange}
              className="w-24 h-1 accent-white cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
