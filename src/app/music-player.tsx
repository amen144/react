"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Music2, Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react";

export interface Song {
  id: number;
  filename: string;
  mimeType: string;
  createdAt: string;
  addedAt: string;
  genre: string;
  language: string;
  coverMime: string | null;
}

interface MusicPlayerContextValue {
  currentSong: Song | null;
  isPlaying: boolean;
  setPlaylist: (songs: Song[]) => void;
  playSong: (song: Song) => void;
  stopPlayback: () => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function prettifyName(filename: string): string {
  return filename.replace(/\.mp3$/i, "").replace(/[_-]+/g, " ");
}

export function CoverThumb({ song, size }: { song: Song | null; size: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded bg-neutral-700"
      style={{ width: size, height: size }}
    >
      {song?.coverMime ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/audio/${song.id}/cover`}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <Music2 size={size * 0.4} className="text-neutral-400" />
      )}
    </div>
  );
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playRequestRef = useRef(0);

  function stopPlayback() {
    playRequestRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setCurrentSong(null);
    setIsPlaying(false);
    setProgress(0);
    setDuration(0);
  }

  useEffect(() => {
    window.addEventListener("pagehide", stopPlayback);
    return () => window.removeEventListener("pagehide", stopPlayback);
  }, []);

  function startPlayback(audio: HTMLAudioElement) {
    const request = ++playRequestRef.current;
    audio.play().then(
      () => {
        if (request === playRequestRef.current) setIsPlaying(true);
      },
      () => {
        if (request === playRequestRef.current) setIsPlaying(false);
      }
    );
  }

  function playSong(song: Song) {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentSong?.id === song.id) {
      if (audio.paused) startPlayback(audio);
      else {
        playRequestRef.current += 1;
        audio.pause();
        setIsPlaying(false);
      }
      return;
    }

    playRequestRef.current += 1;
    audio.pause();
    audio.currentTime = 0;
    audio.src = `/api/audio/${song.id}`;
    audio.load();
    setCurrentSong(song);
    setProgress(0);
    setDuration(0);
    startPlayback(audio);
  }

  function handleNext() {
    if (!currentSong) return;
    const index = songs.findIndex((song) => song.id === currentSong.id);
    const nextSong = songs[index + 1];
    if (nextSong) playSong(nextSong);
    else setIsPlaying(false);
  }

  function handlePrevious() {
    if (!currentSong) return;
    const index = songs.findIndex((song) => song.id === currentSong.id);
    const previousSong = songs[index - 1];
    if (previousSong) playSong(previousSong);
  }

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;
    if (audio.paused) startPlayback(audio);
    else {
      playRequestRef.current += 1;
      audio.pause();
      setIsPlaying(false);
    }
  }

  function handleSeek(event: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const value = Number(event.target.value);
    audio.currentTime = value;
    setProgress(value);
  }

  function handleVolumeChange(event: React.ChangeEvent<HTMLInputElement>) {
    const value = Number(event.target.value);
    setVolume(value);
    if (audioRef.current) audioRef.current.volume = value;
  }

  return (
    <MusicPlayerContext.Provider
      value={{ currentSong, isPlaying, setPlaylist: setSongs, playSong, stopPlayback }}
    >
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={handleNext}
      />
      {currentSong && (
        <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 border-t border-neutral-800 bg-neutral-900 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-white sm:h-20 sm:flex-row sm:items-center sm:justify-between sm:gap-0 sm:px-4 sm:py-0 sm:pb-0">
          <div className="flex min-w-0 items-center gap-3 sm:w-1/4">
            <CoverThumb song={currentSong} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm">{prettifyName(currentSong.filename)}</p>
              <p className="truncate text-xs text-neutral-400">MP3</p>
            </div>
          </div>

          <div className="flex w-full max-w-xl flex-col items-center gap-1 sm:w-1/2">
            <div className="flex items-center gap-4">
              <button
                onClick={handlePrevious}
                className="text-neutral-400 hover:text-white"
                aria-label="Previous"
              >
                <SkipBack size={18} />
              </button>
              <button
                onClick={togglePlayback}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button
                onClick={handleNext}
                className="text-neutral-400 hover:text-white"
                aria-label="Next"
              >
                <SkipForward size={18} />
              </button>
            </div>
            <div className="flex w-full items-center gap-2">
              <span className="w-9 text-right text-xs text-neutral-400">
                {formatTime(progress)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={progress}
                onChange={handleSeek}
                aria-label="Seek"
                className="h-1 flex-1 cursor-pointer accent-white"
              />
              <span className="w-9 text-xs text-neutral-400">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          <div className="hidden items-center justify-end gap-2 sm:flex sm:w-1/4">
            <Volume2 size={16} className="text-neutral-400" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              className="h-1 w-24 cursor-pointer accent-white"
            />
          </div>
        </div>
      )}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer() {
  const context = useContext(MusicPlayerContext);
  if (!context) throw new Error("useMusicPlayer must be used inside MusicPlayerProvider");
  return context;
}