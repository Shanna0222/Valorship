import { useEffect, useState } from 'react';
import {
  fetchDrawingRecords,
  type AnswerDrawing,
  type AnswerNote,
  type DrawingArchiveRecord,
} from '../lib/drawings';
import type { Student } from '../lib/types';

/* Parent view of drawings Rhea sent with her answers: thumbnails that
   click to enlarge. Used on Dashboard + Gradebook; the inline gallery
   also shows on practice results. */

export function DrawingGallery({
  drawings,
  studentName,
}: {
  drawings: AnswerDrawing[];
  studentName?: string;
}) {
  const [enlarged, setEnlarged] = useState<AnswerDrawing | null>(null);
  if (drawings.length === 0) return null;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {drawings.map((drawing, i) => (
          <figure key={`${drawing.questionIndex}-${i}`} className="w-44 max-w-full">
            <button
              type="button"
              onClick={() => setEnlarged(drawing)}
              className="block w-full overflow-hidden rounded-2xl border-2 border-gold-200 bg-[#fffdf6] transition hover:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-300"
              aria-label={`Enlarge drawing for question ${drawing.questionIndex + 1}: ${drawing.prompt}`}
            >
              <img
                src={drawing.drawingDataUrl}
                alt={`Drawing sent with answer to: ${drawing.prompt}`}
                className="aspect-[920/540] w-full object-contain"
              />
            </button>
            <figcaption className="mt-1.5 text-[13px] leading-snug text-navy-600">
              <span className="font-bold text-navy-800">
                Q{drawing.questionIndex + 1}
                {drawing.correct !== undefined
                  ? drawing.correct
                    ? ' ✓'
                    : ' — review'
                  : ''}
              </span>{' '}
              {drawing.prompt}
              {drawing.givenAnswer && (
                <span className="block">
                  {studentName ? `${studentName} answered` : 'Answered'}:{' '}
                  <strong>{drawing.givenAnswer}</strong>
                </span>
              )}
              <span className="block font-semibold text-gold-700">Tap to enlarge</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {enlarged && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged drawing"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4"
          onClick={() => setEnlarged(null)}
        >
          <div
            className="max-h-full w-full max-w-3xl overflow-auto rounded-3xl bg-white p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-lg font-semibold text-navy-900">
                Q{enlarged.questionIndex + 1}: {enlarged.prompt}
              </p>
              <button
                type="button"
                onClick={() => setEnlarged(null)}
                className="btn-ghost shrink-0 px-4 py-2"
                autoFocus
              >
                Close ✕
              </button>
            </div>
            {enlarged.givenAnswer && (
              <p className="mt-1 text-[15px] text-navy-600">
                {studentName ? `${studentName} answered` : 'Answered'}:{' '}
                <strong>{enlarged.givenAnswer}</strong>
                {enlarged.correct !== undefined
                  ? enlarged.correct
                    ? ' ✓ correct'
                    : ' — missed, review together'
                  : ''}
              </p>
            )}
            <img
              src={enlarged.drawingDataUrl}
              alt={`Enlarged drawing sent with answer to: ${enlarged.prompt}`}
              className="mt-3 w-full rounded-2xl border border-navy-100 bg-[#fffdf6]"
            />
          </div>
        </div>
      )}
    </>
  );
}

/** Typed notepad pages sent with answers (workbook practice). */
export function NoteGallery({
  notes,
  studentName,
}: {
  notes: AnswerNote[];
  studentName?: string;
}) {
  if (notes.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {notes.map((note, i) => (
        <figure
          key={`${note.questionIndex}-${i}`}
          className="w-72 max-w-full rounded-2xl border-2 border-gold-200 bg-[#fffdf6] p-4"
        >
          <figcaption className="text-[13px] leading-snug text-navy-600">
            <span className="font-bold text-navy-800">
              📝 Q{note.questionIndex + 1}
              {note.correct !== undefined
                ? note.correct
                  ? ' ✓'
                  : ' — review'
                : ''}
            </span>{' '}
            {note.prompt}
            {note.givenAnswer && (
              <span className="block">
                {studentName ? `${studentName} answered` : 'Answered'}:{' '}
                <strong>{note.givenAnswer}</strong>
              </span>
            )}
          </figcaption>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-white/70 px-3 py-2 font-sans text-[17px] leading-relaxed text-navy-900">
            {note.notepadText}
          </pre>
        </figure>
      ))}
    </div>
  );
}

const SOURCE_LABELS: Record<DrawingArchiveRecord['source'], string> = {
  workbook: 'Workbook practice',
  multiplication: 'Multiplication practice',
  'friday-test': 'Friday Test',
};

/** Recent sent drawings for the selected student (Dashboard / Gradebook). */
export default function RecentAnswerDrawings({
  student,
  compact = false,
}: {
  student: Student;
  compact?: boolean;
}) {
  const [records, setRecords] = useState<DrawingArchiveRecord[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRecords(null);
    fetchDrawingRecords(student.id).then((rows) => {
      if (!cancelled) setRecords(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [student.id]);

  const visible = (records ?? []).slice(0, compact ? 3 : 10);

  return (
    <section className="card animate-fade-up mt-6 px-6 py-6 sm:px-8" aria-label="Drawings and notepad work sent with answers">
      <h3 className="section-title">🎨 Drawings & 📝 notepad work {student.first_name} sent with answers</h3>
      <p className="mt-1 text-sm text-navy-500">
        Drawings she sends from the drawing board and typed notepad pages from
        workbook practice show up here — tap any drawing to see it big.
      </p>
      {records === null ? (
        <p className="mt-4 text-[15px] text-navy-600">Checking for sent work…</p>
      ) : visible.length === 0 ? (
        <p className="mt-4 text-[15px] text-navy-600">
          No drawings or notepad pages sent yet. They will appear here after practice.
        </p>
      ) : (
        <div className="mt-5 space-y-6">
          {visible.map((record) => (
            <div key={record.id}>
              <p className="font-semibold text-navy-900">
                {record.title}{' '}
                <span className="pill ml-1 bg-gold-50 text-gold-700 ring-gold-300">
                  {SOURCE_LABELS[record.source]}
                </span>
              </p>
              <p className="mb-2.5 text-[13px] text-navy-500">
                {new Date(record.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}{' '}
                · {record.subject} · {record.drawings.length} drawing
                {record.drawings.length === 1 ? '' : 's'}
              </p>
              <DrawingGallery drawings={record.drawings} studentName={student.first_name} />
              {(record.notes?.length ?? 0) > 0 && (
                <div className="mt-3">
                  <NoteGallery notes={record.notes!} studentName={student.first_name} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
