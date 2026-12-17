import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Delete,
  Globe,
  ImagePlus,
  Minus,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SwitchCamera,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLOCK_REQUIRED_COUNT,
  FrameRingBuffer,
  clampTilt,
  clampZoom,
  stepClockIndex,
  type ClockSeedMode,
} from '../../engine/gen7/clockHelper';
import { useApp } from '../../store/AppContext';
import { ScannerModalShell } from '../common/ScannerModalShell';
import { ClockReticleOverlay } from './ClockReticleOverlay';

interface ClockCameraHelperProps {
  mode: ClockSeedMode;
  isEndReading: boolean;
  offset: number;
  existingCount?: number;
  hasValidSeed: boolean;
  onConfirmSequence: (rawSequence: number[]) => void;
  close: () => void;
}

type HelperPhase = 'starting' | 'live' | 'frozen' | 'fallback' | 'paused';
type ZoomMode = 'hw' | 'mix' | 'dig';

interface RearCameraOption {
  deviceId: string;
  label: string;
}

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  zoom?: { min?: number; max?: number; step?: number };
}

const RING_CAPACITY = 30;
const SAMPLE_INTERVAL_MS = 60;
const RING_FRAME_SIZE = 440;
const FALLBACK_FRAME_SIZE = 512;
const LENS_STORAGE_KEY = 'usum_rng_clock_lens_v1';

interface CapturedFrame {
  src: string;
  ts: number;
}

