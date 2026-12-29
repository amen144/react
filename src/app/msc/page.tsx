"use client"; // omit this line if not using Next.js App Router

import { useEffect, useMemo, useState } from "react";
import { Music2, Pause, Play, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { CoverThumb, prettifyName, useMusicPlayer, type Song } from "../music-player";

export default function MusicLibrary() {
  const router = useRouter();
  const {
    currentSong,
    isPlaying,
    playSong,
    setPlaylist,
    stopPlayback,
  } = useMusicPlayer();
  const [groupBy, setGroupBy] = useState<"none" | "genre" | "language">("none");
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingSongId, setDeletingSongId] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/");
      setLoading(false);
      return;
    }

    fetch("/api/audio", { headers: { Authorization: `Bearer ${token}` } })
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deleteSong(song: Song) {
    if (!window.confirm(`Remove "${prettifyName(song.filename)}" from your playlist?`)) {
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/");
      return;
    }

    setDeletingSongId(song.id);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/audio/${song.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Failed to remove song from your playlist.";
        throw new Error(message);
      }

      const remainingSongs = songs.filter((item) => item.id !== song.id);
      if (currentSong?.id === song.id) stopPlayback();
      setSongs(remainingSongs);
      setPlaylist(remainingSongs);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to remove song from your playlist."
      );
    } finally {
      setDeletingSongId(null);
    }
  }

  const groups = useMemo(() => {
    const grouped = new Map<string, Song[]>();
    for (const song of songs) {
      const key =
        groupBy === "genre"
          ? song.genre || "Other"
          : groupBy === "language"
            ? song.language || "Unknown"
            : "";
      const groupSongs = grouped.get(key) ?? [];
      groupSongs.push(song);
      grouped.set(key, groupSongs);
    }
    return Array.from(grouped, ([name, groupSongs]) => ({
      name,
      songs: groupSongs,
    })).sort((left, right) => left.name.localeCompare(right.name));
  }, [songs, groupBy]);

  const playlistPositions = useMemo(
    () => new Map(songs.map((song, index) => [song.id, index + 1])),
    [songs]
  );

  return (
    <div className="flex h-dvh w-full min-w-0 flex-col overflow-hidden rounded-[16px] bg-black text-white ">
    <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
    {/* Header */}
    <div className="mx-4 mt-4 flex items-center justify-between sm:mx-8">
    <button
      onClick={() => router.push("/home")}
      className="rounded-md bg-green-700 px-4 py-2 text-white"
    >
      Go home
    </button>
    <button 
      onClick={() => router.push("/msc/import")}
      className="rounded-md bg-green-700 px-4 py-2 text-white"
    >
      Add music
    </button>
    </div>
    <div className="px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your Library</h1>
          <p className="text-neutral-400 text-sm mt-1">
            {songs.length} {songs.length === 1 ? "song" : "songs"} · First added first
          </p>
        </div>
        {songs.length > 0 && (
          <label className="text-sm text-neutral-300">
            Group by
            <select
              value={groupBy}
              onChange={(event) => {
                const value = event.target.value;
                setGroupBy(
                  value === "genre" || value === "language" ? value : "none"
                );
              }}
              className="ml-2 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-white"
            >
              <option value="none">None</option>
              <option value="genre">Genre</option>
              <option value="language">Language</option>
            </select>
          </label>
        )}
      </div>
      {deleteError && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {deleteError}
        </p>
      )}
    </div>

    {/* Track list */}
    <div className={`mx-auto w-full min-w-0 max-w-5xl px-4 sm:px-8 ${currentSong ? "pb-40 sm:pb-32" : "pb-8"}`}>
      {loading ? (
        <p className="text-neutral-400">Loading...</p>
      ) : loadError ? (
        <p className="text-red-400">{loadError}</p>
      ) : songs.length === 0 ? (
        <div className="text-neutral-400">
          <p>No songs found.</p>
          <button
            onClick={() => router.push("/msc/import")}
            className="mt-4 rounded-md bg-green-700 px-4 py-2 text-white"
          >
            Add your first song
          </button>
        </div>
      ) : (
        <div>
        {groups.map((group) => (
          <section key={group.name} className="mb-8 last:mb-0">
            {groupBy !== "none" && (
              <h2 className="mb-2 border-b border-neutral-800 pb-2 text-lg font-semibold">
                {group.name}
                <span className="ml-2 text-sm font-normal text-neutral-400">
                  {group.songs.length}
                </span>
              </h2>
            )}
            <table className="w-full table-fixed border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-800 text-xs uppercase text-neutral-400">
                  <th className="w-10 py-2 font-normal">#</th>
                  <th className="py-2 font-normal">Title</th>
                  <th className="hidden py-2 pr-4 text-right font-normal sm:table-cell">Added</th>
                  <th className="w-12 py-2" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {group.songs.map((song) => {
                  const isActive = currentSong?.id === song.id;
                  return (
                    <tr
                      key={song.id}
                      onClick={() => playSong(song)}
                      className={`group cursor-pointer transition-colors ${
                        isActive ? "bg-neutral-800/60" : "hover:bg-neutral-800/40"
                      }`}
                    >
                      <td className="w-10 py-3 pl-2 text-neutral-400">
                        <div className="relative h-4 w-4">
                          <span
                            className={`absolute inset-0 flex items-center ${
                              isActive ? "hidden" : "group-hover:hidden"
                            }`}
                          >
                            {isActive && isPlaying ? (
                              <Music2 size={14} className="text-green-500" />
                            ) : (
                              playlistPositions.get(song.id)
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
                        {new Date(song.addedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-2 text-right">
                        <button
                          type="button"
                          aria-label={`Remove ${prettifyName(song.filename)} from playlist`}
                          title="Remove from playlist"
                          disabled={deletingSongId !== null}
                          onClick={(event) => {
                            event.stopPropagation();
                            void deleteSong(song);
                          }}
                          className="rounded p-2 text-neutral-400 hover:bg-red-950 hover:text-red-400 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ))}
        </div>
      )}
    </div>
    </main>

    </div>
  );
}
