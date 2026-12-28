"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Music2 } from "lucide-react";
import { useRouter } from "next/navigation";

const MAX_FILES = 20;
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const CHUNK_SIZE = 2 * 1024 * 1024;
const genres = [
  "Pop",
  "Rock",
  "Hip-Hop / Rap",
  "R&B / Soul",
  "Electronic",
  "Jazz",
  "Classical",
  "Country",
  "Reggae",
  "Latin",
  "Metal",
  "Folk",
  "Other",
];
const languages = [
  "English",
  "Spanish",
  "French",
  "Hindi",
  "Arabic",
  "Portuguese",
  "Japanese",
  "Korean",
  "Russian",
  "German",
  "Italian",
  "Other",
  "Instrumental",
];

interface ScannedTrack {
  uploadId: string;
  filename: string;
  hash: string;
  exists: boolean;
  alreadyInPlaylist: boolean;
  title: string | null;
  artist: string | null;
  genre: string;
  language: string;
  status?: "imported" | "linked" | "duplicate" | "failed";
  error?: string;
}

interface ImportOutcome {
  filename: string;
  status: "imported" | "linked" | "duplicate" | "failed";
  error?: string;
}

function isScannedTrack(
  value: unknown
): value is Omit<ScannedTrack, "genre" | "language" | "status" | "error"> {
  return (
    typeof value === "object" &&
    value !== null &&
    "uploadId" in value &&
    typeof value.uploadId === "string" &&
    "filename" in value &&
    typeof value.filename === "string" &&
    "hash" in value &&
    typeof value.hash === "string" &&
    "exists" in value &&
    typeof value.exists === "boolean" &&
    "alreadyInPlaylist" in value &&
    typeof value.alreadyInPlaylist === "boolean" &&
    "title" in value &&
    (typeof value.title === "string" || value.title === null) &&
    "artist" in value &&
    (typeof value.artist === "string" || value.artist === null)
  );
}

function isImportOutcome(value: unknown): value is ImportOutcome {
  return (
    typeof value === "object" &&
    value !== null &&
    "filename" in value &&
    typeof value.filename === "string" &&
    "status" in value &&
    (value.status === "imported" ||
      value.status === "linked" ||
      value.status === "duplicate" ||
      value.status === "failed") &&
    (!("error" in value) || typeof value.error === "string")
  );
}

function getErrorMessage(data: unknown, fallback: string): string {
  return typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "string"
    ? data.error
    : fallback;
}

