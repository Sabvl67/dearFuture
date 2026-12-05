"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ItemPreview } from "@/components/ItemPreview";
import { ProgressBar } from "@/components/ProgressBar";
import { StepFooter } from "@/components/StudioShell";
import { WishingJar } from "@/components/WishingJar";
import { ACCEPT_ATTR, MAX_ITEMS } from "@/lib/images";
import { useStore } from "@/lib/store";

export default function BasketPage() {
  const items = useStore((s) => s.items);
  const thumbs = useStore((s) => s.thumbs);
  const addFiles = useStore((s) => s.addFiles);
  const addNote = useStore((s) => s.addNote);
  const updateItem = useStore((s) => s.updateItem);
  const removeItem = useStore((s) => s.removeItem);
  const moveItem = useStore((s) => s.moveItem);
  const markJarPlayed = useStore((s) => s.markJarPlayed);

  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; note?: string } | null>(null);
  // The wishing jar replaces the progress text on a project's first photo upload only.
  const [jar, setJar] = useState<{ done: number; total: number; finished: boolean } | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Stop the browser from opening a photo if it's dropped outside the drop zone.
  useEffect(() => {
    const prevent = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, []);

  async function handleFiles(list: FileList | null) {
    if (!list || !list.length) return;
    const files = Array.from(list);
    setMessages([]);
    const firstUpload = !useStore.getState().project?.jarPlayedAt;
    if (firstUpload) setJar({ done: 0, total: files.length, finished: false });
    else setProgress({ done: 0, total: files.length });
    let result;
    try {
      result = await addFiles(files, (done, total, note) =>
        firstUpload ? setJar((j) => j && { ...j, done }) : setProgress({ done, total, note }),
      );
    } catch (err) {
      console.error(err);
      result = { added: 0, errors: ["Something went wrong while adding photos. Reload the page and try again."] };
    } finally {
      setProgress(null);
    }
    if (firstUpload) {
      if (result.added) {
        void markJarPlayed();
        setJar((j) => j && { ...j, done: files.length, finished: true });
      } else {
        setJar(null);
      }
    }
    const summary = result.added ? [`Added ${result.added} photo${result.added === 1 ? "" : "s"}.`] : [];
    setMessages([...summary, ...result.errors]);
    if (inputRef.current) inputRef.current.value = "";
  }

  const closeJar = useCallback(() => {
    setJar(null);
    // Hand focus to the new items so keyboard and screen reader users land on what was just added.
    document.getElementById("items-heading")?.focus();
  }, []);

  const busy = progress !== null || jar !== null;

  return (
    <div>
      <h1 className="font-display text-3xl">Your basket</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Drop in your photographs, screenshots, wishes and little ideas. They don&apos;t have to make sense yet.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`card flex min-h-48 flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center ${
            dragging ? "border-accent bg-accent-soft" : ""
          }`}
        >
          <p className="font-display text-xl">
            <span className="hidden sm:inline">Drop photos here</span>
            <span className="sm:hidden">Add your photos</span>
          </p>
          <p className="text-sm text-muted">JPEG, PNG, WebP, GIF or iPhone HEIC. Up to 10 MB each.</p>
          <input
            ref={inputRef}
            id="file-input"
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            className="sr-only"
            onChange={(e) => void handleFiles(e.target.files)}
            disabled={busy}
          />
          <label
            htmlFor="file-input"
            className={`btn btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}
          >
            Choose photos
          </label>
          {progress && (
            <ProgressBar
              done={progress.done}
              total={progress.total}
              label={progress.note ?? `Adding ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`}
            />
          )}
        </div>

        <form
          className="card p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void addNote(note).then(() => setNote(""));
          }}
        >
          <label htmlFor="note" className="label">
            Write a wish or idea
          </label>
          <textarea
            id="note"
            className="input min-h-28"
            value={note}
            maxLength={5000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Learn to make bread. Read more fiction. Visit Lisbon."
          />
          <button type="submit" className="btn mt-3 w-full" disabled={!note.trim()}>
            Add note to basket
          </button>
        </form>
      </div>

      <div aria-live="polite" className="mt-4 space-y-1">
        {messages.map((m, i) => (
          <p key={i} className={`text-sm ${i === 0 && m.startsWith("Added") ? "text-accent-strong" : "text-danger"}`}>
            {m}
          </p>
        ))}
      </div>

      <section className="mt-8" aria-labelledby="items-heading">
        <h2 id="items-heading" tabIndex={-1} className="text-sm font-medium text-muted outline-none">
          {items.length} of {MAX_ITEMS} items
        </h2>
        {items.length === 0 ? (
          <p className="mt-4 text-muted">Nothing here yet. Add a few photos or a note to get started.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item, idx) => (
              <li key={item.id} className="card overflow-hidden" data-testid="basket-item">
                <ItemPreview item={item} thumb={thumbs[item.id]} className="aspect-square w-full" />
                <div className="space-y-2 p-3">
                  {item.kind === "note" ? (
                    <>
                      <label className="sr-only" htmlFor={`text-${item.id}`}>
                        Note text
                      </label>
                      <textarea
                        id={`text-${item.id}`}
                        className="input text-xs"
                        defaultValue={item.text}
                        maxLength={5000}
                        onBlur={(e) =>
                          e.target.value.trim() && void updateItem(item.id, { text: e.target.value.trim() })
                        }
                      />
                    </>
                  ) : (
                    <>
                      <label className="sr-only" htmlFor={`cap-${item.id}`}>
                        Caption for {item.fileName}
                      </label>
                      <input
                        id={`cap-${item.id}`}
                        className="input text-xs"
                        placeholder="Add a caption"
                        defaultValue={item.caption}
                        maxLength={500}
                        onBlur={(e) => void updateItem(item.id, { caption: e.target.value })}
                      />
                    </>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void moveItem(item.id, -1)}
                      disabled={idx === 0}
                      aria-label="Move earlier"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void moveItem(item.id, 1)}
                      disabled={idx === items.length - 1}
                      aria-label="Move later"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger ml-auto"
                      onClick={() => void removeItem(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {jar && <WishingJar total={jar.total} done={jar.done} finished={jar.finished} onClosed={closeJar} />}

      <StepFooter next={{ href: "/themes/", label: "Next: group into themes" }} />
    </div>
  );
}
