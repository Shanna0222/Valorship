import { useEffect, useRef, useState } from 'react';

/* ---------------------------------------------------------------------------
   Drawing board / scratch pad for workbook practice.
   Students draw groups and arrays to work out multiplication and division:
   pen + eraser + dot stamp, colors, undo, clear, and a "stamp the groups"
   helper that draws empty group circles to share dots into.
   Works with mouse and touch (pointer events), no dependencies.
--------------------------------------------------------------------------- */

type Tool = 'pen' | 'eraser' | 'dot' | 'stamp';
const DIGITS = ['0','1','2','3','4','5','6','7','8','9'];
const SYMBOLS = ['+','−','×','÷','=','<','>','≤','≥','(',')','.',',','%','$','°','√','π','²','³','⁄'];
const STAMP_SIZES = [{label:'Small',value:36},{label:'Medium',value:56},{label:'Large',value:84}];

const COLORS = [
  { name: 'Navy', value: '#183154' },
  { name: 'Gold', value: '#c58d22' },
  { name: 'Rose', value: '#e11d63' },
  { name: 'Teal', value: '#0f766e' },
  { name: 'Purple', value: '#6d28d9' },
];

const WIDTH = 920;
const HEIGHT = 540;

export default function DrawingBoard({
  suggestedGroups,
  groupHint,
  sendSelected = false,
  showSendButton = true,
  initialDrawing = null,
  onSendSelectedChange,
  onDrawingChange,
}: {
  /** For a ÷ b stamp b circles; for a × b stamp a groups. */
  suggestedGroups?: number;
  groupHint?: string;
  /** True when Rhea tapped "Send drawing with my answer" for this question. */
  sendSelected?: boolean;
  /** False for a plain scratch pad (lesson) with no answer to send with. */
  showSendButton?: boolean;
  /** Previously selected drawing to restore (autosave / refresh). */
  initialDrawing?: string | null;
  onSendSelectedChange?: (selected: boolean, dataUrl: string | null) => void;
  /** Fires with the fresh downscaled PNG whenever the drawing changes
      while selected, so edits after selecting still send. */
  onDrawingChange?: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(COLORS[0].value);
  const [canUndo, setCanUndo] = useState(false);
  const [groupCount, setGroupCount] = useState(suggestedGroups ?? 4);
  const [stamp, setStamp] = useState('7');
  const [stampSize, setStampSize] = useState(56);

  // Keep the stamp count in sync when a new problem suggests one.
  useEffect(() => {
    if (suggestedGroups && suggestedGroups > 0) setGroupCount(suggestedGroups);
  }, [suggestedGroups]);

  // Paint the paper background once.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = 'rgba(24, 49, 84, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 46; x < WIDTH; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 46; y < HEIGHT; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    // Restore a drawing she already chose to send (refresh / reopen board).
    if (initialDrawing) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, WIDTH, HEIGHT);
      img.src = initialDrawing;
    }
    // initialDrawing is read once on mount; parents remount per question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Downscaled JPEG of the board — what travels with the answer.
   * JPEG at 512px is a fraction of the old 640px PNG (grid paper makes
   * PNGs huge); big data URLs in localStorage filled the quota and
   * silently broke answer autosave (Dec 16). Background is opaque, so
   * JPEG loses nothing that matters.
   */
  function exportDrawing(): string | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const out = document.createElement('canvas');
    out.width = 512;
    out.height = Math.round((512 * HEIGHT) / WIDTH);
    const ctx = out.getContext('2d');
    if (!ctx) return canvas.toDataURL('image/jpeg', 0.72);
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/jpeg', 0.72);
  }

  /** After any edit, keep the selected-to-send copy in sync. */
  function publishIfSelected() {
    if (!sendSelected) return;
    const dataUrl = exportDrawing();
    if (dataUrl) onDrawingChange?.(dataUrl);
  }

  function toggleSend() {
    if (sendSelected) {
      onSendSelectedChange?.(false, null);
    } else {
      onSendSelectedChange?.(true, exportDrawing());
    }
  }

  function snapshot() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    undoStackRef.current.push(canvas.toDataURL());
    if (undoStackRef.current.length > 25) undoStackRef.current.shift();
    setCanUndo(true);
  }

  function undo() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const previous = undoStackRef.current.pop();
    if (!canvas || !ctx || !previous) return;
    const img = new Image();
    img.onload = () => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(img, 0, 0);
    };
    img.src = previous;
    setCanUndo(undoStackRef.current.length > 0);
    window.setTimeout(publishIfSelected, 60);
  }

  function clearBoard() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    snapshot();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = 'rgba(24, 49, 84, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 46; x < WIDTH; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 46; y < HEIGHT; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    publishIfSelected();
  }

  /** Stamp empty group circles to share dots into (division helper). */
  function stampGroups() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    snapshot();
    const count = Math.max(1, Math.min(30, groupCount));
    const cols = Math.ceil(Math.sqrt(count * (WIDTH / HEIGHT)));
    const rows = Math.ceil(count / cols);
    const cellW = WIDTH / cols;
    const cellH = HEIGHT / rows;
    const radius = Math.min(cellW, cellH) / 2 - 14;
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < count; i++) {
      const cx = cellW * (i % cols) + cellW / 2;
      const cy = cellH * Math.floor(i / cols) + cellH / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(26, radius), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(211, 161, 61, 0.08)';
      ctx.fill();
      ctx.strokeStyle = '#c58d22';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#855a17';
      ctx.font = 'bold 20px "Public Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, cy - Math.max(26, radius) + 24);
    }
    publishIfSelected();
  }

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  function stampDot(x: number, y: number) {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function stampSymbol(x:number,y:number){
    const ctx=canvasRef.current?.getContext('2d'); if(!ctx) return;
    ctx.globalCompositeOperation='source-over'; ctx.fillStyle=color; ctx.strokeStyle=color;
    if(stamp==='⁄'){ ctx.lineWidth=Math.max(4,stampSize/12); ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x-stampSize*0.7,y); ctx.lineTo(x+stampSize*0.7,y); ctx.stroke(); return; }
    ctx.font=`bold ${stampSize}px "Public Sans", sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(stamp,x,y);
  }
  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    canvasRef.current?.setPointerCapture(event.pointerId);
    snapshot();
    const point = pointFromEvent(event);
    if (tool === 'stamp') { stampSymbol(point.x, point.y); drawingRef.current=false; publishIfSelected(); return; }
    if (tool === 'dot') {
      stampDot(point.x, point.y);
      drawingRef.current = false;
      publishIfSelected();
      return;
    }
    drawingRef.current = true;
    lastPointRef.current = point;
    drawSegment(point, point);
  }

  function drawSegment(from: { x: number; y: number }, to: { x: number; y: number }) {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = 34;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x + 0.01, to.y + 0.01);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !lastPointRef.current) return;
    const point = pointFromEvent(event);
    drawSegment(lastPointRef.current, point);
    lastPointRef.current = point;
  }

  function handlePointerUp() {
    if (drawingRef.current) publishIfSelected();
    drawingRef.current = false;
    lastPointRef.current = null;
  }

  const toolButton = (value: Tool, label: string) => (
    <button
      type="button"
      onClick={() => setTool(value)}
      aria-pressed={tool === value}
      className={`chip-filter min-h-[44px] px-4 ${
        tool === value
          ? 'bg-navy-900 text-white shadow-soft'
          : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="rounded-3xl border border-navy-100 bg-cream-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 font-display text-lg font-semibold text-navy-900">
          Drawing board
        </span>
        {toolButton('pen', '✏️ Pen')}
        {toolButton('dot', '● Dot stamp')}
        {toolButton('eraser', 'Eraser')}
        {toolButton('stamp', `🔢 Numbers & symbols: ${stamp}`)}
        <span className="mx-1 hidden h-6 w-px bg-navy-100 sm:block" aria-hidden="true" />
        <span className="flex items-center gap-1.5" role="group" aria-label="Pen color">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              aria-label={`${c.name} pen`}
              aria-pressed={color === c.value}
              onClick={() => {
                setColor(c.value);
                if (tool === 'eraser') setTool('pen');
              }}
              className={`h-9 w-9 rounded-full ring-2 ring-offset-2 ring-offset-cream-50 transition ${
                color === c.value ? 'ring-gold-500 scale-110' : 'ring-transparent hover:scale-105'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </span>
        <span className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="chip-filter min-h-[44px] border border-navy-200 bg-white px-4 text-navy-700 enabled:hover:border-gold-300 enabled:hover:bg-gold-50 disabled:opacity-45"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={clearBoard}
            className="chip-filter min-h-[44px] border border-rose-200 bg-white px-4 text-rose-700 hover:border-rose-300 hover:bg-rose-50"
          >
            Clear
          </button>
        </span>
      </div>

      {tool==='stamp' && (
      <div className="mt-3.5 rounded-2xl border border-navy-100 bg-white px-4 py-3">
        <p className="text-sm font-bold text-navy-800">Pick a number or symbol, then tap the board to stamp it.</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Numbers">
          {DIGITS.map(d=>(<button key={d} type="button" aria-pressed={stamp===d} onClick={()=>setStamp(d)} className={`min-h-[48px] min-w-[48px] rounded-xl border text-2xl font-extrabold ${stamp===d?'border-gold-500 bg-gold-400 text-navy-950':'border-navy-200 bg-cream-50 text-navy-800'}`}>{d}</button>))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Math symbols">
          {SYMBOLS.map(d=>(<button key={d} type="button" aria-label={d==='⁄'?'Fraction bar':d} aria-pressed={stamp===d} onClick={()=>setStamp(d)} className={`min-h-[48px] min-w-[48px] rounded-xl border text-2xl font-extrabold ${stamp===d?'border-gold-500 bg-gold-400 text-navy-950':'border-navy-200 bg-cream-50 text-navy-800'}`}>{d==='⁄'?'—':d}</button>))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-sm font-bold text-navy-700">Size:</span>
          {STAMP_SIZES.map(z=>(<button key={z.value} type="button" aria-pressed={stampSize===z.value} onClick={()=>setStampSize(z.value)} className={`chip-filter min-h-[40px] px-3 ${stampSize===z.value?'bg-navy-900 text-white':'border border-navy-200 bg-white text-navy-700'}`}>{z.label}</button>))}
          <span className="text-[13px] text-navy-600">Stamps use your pen color. Undo removes the last stamp.</span>
        </div>
      </div>)}
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-gold-200 bg-gold-50 px-4 py-3">
        <span className="text-sm font-bold text-gold-800">Draw the groups:</span>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy-700">
          Groups
          <input
            type="number"
            min={1}
            max={30}
            value={groupCount}
            onChange={(e) => setGroupCount(Number(e.target.value) || 1)}
            inputMode="numeric"
            className="input mt-0 w-20 rounded-full px-3 py-1.5 text-center font-bold"
            aria-label="Number of groups to stamp"
          />
        </label>
        <button type="button" onClick={stampGroups} className="btn-primary btn-sm min-h-[40px] px-4">
          Stamp {Math.max(1, Math.min(30, groupCount))} group circles
        </button>
        <span className="text-[13px] leading-snug text-navy-600">
          {groupHint ??
            'Stamp the circles, then use the dot stamp to share dots equally into each group.'}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label="Drawing board — draw groups and arrays to work out the problem"
        className="mt-3.5 w-full touch-none rounded-3xl border-2 border-navy-100 bg-[#fffdf6] shadow-inner"
        style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
      />
      {showSendButton && (
      <>
      <button
        type="button"
        onClick={toggleSend}
        aria-pressed={sendSelected}
        className={`mt-4 flex min-h-[64px] w-full items-center justify-center gap-2 rounded-3xl border-2 px-6 py-4 text-lg font-extrabold transition focus:outline-none focus:ring-4 focus:ring-gold-300 ${
          sendSelected
            ? 'border-emerald-500 bg-emerald-500 text-white shadow-soft'
            : 'border-gold-500 bg-gold-400 text-navy-950 shadow-gold hover:brightness-105'
        }`}
      >
        {sendSelected
          ? '✓ Drawing will send with my answer'
          : '📤 Send drawing with my answer'}
      </button>
      <p className="mt-2 text-center text-sm font-semibold text-navy-600" aria-live="polite">
        {sendSelected
          ? 'Your parent will see this drawing with your answer. Tap again if you change your mind.'
          : 'Want your parent to see your work? Tap the gold button, then submit your answer.'}
      </p>
      </>
      )}
      <p className="mt-2.5 text-[13px] text-navy-500">
        Tip: for division, stamp the groups first, then share dots one at a time into each
        circle. For multiplication, draw equal groups or an array of dots.
      </p>
    </div>
  );
}
