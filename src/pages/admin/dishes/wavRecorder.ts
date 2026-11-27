/**
 * Records the microphone as a WAV file, in every browser.
 *
 * Why not MediaRecorder: most browsers record WebM / Ogg, which the API refuses because iPhones can't play them.
 * WAV plays everywhere, so the samples are captured with the Web Audio API and written into a WAV file here:
 * mono, 16-bit, 22 050 Hz (about 44 KB a second, so 10 seconds is well under the API's 2 MB).
 */

const TARGET_RATE = 22_050

/** A recording in progress. */
export interface WavRecording {
  /** Stops and returns the WAV file (null when nothing was captured). */
  stop: () => Promise<File | null>
  /** Stops and throws the recording away. */
  cancel: () => void
}

/**
 * Starts recording (the browser asks for the microphone the first time).
 * @throws When the microphone isn't allowed or there is none.
 */
export async function startWavRecording(fileName: string): Promise<WavRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } })
  const context = new AudioContext()
  const source = context.createMediaStreamSource(stream)
  // ScriptProcessor is old but works everywhere without an extra module file (AudioWorklet needs one)
  const processor = context.createScriptProcessor(4096, 1, 1)
  const chunks: Float32Array[] = []

  processor.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  source.connect(processor)
  processor.connect(context.destination)

  const release = () => {
    processor.disconnect()
    source.disconnect()
    stream.getTracks().forEach((t) => t.stop())
    void context.close()
  }

  return {
    stop: async () => {
      release()
      const samples = join(chunks)
      if (samples.length === 0) return null
      const wav = toWav(downsample(samples, context.sampleRate, TARGET_RATE), TARGET_RATE)
      return new File([wav], fileName, { type: 'audio/wav' })
    },
    cancel: release,
  }
}

function join(chunks: Float32Array[]): Float32Array {
  const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0))
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.length
  }
  return all
}

/** Averages neighbouring samples down to the target rate (good enough for a voice). */
function downsample(samples: Float32Array, from: number, to: number): Float32Array {
  if (to >= from) return samples
  const ratio = from / to
  const out = new Float32Array(Math.floor(samples.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += samples[j]
    out[i] = sum / Math.max(1, end - start)
  }
  return out
}

/** A 16-bit mono PCM WAV file. */
function toWav(samples: Float32Array, rate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const text = (at: number, s: string) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)))

  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)          // size of the fmt chunk
  view.setUint16(20, 1, true)           // PCM
  view.setUint16(22, 1, true)           // mono
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)    // bytes per second
  view.setUint16(32, 2, true)           // bytes per sample
  view.setUint16(34, 16, true)          // bits per sample
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  samples.forEach((s, i) => {
    const clamped = Math.max(-1, Math.min(1, s))
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
  })
  return buffer
}
