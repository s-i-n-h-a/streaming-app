import { useEffect, useRef, useState } from 'react';

const SAMPLE_INTERVAL_MS = 100;
const SUSTAINED_NOISE_MS = 2000;
const NOISE_RMS_THRESHOLD = 10 ** (-30 / 20);

export function useNoiseCaptionPrompt(session: string | null, enabled: boolean, playing: boolean) {
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState('');
  const prompted = useRef(false);

  useEffect(() => {
    prompted.current = false;
    setPrompt(false);
    setError('');
  }, [session]);

  useEffect(() => {
    if (!session || !enabled) {
      setPrompt(false);
      setError('');
      return;
    }
    if (!playing || prompted.current) return;

    let disposed = false;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      stream = undefined;
      if (context) void context.close().catch(() => {});
      context = undefined;
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
        setError('Microphone access requires a supported browser on localhost or HTTPS.');
        return;
      }
      try {
        const microphone = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: false },
        });
        if (disposed) {
          microphone.getTracks().forEach(track => track.stop());
          return;
        }
        stream = microphone;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        await context.resume();
        if (disposed) return;

        setError('');
        const samples = new Float32Array(analyser.fftSize);
        let noisyFor = 0;
        timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const power = samples.reduce((sum, value) => sum + value * value, 0) / samples.length;
          noisyFor = Math.sqrt(power) >= NOISE_RMS_THRESHOLD ? noisyFor + SAMPLE_INTERVAL_MS : 0;
          if (noisyFor >= SUSTAINED_NOISE_MS) {
            prompted.current = true;
            setPrompt(true);
            stop();
          }
        }, SAMPLE_INTERVAL_MS);
      } catch {
        stop();
        if (!disposed) setError('Microphone access failed. Check your browser permissions and try again.');
      }
    };

    void start();
    return () => { disposed = true; stop(); };
  }, [session, enabled, playing]);

  return { prompt, error, dismiss: () => setPrompt(false) };
}
