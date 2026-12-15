import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  FileText,
  PenTool,
  Plus,
  RotateCcw,
  Trash2,
  X
} from 'lucide-react';
import type { DealReviewNote, ProjectDeal } from '../types/mdc';

interface ClientReviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDeal;
  currentStage: 1 | 2 | 3;
  currentStageLabel: string;
  onUpdateProject: (patch: Partial<ProjectDeal>) => void;
}

const PEN_COLORS = ['#002870', '#FF5539', '#0F172A', '#00B290', '#DC2626'];

export const ClientReviewDrawer: React.FC<ClientReviewDrawerProps> = ({
  isOpen,
  onClose,
  project,
  currentStage,
  currentStageLabel,
  onUpdateProject
}) => {
  const notes: DealReviewNote[] = project.reviewNotes || [];
  const [selectedNoteId, setSelectedNoteId] = useState<string>(notes[0]?.id || '');
  const [penColor, setPenColor] = useState<string>('#002870');
  const [penWidth, setPenWidth] = useState<number>(2.5);
  const [eraserMode, setEraserMode] = useState<boolean>(false);
  const [showSketchPad, setShowSketchPad] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const activeNote = notes.find(n => n.id === selectedNoteId) || notes[0] || null;

  useEffect(() => {
    if (notes.length > 0 && !notes.some(n => n.id === selectedNoteId)) {
      setSelectedNoteId(notes[0].id);
    }
  }, [notes, selectedNoteId]);

  // Render saved sketch onto canvas when switching notes
  useEffect(() => {
    if (!isOpen || !showSketchPad) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (activeNote?.sketchDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = activeNote.sketchDataUrl;
    }
  }, [isOpen, activeNote?.id, showSketchPad]);

  if (!isOpen) return null;

  const persistNotes = (nextNotes: DealReviewNote[]) => {
    onUpdateProject({ reviewNotes: nextNotes });
  };

  const handleCreateNote = () => {
    const newNote: DealReviewNote = {
      id: `note-${Date.now()}`,
      stage: currentStage,
      stageLabel: currentStageLabel,
      title: `Review Note #${notes.length + 1} (${currentStageLabel})`,
      body: '',
      sketchDataUrl: '',
      updatedAt: new Date().toLocaleString()
    };
    const next = [newNote, ...notes];
    persistNotes(next);
    setSelectedNoteId(newNote.id);
  };

  const updateActiveNote = (patch: Partial<DealReviewNote>) => {
    if (!activeNote) return;
    const next = notes.map(n =>
      n.id === activeNote.id
        ? { ...n, ...patch, updatedAt: new Date().toLocaleString() }
        : n
    );
    persistNotes(next);
  };

  const handleDeleteNote = (id: string) => {
    const next = notes.filter(n => n.id !== id);
    persistNotes(next);
    if (selectedNoteId === id) {
      setSelectedNoteId(next[0]?.id || '');
    }
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeNote) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getCanvasPoint(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = eraserMode ? '#FFFFFF' : penColor;
    ctx.lineWidth = eraserMode ? 18 : penWidth * (e.pressure ? Math.max(0.6, e.pressure * 1.6) : 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    if (canvasRef.current && activeNote) {
      updateActiveNote({ sketchDataUrl: canvasRef.current.toDataURL('image/png') });
    }
  };

  const handleClearCanvas = () => {
    if (!canvasRef.current || !activeNote) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    updateActiveNote({ sketchDataUrl: '' });
  };

  const handleExportMarkdown = () => {
    const lines = [
      `# Client Review Notes — ${project.name}`,
      `Client: ${project.client || 'Enterprise'} | Location: ${project.cityQuery}`,
      `Exported: ${new Date().toLocaleString()}`,
      ''
    ];
    notes.forEach((n, idx) => {
      lines.push(`## ${idx + 1}. ${n.title}`);
      lines.push(`*Stage: ${n.stageLabel} | Updated: ${n.updatedAt}*`);
      lines.push('');
      lines.push(n.body || '_(No text notes)_');
      lines.push('');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.name || 'MDC_Deal').replace(/[^a-zA-Z0-9_-]+/g, '_')}_Review_Notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-white text-slate-900 h-full shadow-2xl border-l border-slate-200 flex flex-col text-xs">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider coral-text">
              Client Review Companion • {currentStageLabel}
            </div>
            <div className="text-sm font-black navy-text truncate">
              Notes & Sketch Pad ({notes.length})
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCreateNote}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg coral-bg text-white font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </button>
            {notes.length > 0 && (
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                title="Export all review notes (.md)"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600"
              aria-label="Close review drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Note Selector Pills */}
        {notes.length > 0 && (
          <div className="px-4 py-2 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto bg-slate-50/50">
            {notes.map(n => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedNoteId(n.id)}
                className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap border transition ${
                  activeNote?.id === n.id
                    ? 'navy-bg text-white border-transparent'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {n.title.slice(0, 26)}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!activeNote ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-3">
              <PenTool className="w-7 h-7 coral-text mx-auto" />
              <div className="font-bold text-slate-800 text-sm">
                Capture Live Client Feedback & Stylus Sketches
              </div>
              <p className="text-slate-500">
                Notes and Apple Pencil / touch sketches are saved directly inside this deal JSON, tagged to the active stage ({currentStageLabel}).
              </p>
              <button
                type="button"
                onClick={handleCreateNote}
                className="px-4 py-2 rounded-xl coral-bg text-white font-bold"
              >
                + Start First Review Note
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={e => updateActiveNote({ title: e.target.value })}
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 font-bold text-slate-900 bg-white"
                  placeholder="Note title..."
                />
                <button
                  type="button"
                  onClick={() => handleDeleteNote(activeNote.id)}
                  className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200"
                  title="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-700">
                  Stage: {activeNote.stageLabel}
                </span>
                <span>Updated {activeNote.updatedAt}</span>
              </div>

              {/* Text Notes */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 coral-text" />
                  <span>Client Discussion & Action Items</span>
                </label>
                <textarea
                  rows={5}
                  value={activeNote.body}
                  onChange={e => updateActiveNote({ body: e.target.value })}
                  placeholder="Record client requirements, layout tweaks, redundancy waivers, or commercial action items..."
                  className="w-full border border-slate-300 rounded-xl p-3 bg-white text-slate-800 leading-relaxed"
                />
              </div>

              {/* Collapsible Sketch Canvas */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="px-3 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSketchPad(prev => !prev)}
                    className="font-bold text-slate-800 flex items-center gap-1.5"
                  >
                    <PenTool className="w-3.5 h-3.5 coral-text" />
                    <span>Stylus / Freehand Sketch {showSketchPad ? '▾' : '▸'}</span>
                  </button>

                  {showSketchPad && (
                    <div className="flex items-center gap-1.5">
                      {PEN_COLORS.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setEraserMode(false);
                            setPenColor(c);
                          }}
                          className={`w-4 h-4 rounded-full border ${
                            !eraserMode && penColor === c
                              ? 'ring-2 ring-offset-1 ring-slate-800'
                              : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: c }}
                          title="Pen color"
                        />
                      ))}

                      <select
                        value={penWidth}
                        onChange={e => setPenWidth(Number(e.target.value))}
                        className="border border-slate-300 rounded px-1.5 py-0.5 bg-white text-[10px] font-bold"
                        title="Stroke thickness"
                      >
                        <option value={1.5}>Fine</option>
                        <option value={2.5}>Med</option>
                        <option value={4.5}>Bold</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setEraserMode(prev => !prev)}
                        className={`p-1 rounded border ${
                          eraserMode
                            ? 'navy-bg text-white border-transparent'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                        title="Eraser"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleClearCanvas}
                        className="p-1 rounded border border-slate-300 bg-white hover:bg-red-50 text-slate-700"
                        title="Clear sketch"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {showSketchPad && (
                  <div className="p-2 bg-slate-100">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={380}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      style={{ touchAction: 'none' }}
                      className="w-full h-[230px] bg-white rounded-xl border border-slate-300 cursor-crosshair shadow-inner"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
