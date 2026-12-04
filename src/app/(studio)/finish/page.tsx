"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { StepFooter } from "@/components/StudioShell";
import { BackupError, backupFileName } from "@/lib/backup";
import { exportBoardPdf, lowResolutionItems } from "@/lib/pdf";
import { useStore } from "@/lib/store";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function FinishPage() {
  const project = useStore((s) => s.project);
  const items = useStore((s) => s.items);
  const board = useStore((s) => s.board);
  const getOriginal = useStore((s) => s.getOriginal);
  const exportBackup = useStore((s) => s.exportBackup);
  const restoreBackup = useStore((s) => s.restoreBackup);
  const startOver = useStore((s) => s.startOver);
  const updateProject = useStore((s) => s.updateProject);

  const [pdfState, setPdfState] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [backupState, setBackupState] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<File | null>(null);
  const [restoreMsg, setRestoreMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const placedCount = board?.slots.filter((s) => s.itemId).length ?? 0;
  const lowRes = board ? lowResolutionItems(board, items) : [];
  const title = project?.title ?? "vision";

  async function makePdf() {
    if (!board) return;
    setPdfError(null);
    setPdfState("Preparing…");
    try {
      const bytes = await exportBoardPdf({
        board,
        items,
        getOriginal,
        onProgress: (done, total) => setPdfState(`Adding item ${Math.min(done + 1, total)} of ${total}…`),
      });
      download(new Blob([bytes as BlobPart], { type: "application/pdf" }), backupFileName(board.title || title).replace(/\.json$/, ".pdf"));
      setPdfState(null);
    } catch (err) {
      console.error(err);
      setPdfState(null);
      setPdfError("The PDF couldn't be made. Try fewer or smaller photos, or another browser.");
    }
  }

  async function makeBackup() {
    setBackupState("Packing your project…");
    try {
      download(await exportBackup(), backupFileName(title));
      setBackupState("Backup downloaded. Keep it somewhere safe, like cloud storage or email to yourself.");
    } catch (err) {
      console.error(err);
      setBackupState("The backup couldn't be made. Your project is unchanged.");
    }
  }

  async function confirmRestore() {
    if (!pendingRestore) return;
    setRestoreMsg({ ok: true, text: "Restoring…" });
    try {
      await restoreBackup(pendingRestore);
      setRestoreMsg({ ok: true, text: "Backup restored." });
    } catch (err) {
      if (!(err instanceof BackupError)) console.error(err);
      setRestoreMsg({
        ok: false,
        text: err instanceof BackupError ? err.message : "That backup couldn't be restored. Your current project is unchanged.",
      });
    } finally {
      setPendingRestore(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl">Download</h1>

      <section className="card mt-6 p-6" aria-labelledby="pdf-heading">
        <h2 id="pdf-heading" className="font-serif text-xl">
          Printable PDF
        </h2>
        {!board || placedCount === 0 ? (
          <p className="mt-2 text-muted">
            Your board is empty. <Link href="/board/" className="underline">Lay out your board</Link> first.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              {placedCount} item{placedCount === 1 ? "" : "s"} on one {board.pageSize === "letter" ? "US Letter" : "A4"} {board.orientation} page.
            </p>
            {lowRes.length > 0 && (
              <p className="mt-2 text-sm text-danger">
                {lowRes.length} photo{lowRes.length === 1 ? " is" : "s are"} low resolution for its size on the page and may print blurry.
              </p>
            )}
            <button type="button" className="btn btn-primary mt-4" onClick={() => void makePdf()} disabled={pdfState !== null}>
              Download PDF
            </button>
            <p className="mt-2 text-sm text-muted" role="status">
              {pdfState}
            </p>
            {pdfError && (
              <p className="mt-2 text-sm text-danger" role="alert">
                {pdfError}
              </p>
            )}
          </>
        )}
      </section>

      <section className="card mt-6 p-6" aria-labelledby="backup-heading">
        <h2 id="backup-heading" className="font-serif text-xl">
          Back up your project
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Your project is saved only in this browser on this device. Clearing browsing data, or the browser freeing up space, can erase it. Download a
          backup file now and then. You can restore it here later, or on another device.
        </p>
        <div className="mt-4">
          <label htmlFor="project-title" className="label">
            Project name
          </label>
          <input
            id="project-title"
            className="input max-w-sm"
            defaultValue={project?.title}
            key={project?.id}
            maxLength={120}
            onBlur={(e) => e.target.value.trim() && void updateProject({ title: e.target.value.trim() })}
          />
        </div>
        <button type="button" className="btn btn-primary mt-4" onClick={() => void makeBackup()} disabled={backupState === "Packing your project…"}>
          Download backup file
        </button>
        <p className="mt-2 text-sm text-muted" role="status">
          {backupState}
        </p>

        <div className="mt-6 border-t border-line pt-6">
          <h3 className="font-medium">Restore from a backup</h3>
          <p className="mt-1 text-sm text-muted">This replaces the project currently in this browser.</p>
          <input
            ref={fileRef}
            id="restore-input"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              setRestoreMsg(null);
              setPendingRestore(e.target.files?.[0] ?? null);
            }}
          />
          <label htmlFor="restore-input" className="btn mt-3 cursor-pointer">
            Choose backup file
          </label>
          {pendingRestore && (
            <div className="mt-3 rounded-md border border-danger p-4" role="alertdialog" aria-labelledby="restore-confirm">
              <p id="restore-confirm" className="text-sm">
                Replace your current project with <strong>{pendingRestore.name}</strong>? Anything not in that backup will be lost.
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-danger" onClick={() => void confirmRestore()}>
                  Replace with backup
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPendingRestore(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  Keep current project
                </button>
              </div>
            </div>
          )}
          {restoreMsg && (
            <p className={`mt-2 text-sm ${restoreMsg.ok ? "text-accent-strong" : "text-danger"}`} role="status">
              {restoreMsg.text}
            </p>
          )}
        </div>
      </section>

      <section className="mt-6 p-6" aria-labelledby="reset-heading">
        <h2 id="reset-heading" className="font-medium">
          Start over
        </h2>
        <p className="mt-1 text-sm text-muted">Deletes every photo, note, theme and board from this browser.</p>
        {confirmReset ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setConfirmReset(false);
                setResetMsg("Deleting…");
                startOver()
                  .then(() => setResetMsg("Project deleted. You're starting fresh."))
                  .catch(() => setResetMsg("Something went wrong while deleting. Reload the page and try again."));
              }}
            >
              Yes, delete everything
            </button>
            <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-danger mt-3" onClick={() => setConfirmReset(true)}>
            Delete this project
          </button>
        )}
        <p className="mt-2 text-sm text-muted" role="status">
          {resetMsg}
        </p>
      </section>

      <StepFooter back={{ href: "/board/", label: "Back to board" }} />
    </div>
  );
}