export default function ImportMusicPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [tracks, setTracks] = useState<ScannedTrack[]>([]);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importComplete, setImportComplete] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null
  );

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/");
      return;
    }
    setAuthorized(true);
  }, [router]);

  async function sendImportRequest(
    action: "chunk" | "cancel" | "scan-complete" | "import-complete",
    body: FormData | string
  ): Promise<unknown> {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/");
      throw new Error("Please sign in before adding music.");
    }
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    if (typeof body === "string") {
      headers.set("Content-Type", "application/json");
    }
    let response: Response;
    try {
      response = await fetch(`/api/audio/import/${action}`, {
        method: "POST",
        headers,
        body,
      });
    } catch (error) {
      console.error("Audio upload request failed:", error);
      throw new Error(
        "Unable to reach the audio service through the API bridge."
      );
    }
    const responseText = await response.text();
    let data: unknown;
    if (!responseText) {
      if (response.status === 413) {
        throw new Error(
          "The hosting service rejected an upload chunk (HTTP 413). Its request limit may be below 2 MB."
        );
      }
      throw new Error(
        `Audio service returned an empty response (HTTP ${response.status}). Check the upload size and API server logs.`
      );
    }
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(
        `Audio service returned an invalid response (HTTP ${response.status}). The upload may exceed the hosting platform's request limit.`
      );
    }
    if (!response.ok) {
      throw new Error(getErrorMessage(data, "The request failed."));
    }
    return data;
  }

  async function uploadFileInChunks(
    file: File,
    fileIndex: number,
    uploadId: string
  ): Promise<void> {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    for (let index = 0; index < totalChunks; index++) {
      const start = index * CHUNK_SIZE;
      const chunkBody = new FormData();
      chunkBody.append(
        "chunk",
        file.slice(start, Math.min(start + CHUNK_SIZE, file.size), file.type),
        file.name
      );
      chunkBody.append("uploadId", uploadId);
      chunkBody.append("filename", file.name);
      chunkBody.append("index", String(index));
      chunkBody.append("totalChunks", String(totalChunks));
      setNotice({
        text: `Uploading file ${fileIndex + 1} of ${files.length}, chunk ${index + 1} of ${totalChunks}...`,
        error: false,
      });
      await sendImportRequest("chunk", chunkBody);
    }
  }

  async function handleScan() {
    if (!files.length) {
      setNotice({ text: "Choose one or more audio files first.", error: true });
      return;
    }
    setScanning(true);
    setImportComplete(false);
    setNotice(null);
    const uploadIds: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        const uploadId = crypto.randomUUID();
        uploadIds.push(uploadId);
        await uploadFileInChunks(file, index, uploadId);
      }
      const data = await sendImportRequest(
        "scan-complete",
        JSON.stringify({ uploadIds })
      );
      if (
        typeof data !== "object" ||
        data === null ||
        !("files" in data) ||
        !Array.isArray(data.files)
      ) {
        throw new Error("Invalid response from audio service.");
      }
      if (!data.files.every(isScannedTrack)) {
        throw new Error("Invalid response from audio service.");
      }
      const scanned = data.files;
      setTracks(
        scanned.map((track) => ({
          ...track,
          genre: "",
          language: "",
          status: track.alreadyInPlaylist ? "duplicate" : undefined,
        }))
      );
      setNotice({
        text: "Scan complete. Choose a genre and language for each track, then add them to your playlist.",
        error: false,
      });
    } catch (error) {
      if (uploadIds.length > 0) {
        void sendImportRequest(
          "cancel",
          JSON.stringify({ uploadIds })
        ).catch((cancelError: unknown) => {
          console.error("Failed to cancel incomplete audio uploads:", cancelError);
        });
      }
      setTracks([]);
      setNotice({
        text: error instanceof Error ? error.message : "Unable to scan files.",
        error: true,
      });
    } finally {
      setScanning(false);
    }
  }

  async function handleImport() {
    if (
      files.length !== tracks.length ||
      tracks.some((track) => !track.genre || !track.language)
    ) {
      setNotice({
        text: "Choose a genre and language for every scanned track.",
        error: true,
      });
      return;
    }

    setImporting(true);
    setImportComplete(false);
    setNotice(null);
    try {
      const data = await sendImportRequest(
        "import-complete",
        JSON.stringify({
          tracks: tracks.map(({ uploadId, genre, language }) => ({
            uploadId,
            genre,
            language,
          })),
        })
      );
      if (
        typeof data !== "object" ||
        data === null ||
        !("results" in data) ||
        !Array.isArray(data.results)
      ) {
        throw new Error("Invalid response from audio service.");
      }

      if (!data.results.every(isImportOutcome)) {
        throw new Error("Invalid response from audio service.");
      }
      const outcomes = data.results;
      setTracks((current) =>
        current.map((track, index) => ({
          ...track,
          status: outcomes[index]?.status ?? track.status,
          error: outcomes[index]?.error,
        }))
      );
      const failed = outcomes.filter((outcome) => outcome.status === "failed").length;
      setNotice({
        text: failed
          ? `${failed} track${failed === 1 ? "" : "s"} could not be added. See the track details below.`
          : "Your playlist has been updated.",
        error: failed > 0,
      });
      setImportComplete(true);
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "Unable to add tracks.",
        error: true,
      });
    } finally {
      setImporting(false);
    }
  }

  function updateTrack(
    index: number,
    field: "genre" | "language",
    value: string
  ) {
    setTracks((current) =>
      current.map((track, trackIndex) =>
        trackIndex === index ? { ...track, [field]: value } : track
      )
    );
  }

  function handleFilesChange(selected: FileList | null) {
    const nextFiles = Array.from(selected ?? []);
    setTracks([]);
    setFiles(nextFiles);
    setImportComplete(false);
    setNotice(null);

    if (nextFiles.length > MAX_FILES) {
      setNotice({
        text: `Choose no more than ${MAX_FILES} files at a time.`,
        error: true,
      });
    } else if (nextFiles.some((file) => file.size > MAX_FILE_SIZE)) {
      setNotice({
        text: "Each audio file must be 50 MB or smaller.",
        error: true,
      });
    } else if (nextFiles.some((file) => file.size === 0)) {
      setNotice({
        text: "Audio files cannot be empty.",
        error: true,
      });
    }

    const stagedUploadIds = tracks.map((track) => track.uploadId);
    if (stagedUploadIds.length > 0) {
      void sendImportRequest(
        "cancel",
        JSON.stringify({ uploadIds: stagedUploadIds })
      ).catch((error: unknown) => {
        console.error("Failed to cancel staged audio uploads:", error);
      });
    }
  }

  const validFiles =
    files.length > 0 &&
    files.length <= MAX_FILES &&
    files.every((file) => file.size > 0 && file.size <= MAX_FILE_SIZE);
  const addableCount = tracks.filter(
    (track) =>
      !track.alreadyInPlaylist &&
      (!track.status || track.status === "failed")
  ).length;
  const readyToImport =
    tracks.length > 0 &&
    tracks.every((track) => track.genre && track.language) &&
    addableCount > 0;

  if (!authorized) {
    return <div className="min-h-dvh w-full bg-black" />;
  }

  return (
    <main className="min-h-dvh w-full overflow-y-auto bg-black px-4 py-8 text-white sm:px-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <button
          onClick={() => router.push("/msc")}
          className="mb-8 inline-flex items-center gap-2 text-sm text-neutral-300 hover:text-white"
        >
          <ArrowLeft size={18} />
          Back to library
        </button>

        <div className="mb-7">
          <div className="mb-3 flex items-center gap-2 text-green-400">
            <Music2 size={20} />
            <span className="text-sm font-medium">Your playlist</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Add your music
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">
            Choose audio files to scan for duplicates, set their details, and add
            them to your personal playlist.
          </p>
        </div>

        <section
          aria-label="Add music to your playlist"
          className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900"
        >
          <div className="flex flex-col gap-4 border-b border-neutral-800 p-5 sm:flex-row sm:items-center">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Choose audio files</span>
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.wma,.aiff,.aif"
                multiple
                onChange={(event) => handleFilesChange(event.target.files)}
                className="block w-full text-sm text-neutral-300 file:mr-4 file:rounded-lg file:border-0 file:bg-neutral-700 file:px-4 file:py-2 file:font-medium file:text-white hover:file:bg-neutral-600"
              />
            </label>
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning || importing || !validFiles}
              className="rounded-lg bg-green-700 px-5 py-2.5 font-medium text-white hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {scanning ? "Scanning..." : "Scan files"}
            </button>
          </div>

          {notice && (
            <div
              role={notice.error ? "alert" : "status"}
              className={`border-b border-neutral-800 px-5 py-3 text-sm ${
                notice.error ? "text-red-300" : "text-green-300"
              }`}
            >
              {notice.text}
            </div>
          )}

          {tracks.length > 0 && (
            <div className="divide-y divide-neutral-800">
              {tracks.map((track, index) => (
                <div
                  key={`${track.hash}-${index}`}
                  className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_160px_160px]"
                >
                  <div className="min-w-0 self-center">
                    <p className="truncate font-medium">
                      {track.title || track.filename}
                    </p>
                    <p className="mt-1 truncate text-sm text-neutral-400">
                      {track.status === "failed"
                        ? `Failed: ${track.error || "Import failed"}`
                        : track.status === "linked"
                          ? "Added from the shared library"
                          : track.status === "imported"
                            ? "Added to your playlist"
                            : track.status === "duplicate"
                              ? "Already in your playlist"
                          : track.alreadyInPlaylist
                            ? "Already in your playlist"
                            : track.artist || track.filename}
                    </p>
                  </div>
                  <label className="text-xs text-neutral-400">
                    Genre
                    <select
                      value={track.genre}
                      onChange={(event) =>
                        updateTrack(index, "genre", event.target.value)
                      }
                      className="mt-1 block w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white"
                    >
                      <option value="">Choose genre</option>
                      {genres.map((genre) => (
                        <option key={genre} value={genre}>
                          {genre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-neutral-400">
                    Language
                    <select
                      value={track.language}
                      onChange={(event) =>
                        updateTrack(index, "language", event.target.value)
                      }
                      className="mt-1 block w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white"
                    >
                      <option value="">Choose language</option>
                      {languages.map((language) => (
                        <option key={language} value={language}>
                          {language}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-4 border-t border-neutral-800 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-neutral-400">
              {tracks.length
                ? `${tracks.length} scanned · ${addableCount} can be added`
                : `${files.length} selected · Up to ${MAX_FILES} files, 50 MB each`}
            </p>
            <div className="flex flex-wrap gap-3">
              {importComplete && (
                <button
                  type="button"
                  onClick={() => window.location.assign("/msc")}
                  className="rounded-lg border border-neutral-700 px-5 py-2.5 font-medium text-white hover:bg-neutral-800"
                >
                  View my playlist
                </button>
              )}
              <button
                type="button"
                onClick={handleImport}
                disabled={!readyToImport || scanning || importing}
                className="rounded-lg bg-white px-5 py-2.5 font-semibold text-black hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {importing ? "Adding to playlist..." : "Add to my playlist"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