function readStoredLensId(): string | null {
  try {
    return localStorage.getItem(LENS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredLensId(deviceId: string | null): void {
  try {
    if (deviceId) {
      localStorage.setItem(LENS_STORAGE_KEY, deviceId);
    } else {
      localStorage.removeItem(LENS_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function isFrontCameraLabel(label: string): boolean {
  return /\b(front|user|selfie|facing front)\b/i.test(label);
}

function isRearCameraLabel(label: string): boolean {
  return /\b(back|rear|environment|world)\b/i.test(label);
}

function formatClockIdx(idx: number): string {
  return String(idx).padStart(2, '0');
}

function captureSquareFromVideo(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  digitalZoom: number,
): string | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw <= 0 || vh <= 0) return null;

  if (canvas.width !== RING_FRAME_SIZE || canvas.height !== RING_FRAME_SIZE) {
    canvas.width = RING_FRAME_SIZE;
    canvas.height = RING_FRAME_SIZE;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const baseSide = Math.min(vw, vh);
  const srcSide = Math.max(16, baseSide / Math.max(1, digitalZoom));
  const sx = (vw - srcSide) / 2;
  const sy = (vh - srcSide) / 2;

  ctx.clearRect(0, 0, RING_FRAME_SIZE, RING_FRAME_SIZE);
  ctx.drawImage(video, sx, sy, srcSide, srcSide, 0, 0, RING_FRAME_SIZE, RING_FRAME_SIZE);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function ClockCameraHelper({
  mode,
  isEndReading,
  offset,
  existingCount = 0,
  hasValidSeed,
  onConfirmSequence,
  close,
}: ClockCameraHelperProps) {
  const { lang, isOnline, activeProfile } = useApp();
  const it = lang === 'it';

  const [openedProfile] = useState(() => ({
    id: activeProfile.id,
    game: activeProfile.gameVersion,
  }));
  const sameProfile =
    openedProfile.id === activeProfile.id &&
    openedProfile.game === activeProfile.gameVersion;

  const requiredCount = CLOCK_REQUIRED_COUNT[mode];

  // Persistent session controls across readings
  const [zoom, setZoom] = useState(2.0);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [digitalZoom, setDigitalZoom] = useState(2.0);

  const [phase, setPhase] = useState<HelperPhase>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('dig');
  const [canRefocus, setCanRefocus] = useState(false);
  const [refocusing, setRefocusing] = useState(false);
  const [rearCameras, setRearCameras] = useState<RearCameraOption[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [draftRaw, setDraftRaw] = useState<number[]>([]);
  const [frozenFrames, setFrozenFrames] = useState<CapturedFrame[]>([]);
  const [scrubIndex, setScrubIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [reticleOffset, setReticleOffset] = useState({ x: 0, y: 0 });
  const [centerMode, setCenterMode] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hwZoomRangeRef = useRef<{ min: number; max: number } | null>(null);
  const supportsContinuousFocusRef = useRef(false);
  const supportsSingleShotFocusRef = useRef(false);
  const activeDeviceIdRef = useRef<string | null>(readStoredLensId());
  const refocusTimerRef = useRef<number | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringBufferRef = useRef(new FrameRingBuffer<CapturedFrame>(RING_CAPACITY));
  const sampleTimerRef = useRef<number | null>(null);
  const phaseRef = useRef<HelperPhase>('starting');
  const zoomRef = useRef(zoom);
  const digitalZoomRef = useRef(digitalZoom);
  const mountedRef = useRef(true);
  const cameraAttemptRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    digitalZoomRef.current = digitalZoom;
  }, [digitalZoom]);

  const stopSampling = useCallback(() => {
    if (sampleTimerRef.current !== null) {
      window.clearInterval(sampleTimerRef.current);
      sampleTimerRef.current = null;
    }
  }, []);

  const zeroCaptureCanvas = useCallback(() => {
    if (captureCanvasRef.current) {
      captureCanvasRef.current.width = 0;
      captureCanvasRef.current.height = 0;
      captureCanvasRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    cameraAttemptRef.current += 1;
    stopSampling();
    if (refocusTimerRef.current !== null) {
      window.clearTimeout(refocusTimerRef.current);
      refocusTimerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    hwZoomRangeRef.current = null;
    supportsContinuousFocusRef.current = false;
    supportsSingleShotFocusRef.current = false;
    if (mountedRef.current) {
      setCanRefocus(false);
      setRefocusing(false);
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // ignore
      }
      videoRef.current.srcObject = null;
    }
  }, [stopSampling]);

  const applyZoomToTrack = useCallback(async (targetZoom: number) => {
    const clamped = clampZoom(targetZoom, 1, 4);
    const stream = streamRef.current;
    const range = hwZoomRangeRef.current;
    const track = stream?.getVideoTracks()[0];

    if (track && range && range.max > range.min) {
      const hwTarget = Math.min(range.max, Math.max(range.min, clamped));
      const constraintWithFocus = supportsContinuousFocusRef.current
        ? { zoom: hwTarget, focusMode: 'continuous' }
        : { zoom: hwTarget };
      let appliedHw = false;
      try {
        await track.applyConstraints({
          advanced: [constraintWithFocus],
        } as unknown as MediaTrackConstraints);
        appliedHw = true;
      } catch {
        if (supportsContinuousFocusRef.current) {
          try {
            await track.applyConstraints({
              advanced: [{ zoom: hwTarget }],
            } as unknown as MediaTrackConstraints);
            appliedHw = true;
          } catch {
            // Fallback transparently to pure digital zoom
          }
        }
      }
      if (appliedHw) {
        const residual = clamped / hwTarget;
        if (mountedRef.current) {
          setDigitalZoom(residual);
          setZoomMode(
            residual <= 1.01 ? 'hw' : hwTarget > range.min + 0.01 ? 'mix' : 'dig',
          );
        }
        return;
      }
    }

    if (mountedRef.current) {
      setDigitalZoom(clamped);
      setZoomMode('dig');
    }
  }, []);

  const startSampling = useCallback(() => {
    stopSampling();
    sampleTimerRef.current = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || phaseRef.current !== 'live') return;
      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement('canvas');
      }
      const frame = captureSquareFromVideo(
        video,
        captureCanvasRef.current,
        digitalZoomRef.current,
      );
      if (frame) {
        ringBufferRef.current.push({ src: frame, ts: performance.now() });
      }
    }, SAMPLE_INTERVAL_MS);
  }, [stopSampling]);

  const startCamera = useCallback(
    async (preferredDeviceId?: string) => {
      stopCamera();
      const attemptId = ++cameraAttemptRef.current;
      ringBufferRef.current.clear();
      setCameraError(null);
      setReticleOffset({ x: 0, y: 0 });
      setCenterMode(false);
      setPhase('starting');

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setPhase('fallback');
        setCameraError(
          it
            ? 'Fotocamera live non supportata su questo browser. Usa Apri foto.'
            : 'Live camera not supported here. Use Open photo instead.',
        );
        return;
      }

      const targetId = preferredDeviceId ?? activeDeviceIdRef.current;
      try {
        let stream: MediaStream;
        if (targetId) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: targetId },
                width: { ideal: 1920 },
                height: { ideal: 1080 },
              },
              audio: false,
            });
          } catch {
            writeStoredLensId(null);
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1920 },
                height: { ideal: 1080 },
              },
              audio: false,
            });
          }
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
            audio: false,
          });
        }

        if (!mountedRef.current || cameraAttemptRef.current !== attemptId) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        let currentId: string | null = targetId ?? null;
        if (track) {
          let caps: ExtendedTrackCapabilities | undefined;
          try {
            caps = track.getCapabilities?.() as ExtendedTrackCapabilities | undefined;
          } catch {
            caps = undefined;
          }

          supportsContinuousFocusRef.current = Boolean(
            caps?.focusMode?.includes('continuous'),
          );
          supportsSingleShotFocusRef.current = Boolean(
            caps?.focusMode?.includes('single-shot'),
          );
          setCanRefocus(
            supportsContinuousFocusRef.current || supportsSingleShotFocusRef.current,
          );

          if (supportsContinuousFocusRef.current) {
            try {
              await track.applyConstraints({
                advanced: [{ focusMode: 'continuous' }],
              } as unknown as MediaTrackConstraints);
            } catch {
              // Ignore unsupported continuous focus constraints
            }
          }

          if (
            caps?.zoom &&
            typeof caps.zoom.min === 'number' &&
            typeof caps.zoom.max === 'number' &&
            caps.zoom.max > caps.zoom.min
          ) {
            hwZoomRangeRef.current = { min: caps.zoom.min, max: caps.zoom.max };
          }

          try {
            const devId = track.getSettings?.().deviceId;
            if (devId) currentId = devId;
          } catch {
            // ignore
          }
        }

        activeDeviceIdRef.current = currentId;
        setActiveDeviceId(currentId);

        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices?.();
          if (mountedRef.current && cameraAttemptRef.current === attemptId && allDevices) {
            const videoInputs = allDevices.filter(
              (d) => d.kind === 'videoinput' && Boolean(d.deviceId),
            );
            const labeledRear = videoInputs.filter((d) => isRearCameraLabel(d.label));
            const baseList =
              labeledRear.length > 0
                ? labeledRear
                : videoInputs.filter((d) => !isFrontCameraLabel(d.label));
            const options: RearCameraOption[] = baseList.map((d, i) => ({
              deviceId: d.deviceId,
              label: d.label || `Camera ${i + 1}`,
            }));
            if (currentId && !options.some((o) => o.deviceId === currentId)) {
              options.unshift({ deviceId: currentId, label: track?.label || 'Camera 1' });
            }
            setRearCameras(options);
          }
        } catch {
          // Device enumeration is optional
        }

        if (!mountedRef.current || cameraAttemptRef.current !== attemptId) {
          stopCamera();
          return;
        }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        await applyZoomToTrack(zoomRef.current);
        if (!mountedRef.current || cameraAttemptRef.current !== attemptId) {
          stopCamera();
          return;
        }

        setPhase('live');
        startSampling();
      } catch {
        if (!mountedRef.current || cameraAttemptRef.current !== attemptId) return;
        stopCamera();
        setPhase('fallback');
        setCameraError(
          it
            ? 'Permesso fotocamera negato o non disponibile. Puoi comunque usare Apri foto.'
            : 'Camera permission denied or unavailable. You can still use Open photo.',
        );
      }
    },
    [applyZoomToTrack, it, startSampling, stopCamera],
  );

  useEffect(() => {
    mountedRef.current = true;
    void startCamera();
    return () => {
      mountedRef.current = false;
      stopCamera();
      zeroCaptureCanvas();
      ringBufferRef.current.clear();
    };
  }, [startCamera, stopCamera, zeroCaptureCanvas]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      stopCamera();
      zeroCaptureCanvas();
      if (phaseRef.current === 'live' || phaseRef.current === 'starting') {
        setPhase('paused');
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [stopCamera, zeroCaptureCanvas]);

  const handleZoomChange = (nextZoom: number) => {
    const clamped = clampZoom(nextZoom, 1, 4);
    setZoom(clamped);
    if (phase === 'live') {
      void applyZoomToTrack(clamped);
    }
  };

  const handleRefocus = async () => {
    if (phase !== 'live') return;
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;

    if (refocusTimerRef.current !== null) {
      window.clearTimeout(refocusTimerRef.current);
      refocusTimerRef.current = null;
    }
    setRefocusing(true);

    if (supportsSingleShotFocusRef.current) {
      try {
        await track.applyConstraints({
          advanced: [{ focusMode: 'single-shot' }],
        } as unknown as MediaTrackConstraints);
      } catch {
        // ignore
      }
      refocusTimerRef.current = window.setTimeout(() => {
        refocusTimerRef.current = null;
        if (!mountedRef.current) return;
        void applyZoomToTrack(zoomRef.current);
        setRefocusing(false);
      }, 250);
    } else if (supportsContinuousFocusRef.current) {
      try {
        await track.applyConstraints({
          advanced: [{ focusMode: 'continuous' }],
        } as unknown as MediaTrackConstraints);
      } catch {
        // ignore
      }
      refocusTimerRef.current = window.setTimeout(() => {
        refocusTimerRef.current = null;
        if (mountedRef.current) {
          setRefocusing(false);
        }
      }, 200);
    } else {
      setRefocusing(false);
    }
  };

  const handleCycleLens = () => {
    if (phase !== 'live' || rearCameras.length <= 1) return;
    const idx = rearCameras.findIndex((c) => c.deviceId === activeDeviceId);
    const next = rearCameras[(idx + 1) % rearCameras.length];
    if (next) {
      writeStoredLensId(next.deviceId);
      void startCamera(next.deviceId);
    }
  };

  const nudgeReticle = (dx: number, dy: number) => {
    setReticleOffset((prev) => ({
      x: Math.max(-45, Math.min(45, prev.x + dx)),
      y: Math.max(-45, Math.min(45, prev.y + dy)),
    }));
  };

  const handleFreeze = () => {
    if (phase !== 'live') return;
    const video = videoRef.current;
    if (video && video.readyState >= 2) {
      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement('canvas');
      }
      const latest = captureSquareFromVideo(
        video,
        captureCanvasRef.current,
        digitalZoomRef.current,
      );
      if (latest) {
        ringBufferRef.current.push({ src: latest, ts: performance.now() });
      }
      try {
        video.pause();
      } catch {
        // ignore
      }
    }
    stopSampling();
    const frames = ringBufferRef.current.snapshot();
    if (frames.length === 0) {
      setCameraError(
        it
          ? 'Fotogramma non ancora pronto, riprova tra un istante.'
          : 'Frame not ready yet, try again in a moment.',
      );
      if (video) void video.play().catch(() => {});
      startSampling();
      return;
    }
    setCameraError(null);
    setReticleOffset({ x: 0, y: 0 });
    setCenterMode(false);
    setFrozenFrames(frames);
    setScrubIndex(frames.length - 1);
    setPhase('frozen');
  };

  const resumeLiveOrFallback = useCallback(() => {
    setFrozenFrames([]);
    setScrubIndex(0);
    setReticleOffset({ x: 0, y: 0 });
    setCenterMode(false);
    ringBufferRef.current.clear();
    if (streamRef.current && videoRef.current) {
      setPhase('live');
      void videoRef.current.play().catch(() => {});
      startSampling();
    } else if (phaseRef.current === 'frozen') {
      setPhase('fallback');
    }
  }, [startSampling]);

  const handleAddReading = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
    setConfirmClose(false);
    setDraftRaw((prev) => [...prev, selectedIndex]);
    resumeLiveOrFallback();
  };

  const handleStep = (delta: number) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
    setSelectedIndex((prev) => stepClockIndex(prev, delta));
  };

  const handlePhotoUpload = async (file: File) => {
    cameraAttemptRef.current += 1;
    stopSampling();
    const url = URL.createObjectURL(file);
    let tempCanvas: HTMLCanvasElement | null = null;
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image_load_failed'));
        el.src = url;
      });
      if (!mountedRef.current) return;

      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const baseSide = Math.min(w, h);
      const srcSide = Math.max(16, baseSide / Math.max(1, zoomRef.current));
      const sx = (w - srcSide) / 2;
      const sy = (h - srcSide) / 2;

      tempCanvas = document.createElement('canvas');
      tempCanvas.width = FALLBACK_FRAME_SIZE;
      tempCanvas.height = FALLBACK_FRAME_SIZE;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) throw new Error('canvas_unavailable');
      ctx.drawImage(
        img,
        sx,
        sy,
        srcSide,
        srcSide,
        0,
        0,
        FALLBACK_FRAME_SIZE,
        FALLBACK_FRAME_SIZE,
      );
      const dataUrl = tempCanvas.toDataURL('image/jpeg', 0.85);
      setCameraError(null);
      setReticleOffset({ x: 0, y: 0 });
      setCenterMode(false);
      setFrozenFrames([{ src: dataUrl, ts: performance.now() }]);
      setScrubIndex(0);
      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {
          // ignore
        }
      }
      setPhase('frozen');
    } catch {
      if (mountedRef.current) {
        setCameraError(it ? 'Impossibile aprire la foto.' : 'Unable to open photo.');
      }
    } finally {
      URL.revokeObjectURL(url);
      if (tempCanvas) {
        tempCanvas.width = 0;
        tempCanvas.height = 0;
        tempCanvas = null;
      }
    }
  };

  const totalCount = existingCount + draftRaw.length;
  const canSavePartial =
    sameProfile && draftRaw.length > 0 && totalCount < requiredCount;
  const canConfirm =
    sameProfile &&
    draftRaw.length > 0 &&
    (mode === 'qr'
      ? totalCount >= requiredCount && hasValidSeed
      : totalCount >= requiredCount);

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirmSequence(draftRaw);
    close();
  };

  const handleSavePartial = () => {
    if (!canSavePartial) return;
    onConfirmSequence(draftRaw);
    close();
  };

  const handleRequestClose = () => {
    if (draftRaw.length === 0 || confirmClose) {
      close();
      return;
    }
    setConfirmClose(true);
  };

  const activeFrame = frozenFrames[scrubIndex];
  const activeFrozenSrc = activeFrame?.src ?? '';
  const lastTs = frozenFrames[frozenFrames.length - 1]?.ts ?? 0;
  const deltaSec = activeFrame ? (activeFrame.ts - lastTs) / 1000 : 0;
  const deltaLabel = deltaSec >= -0.005 ? '0.00s' : `${deltaSec.toFixed(2)}s`;
  const hasStream = streamRef.current !== null;
  const subtitle = `${activeProfile.name} · ${
    mode === 'save'
      ? isEndReading
        ? it
          ? `Save (End · offset ${offset} alla conferma)`
          : `Save (End · offset ${offset} on confirm)`
        : it
          ? 'Save (Start)'
          : 'Save (Start)'
      : mode === 'id'
        ? it
          ? 'New Game ID (Start · 9 letture)'
          : 'New Game ID (Start · 9 readings)'
        : it
          ? 'QR Scanner (Start · min 2 letture)'
          : 'QR Scanner (Start · min 2 readings)'
  }`;

  return (
    <ScannerModalShell
      icon={<Camera className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />}
      title={it ? 'Camera lancette' : 'Clock camera'}
      subtitle={subtitle}
      closeLabel={it ? 'Chiudi' : 'Close'}
      onClose={handleRequestClose}
    >

        {confirmClose && draftRaw.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-2 text-xs text-amber-100"
          >
            <p className="font-medium">
              {totalCount < requiredCount
                ? it
                  ? `Hai ${draftRaw.length} letture nella bozza. Vuoi salvarle nella sequenza prima di chiudere?`
                  : `You have ${draftRaw.length} readings in this draft. Save them to the sequence before closing?`
                : it
                  ? `Hai ${draftRaw.length} letture pronte (${totalCount}/${requiredCount}). Vuoi cercare ora o scartare la bozza?`
                  : `You have ${draftRaw.length} readings ready (${totalCount}/${requiredCount}). Look up now or discard draft?`}
            </p>
            <div className="flex items-center gap-2">
              {totalCount < requiredCount ? (
                <button
                  type="button"
                  onClick={handleSavePartial}
                  className="min-h-11 flex-1 px-3 rounded-md bg-[var(--accent)] text-zinc-950 font-bold active:scale-95 transition"
                >
                  {it ? 'Salva nella sequenza' : 'Save to sequence'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={handleConfirm}
                  className="min-h-11 flex-1 px-3 rounded-md bg-sky-400 text-zinc-950 font-bold disabled:opacity-40 active:scale-95 transition"
                >
                  {mode === 'qr'
                    ? it
                      ? 'Cerca frame QR'
                      : 'Search QR frames'
                    : it
                      ? 'Cerca seed online'
                      : 'Look up seed online'}
                </button>
              )}
              <button
                type="button"
                onClick={close}
                className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-zinc-200 font-medium active:scale-95 transition"
              >
                {it ? 'Scarta e chiudi' : 'Discard & close'}
              </button>
            </div>
          </div>
        )}

        {!sameProfile && (
          <p role="alert" className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2 text-xs text-rose-200">
            {it ? 'Profilo cambiato. Riapri la fotocamera.' : 'Profile changed. Reopen the camera.'}
          </p>
        )}

        {cameraError && (
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-200">
            {cameraError}
          </p>
        )}

        <div className="relative mx-auto aspect-square w-full max-w-[340px] overflow-hidden rounded-lg border border-zinc-800 bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${
              phase === 'live' || phase === 'starting' ? 'block' : 'hidden'
            }`}
            style={{
              transform: `scale(${digitalZoom})`,
              transformOrigin: 'center center',
            }}
          />

          {phase === 'frozen' && activeFrozenSrc && (
            <img
              src={activeFrozenSrc}
              alt={it ? 'Fotogramma congelato dell’orologio' : 'Frozen clock frame'}
              className="h-full w-full object-cover select-none"
              draggable={false}
            />
          )}

          {(phase === 'live' || phase === 'frozen') && (
            <ClockReticleOverlay
              selectedIndex={selectedIndex}
              tiltDeg={tiltDeg}
              interactive={phase === 'frozen'}
              onSelectIndex={setSelectedIndex}
              offsetX={phase === 'frozen' ? reticleOffset.x : 0}
              offsetY={phase === 'frozen' ? reticleOffset.y : 0}
              centerMode={phase === 'frozen' && centerMode}
              onMoveCenter={(x, y) => setReticleOffset({ x, y })}
            />
          )}

          {phase === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/80 text-xs text-zinc-300">
              <Camera className="w-6 h-6 text-amber-400 animate-pulse" />
              <span>{it ? 'Avvio fotocamera…' : 'Starting camera…'}</span>
            </div>
          )}

          {phase === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/90 p-4 text-center">
              <p className="text-xs text-zinc-300">
                {it
                  ? 'Fotocamera messa in pausa in background.'
                  : 'Camera paused while in background.'}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="min-h-11 px-4 rounded-md bg-[var(--accent)] text-zinc-950 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
              >
                <Play className="w-4 h-4" />
                <span>{it ? 'Riattiva camera' : 'Resume camera'}</span>
              </button>
            </div>
          )}

          {phase === 'fallback' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/90 p-4 text-center">
              <ImagePlus className="w-7 h-7 text-amber-400" />
              <p className="text-xs text-zinc-300">
                {it
                  ? 'Scatta o seleziona una foto dell’orologio per allineare le 17 tacche.'
                  : 'Take or pick a clock photo to align the 17 ticks.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <label className="min-h-11 px-4 rounded-md bg-[var(--accent)] text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition">
                  <ImagePlus className="w-4 h-4" />
                  <span>{it ? 'Apri foto' : 'Open photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePhotoUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-900 text-xs font-medium text-zinc-200 active:scale-95 transition"
                >
                  {it ? 'Riprova live' : 'Retry live'}
                </button>
              </div>
            </div>
          )}
        </div>

        {phase === 'frozen' && (
          <div className="space-y-2.5 border border-transparent border-t-[var(--border-subtle)] p-2.5">
            {frozenFrames.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={scrubIndex <= 0}
                  onClick={() => setScrubIndex((i) => Math.max(0, i - 1))}
                  aria-label={it ? 'Fotogramma precedente' : 'Previous frame'}
                  className="h-11 w-11 shrink-0 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center disabled:opacity-40 active:scale-95"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={frozenFrames.length - 1}
                  step={1}
                  value={scrubIndex}
                  onChange={(e) => setScrubIndex(Number(e.target.value))}
                  aria-label={it ? 'Scorri fotogrammi recenti' : 'Scrub recent frames'}
                  className="flex-1 accent-amber-400"
                />
                <button
                  type="button"
                  disabled={scrubIndex >= frozenFrames.length - 1}
                  onClick={() => setScrubIndex((i) => Math.min(frozenFrames.length - 1, i + 1))}
                  aria-label={it ? 'Fotogramma successivo' : 'Next frame'}
                  className="h-11 w-11 shrink-0 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center disabled:opacity-40 active:scale-95"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="flex flex-col items-end font-mono text-[10px] leading-tight tabular-nums text-zinc-400 shrink-0 w-11">
                  <span>{scrubIndex + 1}/{frozenFrames.length}</span>
                  <span>{deltaLabel}</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={centerMode}
                onClick={() => setCenterMode((prev) => !prev)}
                className={`min-h-11 flex-1 px-3 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition ${
                  centerMode
                    ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-200'
                }`}
              >
                <Move className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {it
                    ? centerMode
                      ? 'Fatto (centra)'
                      : 'Centra mirino'
                    : centerMode
                      ? 'Done centering'
                      : 'Center reticle'}
                </span>
              </button>
              <button
                type="button"
                disabled={reticleOffset.x === 0 && reticleOffset.y === 0}
                onClick={() => setReticleOffset({ x: 0, y: 0 })}
                title={it ? 'Riporta mirino al centro' : 'Reset reticle center'}
                className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs text-zinc-300 flex items-center gap-1 disabled:opacity-40 active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>0,0</span>
              </button>
            </div>

            {centerMode && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-sky-300 text-center">
                  {it
                    ? 'Trascina da qualsiasi punto o usa le frecce per centrare.'
                    : 'Drag anywhere or use arrows to center.'}
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => nudgeReticle(-2, 0)}
                    aria-label={it ? 'Sposta mirino a sinistra' : 'Nudge reticle left'}
                    className="min-h-11 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeReticle(0, -2)}
                    aria-label={it ? 'Sposta mirino in alto' : 'Nudge reticle up'}
                    className="min-h-11 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeReticle(0, 2)}
                    aria-label={it ? 'Sposta mirino in basso' : 'Nudge reticle down'}
                    className="min-h-11 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeReticle(2, 0)}
                    aria-label={it ? 'Sposta mirino a destra' : 'Nudge reticle right'}
                    className="min-h-11 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL}assets/clocks/Clock_${formatClockIdx(selectedIndex)}.jpg`}
                alt={`Clock ${formatClockIdx(selectedIndex)}`}
                className="h-11 w-11 shrink-0 rounded-full border border-amber-400/50 object-cover bg-zinc-950"
              />
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label={it ? 'Tacca precedente' : 'Previous tick'}
                className="h-12 w-12 shrink-0 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleAddReading}
                className="min-h-12 flex-1 rounded-md bg-[var(--accent)] text-zinc-950 text-sm font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {it
                    ? `Aggiungi ${formatClockIdx(selectedIndex)}`
                    : `Add ${formatClockIdx(selectedIndex)}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label={it ? 'Tacca successiva' : 'Next tick'}
                className="h-12 w-12 shrink-0 rounded-md border border-zinc-700 bg-zinc-950 flex items-center justify-center text-zinc-200 active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={resumeLiveOrFallback}
              className="w-full min-h-11 rounded-md border border-zinc-700 bg-zinc-950 text-xs font-medium text-zinc-300 flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {hasStream
                  ? it
                    ? 'Riprendi live'
                    : 'Resume live'
                  : it
                    ? 'Scarta foto'
                    : 'Discard photo'}
              </span>
            </button>
          </div>
        )}

        {phase === 'live' && (
          <button
            type="button"
            onClick={handleFreeze}
            className="min-h-14 w-full rounded-lg bg-[var(--accent)] text-zinc-950 text-base font-bold flex items-center justify-center gap-2 active:scale-95 transition"
          >
            <Pause className="w-5 h-5" />
            <span>Freeze</span>
          </button>
        )}

        <div className="space-y-2 border border-transparent border-t-[var(--border-subtle)] p-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-zinc-400 font-medium">
              Zoom {zoom.toFixed(1)}×
            </span>
            <input
              type="range"
              min={1}
              max={4}
              step={0.25}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              aria-label="Zoom"
              className="flex-1 accent-amber-400"
            />
            {phase === 'live' && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${
                  zoomMode === 'hw'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : zoomMode === 'mix'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {zoomMode === 'hw' ? 'HW' : zoomMode === 'mix' ? 'Mix' : 'Dig'}
              </span>
            )}
          </div>

          {phase === 'live' && (canRefocus || rearCameras.length > 1) && (
            <div className="flex items-center gap-2">
              {canRefocus && (
                <button
                  type="button"
                  onClick={() => void handleRefocus()}
                  className="min-h-11 flex-1 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Crosshair className={`w-3.5 h-3.5 ${refocusing ? 'animate-pulse text-amber-400' : ''}`} />
                  <span>{it ? 'Fuoco AF' : 'Refocus AF'}</span>
                </button>
              )}
              {rearCameras.length > 1 && (
                <button
                  type="button"
                  onClick={handleCycleLens}
                  className="min-h-11 flex-1 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                  <span>
                    {it ? 'Obiettivo' : 'Lens'}{' '}
                    {Math.max(1, rearCameras.findIndex((c) => c.deviceId === activeDeviceId) + 1)}/
                    {rearCameras.length}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-zinc-400 font-medium">
              {it ? 'Inclin.' : 'Tilt'} {tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}
            </span>
            <input
              type="range"
              min={-15}
              max={15}
              step={1}
              value={tiltDeg}
              onChange={(e) => setTiltDeg(clampTilt(Number(e.target.value)))}
              aria-label={it ? 'Inclinazione mirino' : 'Reticle tilt'}
              className="flex-1 accent-amber-400"
            />
            <button
              type="button"
              onClick={() => setTiltDeg(0)}
              disabled={tiltDeg === 0}
              title={it ? 'Azzera inclinazione' : 'Reset tilt'}
              className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs text-zinc-300 disabled:opacity-40 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>0°</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-zinc-400">
              {it
                ? 'Tocca il quadrante congelato o usa −1 / +1.'
                : 'Tap frozen dial or use −1 / +1.'}
            </span>
            {!(phase === 'frozen' && hasStream) && (
              <label className="min-h-11 px-3 shrink-0 rounded-md border border-zinc-700 bg-zinc-950 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer active:scale-95">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{it ? 'Apri foto' : 'Open photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handlePhotoUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
        </div>

        <div className="space-y-2 border border-transparent border-t-[var(--border-subtle)] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-zinc-300">
                {it ? 'Bozza camera' : 'Camera draft'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-mono text-xs font-bold tabular-nums ${
                  totalCount >= requiredCount
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {totalCount}/{requiredCount}
              </span>
              {existingCount > 0 && (
                <span className="text-[11px] text-zinc-400">
                  {it
                    ? `(${existingCount} + ${draftRaw.length} nuove)`
                    : `(${existingCount} + ${draftRaw.length} new)`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={draftRaw.length === 0}
                onClick={() => {
                  setDraftRaw((prev) => {
                    const next = prev.slice(0, -1);
                    if (next.length === 0) setConfirmClose(false);
                    return next;
                  });
                }}
                className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs text-zinc-200 flex items-center gap-1 disabled:opacity-40"
              >
                <Delete className="w-3.5 h-3.5" />
                <span>{it ? 'Annulla' : 'Undo'}</span>
              </button>
              <button
                type="button"
                disabled={draftRaw.length === 0}
                onClick={() => {
                  setConfirmClose(false);
                  setDraftRaw([]);
                }}
                className="min-h-11 px-3 rounded-md border border-zinc-700 bg-zinc-950 text-xs text-rose-300 flex items-center gap-1 disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{it ? 'Svuota' : 'Clear'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 min-h-7">
            {draftRaw.length === 0 ? (
              <span className="text-xs text-zinc-500 italic">—</span>
            ) : (
              draftRaw.map((val, idx) => (
                <span
                  key={idx}
                  className="shrink-0 inline-flex items-center justify-center h-7 min-w-8 px-2 rounded-lg bg-zinc-800 border border-zinc-700 font-mono text-xs font-bold tabular-nums text-amber-300"
                >
                  {formatClockIdx(val)}
                </span>
              ))
            )}
          </div>
        </div>

        {mode !== 'qr' && !isOnline && (
          <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-200">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              {it
                ? 'Dispositivo offline: la ricerca seed richiede internet alla conferma.'
                : 'Device offline: seed lookup requires internet when confirmed.'}
            </span>
          </div>
        )}

        {mode === 'qr' && !hasValidSeed && (
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-200">
            {it
              ? 'Inserisci prima un Initial Seed hex valido nella pagina Seed per cercare i frame QR.'
              : 'Enter a valid hex Initial Seed on the Seed page first to search QR frames.'}
          </p>
        )}

        {canSavePartial ? (
          <button
            type="button"
            onClick={handleSavePartial}
            className="min-h-12 w-full rounded-md bg-amber-500/15 border border-amber-400/60 text-amber-200 text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {it
                ? `Salva ${draftRaw.length} nella sequenza`
                : `Save ${draftRaw.length} to sequence`}
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="min-h-12 w-full rounded-md bg-sky-400 text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-95 transition"
          >
            {mode === 'qr' ? (
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {mode === 'qr'
                ? it
                  ? 'Cerca frame QR'
                  : 'Search QR frames'
                : it
                  ? 'Cerca seed online'
                  : 'Look up seed online'}
            </span>
          </button>
        )}
    </ScannerModalShell>
  );
}
