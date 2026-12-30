"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useMusicPlayer } from "../music-player";

export default function Home() {
  const router = useRouter();
  const { stopPlayback } = useMusicPlayer();

  const [name, setName] = useState("");
  const [notes, setNotes] = useState<any[]>([]);
  const [userID, setUserID] = useState("");
  const [friends, setFriends] = useState<any[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [noteToShare, setNoteToShare] = useState<number | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [sharingInProgress, setSharingInProgress] = useState(false);
  const [draggingNoteId, setDraggingNoteId] = useState<number | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const notesRef = useRef<any[]>([]);
  const draggedNoteIdRef = useRef<number | null>(null);
  const dragStartOrderRef = useRef<any[] | null>(null);
  const hoveredTargetIdRef = useRef<number | null>(null);
  const movedTargetIdRef = useRef<number | null>(null);
  const nextMoveAllowedAtRef = useRef(0);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteCardRefs = useRef(new Map<number, HTMLDivElement>());
  const previousNoteRects = useRef<Map<number, DOMRect> | null>(null);

  const updateNotes = (nextNotes: any[]) => {
    notesRef.current = nextNotes;
    setNotes(nextNotes);
  };

  const hasSameOrder = (first: any[], second: any[]) =>
    first.length === second.length &&
    first.every((note, index) => note.id === second[index]?.id);

  const captureNotePositions = () => {
    const rects = new Map<number, DOMRect>();
    noteCardRefs.current.forEach((element, noteId) => {
      rects.set(noteId, element.getBoundingClientRect());
    });
    previousNoteRects.current = rects;
  };

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    hoveredTargetIdRef.current = null;
    movedTargetIdRef.current = null;
  };

  useLayoutEffect(() => {
    const oldRects = previousNoteRects.current;
    if (!oldRects) return;
    previousNoteRects.current = null;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    noteCardRefs.current.forEach((element, noteId) => {
      const oldRect = oldRects.get(noteId);
      if (!oldRect) return;

      const newRect = element.getBoundingClientRect();
      const x = oldRect.left - newRect.left;
      const y = oldRect.top - newRect.top;
      if (!x && !y) return;

      element.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.985)` },
          {
            transform: `translate(${-x * 0.025}px, ${-y * 0.025}px) scale(1.01)`,
            offset: 0.82,
          },
          { transform: "translate(0, 0) scale(1)" },
        ],
        { duration: 500, easing: "cubic-bezier(0.42, 0, 0.58, 1)" }
      );
    });
  }, [notes]);

  useEffect(() => {
    // Check if user is authenticated
    const token = localStorage.getItem("token");
    const storedID = localStorage.getItem("userID");
    
    if (!token || !storedID) {
      router.replace("/");
      return;
    }

    const storedName = localStorage.getItem("userName");
    if (storedName) setName(storedName);
    if (storedID) setUserID(storedID);

    if (storedID) {
      fetchNotes(storedID);
      fetchFriends(storedID);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getAuthHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return token ? { Authorization: `Bearer ${token}` } : undefined;
  };

  const fetchNotes = async (storedID: string) => {
    try {
      const res = await axios.get(`/api/notes/user/${storedID}`, { headers: getAuthHeaders() });
      updateNotes(res.data || []);
    } catch (err) {
      console.error("Failed to fetch notes", err);
    }
  };

  const fetchFriends = async (storedID: string) => {
    setLoadingFriends(true);
    setFriends([]);
    try {
      const headers = getAuthHeaders();
      let res = null;
      try {
        res = await axios.get("/api/friends", { headers });
      } catch {
        res = await axios.get(`/api/users/${storedID}/friends`, { headers });
      }
      setFriends(res?.data || []);
    } catch (err) {
      console.error("Failed to fetch friends", err);
    } finally {
      setLoadingFriends(false);
    }
  };

  const handleEdit = (note: any) => {
    router.push(`/editnote/${note.id}`);
  };

  const handleDelete = async (noteId: number) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;
    try {
      await axios.delete(`/api/notes/${noteId}`, { headers: getAuthHeaders() });
      updateNotes(notesRef.current.filter((note) => note.id !== noteId));
    } catch (err) {
      console.error("Delete failed", err);
      alert("Failed to delete note.");
    }
  };

  const moveDraggedNoteOver = (targetNoteId: number) => {
    const sourceNoteId = draggedNoteIdRef.current;
    if (sourceNoteId === null || sourceNoteId === targetNoteId) return false;

    const currentNotes = notesRef.current;
    const sourceIndex = currentNotes.findIndex((note) => note.id === sourceNoteId);
    const targetIndex = currentNotes.findIndex((note) => note.id === targetNoteId);
    if (sourceIndex < 0 || targetIndex < 0) return false;

    const reorderedNotes = [...currentNotes];
    const [movedNote] = reorderedNotes.splice(sourceIndex, 1);
    reorderedNotes.splice(targetIndex, 0, movedNote);
    captureNotePositions();
    updateNotes(reorderedNotes);
    return true;
  };

  const handleNoteDragEnter = (
    event: React.DragEvent<HTMLDivElement>,
    targetNoteId: number
  ) => {
    event.preventDefault();
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }

    const sourceNoteId = draggedNoteIdRef.current;
    if (sourceNoteId === null || sourceNoteId === targetNoteId || savingOrder) return;
    if (hoveredTargetIdRef.current === targetNoteId) return;

    clearHoverTimer();
    hoveredTargetIdRef.current = targetNoteId;
    const delay = Math.max(0, nextMoveAllowedAtRef.current - Date.now());
    hoverTimerRef.current = setTimeout(() => {
      hoverTimerRef.current = null;
      if (
        hoveredTargetIdRef.current !== targetNoteId ||
        draggedNoteIdRef.current === null
      ) {
        return;
      }

      if (moveDraggedNoteOver(targetNoteId)) {
        movedTargetIdRef.current = targetNoteId;
        nextMoveAllowedAtRef.current = Date.now() + 1000;
      }
    }, delay);
  };

  const handleNoteDragLeave = (
    event: React.DragEvent<HTMLDivElement>,
    targetNoteId: number
  ) => {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    if (hoveredTargetIdRef.current === targetNoteId) clearHoverTimer();
  };

  const handleNoteDrop = async (
    event: React.DragEvent<HTMLDivElement>,
    targetNoteId: number
  ) => {
    event.preventDefault();
    const sourceNoteId = draggedNoteIdRef.current;
    const previousNotes = dragStartOrderRef.current;
    if (
      hoveredTargetIdRef.current === targetNoteId &&
      movedTargetIdRef.current !== targetNoteId
    ) {
      moveDraggedNoteOver(targetNoteId);
    }
    clearHoverTimer();
    const reorderedNotes = notesRef.current;
    draggedNoteIdRef.current = null;
    dragStartOrderRef.current = null;
    setDraggingNoteId(null);

    if (
      sourceNoteId === null ||
      !previousNotes ||
      hasSameOrder(previousNotes, reorderedNotes)
    ) {
      return;
    }

    setSavingOrder(true);
    setOrderError(null);

    try {
      await axios.put(
        "/api/notes/reorder",
        { noteIds: reorderedNotes.map((note) => note.id) },
        { headers: getAuthHeaders() }
      );
    } catch (err: any) {
      captureNotePositions();
      updateNotes(previousNotes);
      setOrderError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          "Failed to save note order."
      );
    } finally {
      setSavingOrder(false);
    }
  };

  const handleadd = () => {
    router.push("/addnote");
  };

  const openShareModal = (noteId: number) => {
    setNoteToShare(noteId);
    setShareMsg(null);
    setShareModalOpen(true);
  };

  const closeShareModal = () => {
    setShareModalOpen(false);
    setNoteToShare(null);
    setShareMsg(null);
  };

  const handleShareToFriend = async (friendId: number) => {
    if (!noteToShare) return;
    setSharingInProgress(true);
    setShareMsg(null);
    try {
      await axios.post("/api/share", { noteId: noteToShare, userId: friendId }, { headers: getAuthHeaders() });
      setShareMsg("Note shared successfully.");
    } catch (err: any) {
      console.error("Share failed", err);
      setShareMsg(err?.response?.data?.error || "Failed to share note.");
    } finally {
      setSharingInProgress(false);
    }
  };

  return (
    <div className="min-h-screen p-6 bg-blur-100 border-1-gray-400">
      <div className="fixed top-4 right-4 z-50 flex items-center gap-3 bg-white/30 backdrop-blur-xs rounded px-3 py-2 shadow">
       <button
                onClick={() => router.push("/msc") }
                className="px-10 bg-green-700 text-white py-2 rounded-md"
              >
                play music
              </button>
               <button
          onClick={() => {
            stopPlayback();
            localStorage.removeItem("userName");
            localStorage.removeItem("userID");
            localStorage.removeItem("token");
            router.push("/");
          }}
          className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded"
        >
          Logout
        </button>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Aside / Friends */}
        <aside className="order-2 lg:order-1">
          <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow p-4 border border-white/30 sticky top-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-white">Friends</h3>
              <button
                className="text-sm text-blue-300 hover:underline"
                onClick={() => fetchFriends(userID)}
              >
                Refresh
              </button>
            </div>

            {loadingFriends ? (
              <div className="text-gray-400">Loading friends...</div>
            ) : friends.length === 0 ? (
              <div className="text-gray-400">No friends yet.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {friends.map((f) => (
                  <div key={f.id ?? f._id} className="bg-white/5 p-3 rounded-md">
                    <div className="font-medium text-sm">{f.name ?? f.username ?? f.email}</div>
                    <div className="text-xs text-gray-300">{f.email ?? ""}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4">
              <button
                onClick={() => router.push("/friends") }
                className="w-full bg-green-700 text-white py-2 rounded-md"
              >
                Manage Friends
              </button>
            </div>
          </div>
        </aside>

        {/* Main / Notes */}
        <main className="order-1 lg:order-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <h2 className="text-2xl font-bold text-green-700">Your Notes</h2>
              <button className="text-green-700 font-bold px-4 py-2 rounded hover:bg-green-100 bg-green-200" onClick={handleadd}>
                create new
              </button>
            </div>
          </div>

          {orderError && (
            <p role="alert" className="mb-3 text-sm text-red-600">
              {orderError}
            </p>
          )}
          {savingOrder && (
            <p role="status" className="mb-3 text-sm text-gray-300">
              Saving note order...
            </p>
          )}

          <div className="bg-white/10 backdrop-blur-lg rounded-xl shadow-2xl border border-white/30 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {notes.length === 0 && <div className="text-gray-400">No notes found.</div>}
              {notes.map((note) => (
                <div
                  key={note.id}
                  ref={(element) => {
                    if (element) noteCardRefs.current.set(note.id, element);
                    else noteCardRefs.current.delete(note.id);
                  }}
                  draggable={!savingOrder}
                  onDragStart={(event) => {
                    clearHoverTimer();
                    nextMoveAllowedAtRef.current = 0;
                    const card = event.currentTarget;
                    const bounds = card.getBoundingClientRect();
                    draggedNoteIdRef.current = note.id;
                    dragStartOrderRef.current = notesRef.current;
                    const preview = card.cloneNode(true) as HTMLDivElement;
                    preview.setAttribute("aria-hidden", "true");
                    Object.assign(preview.style, {
                      position: "fixed",
                      left: `${bounds.left}px`,
                      top: `${bounds.top}px`,
                      width: `${bounds.width}px`,
                      height: `${bounds.height}px`,
                      margin: "0",
                      pointerEvents: "none",
                      zIndex: "9999",
                    });
                    document.body.appendChild(preview);
                    event.dataTransfer.setDragImage(
                      preview,
                      event.clientX - bounds.left,
                      event.clientY - bounds.top
                    );
                    requestAnimationFrame(() => preview.remove());
                    setDraggingNoteId(note.id);
                    event.dataTransfer.setData("text/plain", String(note.id));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnter={(event) => handleNoteDragEnter(event, note.id)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDragLeave={(event) => handleNoteDragLeave(event, note.id)}
                  onDrop={(event) => void handleNoteDrop(event, note.id)}
                  onDragEnd={() => {
                    const previousNotes = dragStartOrderRef.current;
                    const currentNotes = notesRef.current;
                    clearHoverTimer();
                    draggedNoteIdRef.current = null;
                    dragStartOrderRef.current = null;
                    setDraggingNoteId(null);
                    if (previousNotes && !hasSameOrder(previousNotes, currentNotes)) {
                      captureNotePositions();
                      updateNotes(previousNotes);
                    }
                  }}
                  className={`liquid-glass-note p-4 ${
                    savingOrder ? "cursor-default" : "cursor-grab active:cursor-grabbing"
                  }`}
                  data-dragging={draggingNoteId === note.id}
                  onPointerMove={(event) => {
                    const bounds = event.currentTarget.getBoundingClientRect();
                    event.currentTarget.style.setProperty(
                      "--glass-x",
                      `${event.clientX - bounds.left}px`
                    );
                    event.currentTarget.style.setProperty(
                      "--glass-y",
                      `${event.clientY - bounds.top}px`
                    );
                    const tiltX =
                      ((event.clientX - bounds.left) / bounds.width - 0.5) * 4;
                    const tiltY =
                      ((event.clientY - bounds.top) / bounds.height - 0.5) * -4;
                    event.currentTarget.style.setProperty("--tilt-x", `${tiltX}deg`);
                    event.currentTarget.style.setProperty("--tilt-y", `${tiltY}deg`);
                  }}
                  onPointerLeave={(event) => {
                    event.currentTarget.style.setProperty("--glass-x", "50%");
                    event.currentTarget.style.setProperty("--glass-y", "0%");
                    event.currentTarget.style.setProperty("--tilt-x", "0deg");
                    event.currentTarget.style.setProperty("--tilt-y", "0deg");
                  }}
                  title="Drag to reorder"
                >
                  <div
                    className={`relative z-10 ${
                      draggingNoteId === note.id ? "invisible" : ""
                    }`}
                  >
                    <div className="font-bold text-lg mb-2">{note.title}</div>
                    <div className="mb-2 text-sm whitespace-pre-wrap">{note.content}</div>
                    <div className="flex gap-2">
                      <button className="bg-green-800 hover:bg-green-700 text-white px-2 py-1 rounded" onClick={() => handleEdit(note)}>
                        Edit
                      </button>
                      <button className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded" onClick={() => handleDelete(note.id)}>
                        Delete
                      </button>
                      <button className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded" onClick={() => openShareModal(note.id)}>
                        Share
                      </button>
                    </div>
                  </div>
                  {draggingNoteId === note.id && (
                    <div
                      aria-hidden="true"
                      className="liquid-glass-placeholder pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-green-200/80 bg-white/10 backdrop-blur-xl backdrop-saturate-150"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {/* Share modal */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-semibold">Share note</h4>
              <button className="text-white" onClick={closeShareModal}>✕</button>
            </div>

            {shareMsg && <div className="mb-3 text-sm text-green-600 bg-green-100 p-2 rounded">{shareMsg}</div>}

            {friends.length === 0 ? (
              <div className="text-gray-400 mb-4">You have no friends to share with.</div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-auto mb-4">
                {friends.map((f) => (
                  <div key={f.id ?? f._id} className="flex items-center justify-between bg-white/5 p-2 rounded">
                    <div>
                      <div className="font-medium text-sm">{f.name ?? f.username ?? f.email}</div>
                      <div className="text-xs text-gray-300">{f.email ?? ""}</div>
                    </div>
                    <div>
                      <button
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                        onClick={() => handleShareToFriend(f.id ?? f._id)}
                        disabled={sharingInProgress}
                      >
                        {sharingInProgress ? "Sharing..." : "Share"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button className="bg-gray-500 text-white px-3 py-1 rounded" onClick={closeShareModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}