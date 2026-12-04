"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ProgressBar } from "@/components/ProgressBar";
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

  type Progress = { done: number; total: number; label: string };
  const [pdfProgress, setPdfProgress] = useState<Progress | null>(null);
  const [pdfMsg, setPdfMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupProgress, setBackupProgress] = useState<Progress | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<File | null>(null);
  const [restoreProgress, setRestoreProgress] = useState<Progress | null>(null);
  const [restoreMsg, setRestoreMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const placedCount = board?.slots.filter((s) => s.itemId).length ?? 0;
  const lowRes = board ? lowResolutionItems(board, items) : [];
  const title = project?.title ?? "vision";

  async function makePdf() {
    if (!board) return;
    setPdfMsg(null);
    setPdfProgress({ done: 0, total: 1, label: "Preparing your PDF…" });
    try {
      const { bytes, skipped } = await exportBoardPdf({
        board,
        items,
        getOriginal,
        onProgress: (done, total) =>
          setPdfProgress({ done, total, label: `Adding item ${Math.min(done + 1, total)} of ${total}…` }),
      });
      download(
        new Blob([bytes as BlobPart], { type: "application/pdf" }),
        backupFileName(board.title || title).replace(/\.json$/, ".pdf"),
      );
      setPdfMsg(
        skipped
          ? {
              ok: false,
              text: `PDF downloaded, but ${skipped} item${skipped === 1 ? "" : "s"} couldn't be added and ${skipped === 1 ? "is" : "are"} blank. Try removing and re-adding ${skipped === 1 ? "that photo" : "those photos"}.`,
            }
          : { ok: true, text: "PDF downloaded. Check your downloads folder." },
      );
    } catch (err) {
      console.error(err);
      setPdfMsg({ ok: false, text: "The PDF couldn't be made. Try fewer or smaller photos, or another browser." });
    } finally {
      setPdfProgress(null);
    }
  }

  async function makeBackup() {
    setBackupMsg(null);
    setBackupProgress({ done: 0, total: 1, label: "Packing your project…" });
    try {
      const blob = await exportBackup((done, total) =>
        setBackupProgress({ done, total, label: `Packing photo ${Math.min(done + 1, total)} of ${total}…` }),
      );
      download(blob, backupFileName(title));
      setBackupMsg({
        ok: true,
        text: "Backup downloaded. Keep it somewhere safe, like cloud storage or an email to yourself.",
      });
    } catch (err) {
      console.error(err);
      const quota = err instanceof Error && /memory|allocation|quota/i.test(err.message);
      setBackupMsg({
        ok: false,
        text: quota
          ? "This project is too big for your browser to pack in one go. Try a computer, or remove a few large photos. Your project is unchanged."
          : "The backup couldn't be made. Your project is unchanged.",
      });
    } finally {
      setBackupProgress(null);
    }
  }

  async function confirmRestore() {
    if (!pendingRestore) return;
    setRestoreMsg(null);
    setRestoreProgress({ done: 0, total: 1, label: "Reading backup…" });
    try {
      const { skipped } = await restoreBackup(pendingRestore, (done, total) =>
        setRestoreProgress({ done, total, label: `Restoring photo ${Math.min(done + 1, total)} of ${total}…` }),
      );
      setRestoreMsg(
        skipped
          ? {
              ok: false,
              text: `Backup restored, but ${skipped} photo${skipped === 1 ? " was" : "s were"} damaged and left out.`,
            }
          : { ok: true, text: "Backup restored." },
      );
    } catch (err) {
      if (!(err instanceof BackupError)) console.error(err);
      setRestoreMsg({
        ok: false,
        text:
          err instanceof BackupError
            ? err.message
            : "That backup couldn't be restored. Your current project is unchanged.",
      });
    } finally {
      setRestoreProgress(null);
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
            Your board is empty.{" "}
            <Link href="/board/" className="underline">
              Lay out your board
            </Link>{" "}
            first.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              {placedCount} item{placedCount === 1 ? "" : "s"} on one {board.pageSize === "letter" ? "US Letter" : "A4"}{" "}
              {board.orientation} page.
            </p>
            {lowRes.length > 0 && (
              <p className="mt-2 text-sm text-danger">
                {lowRes.length} photo{lowRes.length === 1 ? " is" : "s are"} low resolution for its size on the page and
                may print blurry.
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary mt-4 w-full sm:w-auto"
              onClick={() => void makePdf()}
              disabled={pdfProgress !== null}
            >
              {pdfProgress ? "Making your PDF…" : "Download PDF"}
            </button>
            {pdfProgress && (
              <div className="mt-3">
                <ProgressBar {...pdfProgress} />
              </div>
            )}
            {pdfMsg && (
              <p
                className={`mt-2 text-sm ${pdfMsg.ok ? "text-accent-strong" : "text-danger"}`}
                role={pdfMsg.ok ? "status" : "alert"}
              >
                {pdfMsg.text}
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
          Your project is saved only in this browser on this device. Clearing browsing data, or the browser freeing up
          space, can erase it. Download a backup file now and then. You can restore it here later, or on another device.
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
        <button
          type="button"
          className="btn btn-primary mt-4 w-full sm:w-auto"
          onClick={() => void makeBackup()}
          disabled={backupProgress !== null || restoreProgress !== null}
        >
          {backupProgress ? "Packing…" : "Download backup file"}
        </button>
        {backupProgress && (
          <div className="mt-3">
            <ProgressBar {...backupProgress} />
          </div>
        )}
        {backupMsg && (
          <p
            className={`mt-2 text-sm ${backupMsg.ok ? "text-accent-strong" : "text-danger"}`}
            role={backupMsg.ok ? "status" : "alert"}
          >
            {backupMsg.text}
          </p>
        )}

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
            <div
              className="mt-3 rounded-md border border-danger p-4"
              role="alertdialog"
              aria-labelledby="restore-confirm"
            >
              <p id="restore-confirm" className="text-sm">
                Replace your current project with <strong>{pendingRestore.name}</strong>? Anything not in that backup
                will be lost.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void confirmRestore()}
                  disabled={restoreProgress !== null}
                >
                  Replace with backup
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={restoreProgress !== null}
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
          {restoreProgress && (
            <div className="mt-3">
              <ProgressBar {...restoreProgress} />
            </div>
          )}
          {restoreMsg && (
            <p
              className={`mt-2 text-sm ${restoreMsg.ok ? "text-accent-strong" : "text-danger"}`}
              role={restoreMsg.ok ? "status" : "alert"}
            >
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
