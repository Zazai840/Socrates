/**
 * A silent stand-in microphone, for a Student who denied the real one (or has
 * none). With it the session stays a normal voice session: Socrates still
 * speaks his replies to typed lines and Multiple Choice picks, and his speaking state,
 * volume and audio timing keep working (owner decision on #14).
 *
 * The ElevenLabs SDK (1.38) has no option to pass in an input stream; it
 * always calls `navigator.mediaDevices.getUserMedia`. So while the session
 * starts, audio requests get a silent stream instead, and the real function
 * is put back as soon as the start settles. This is the only place that
 * touches `getUserMedia`.
 */

export type SilentStart<T> = {
  result: T;
  /** Stop the silent audio. Call when the session ends; safe to call twice. */
  close: () => void;
};

/**
 * Run `start` (the SDK's session start) with a silent microphone. If `start`
 * fails, the silent audio is stopped and the error is rethrown.
 */
export async function withSilentMicrophone<T>(start: () => Promise<T>): Promise<SilentStart<T>> {
  const context = new AudioContext();
  // A zero signal into a stream destination: a live audio track of silence.
  const zero = context.createConstantSource();
  zero.offset.value = 0;
  const destination = context.createMediaStreamDestination();
  zero.connect(destination);
  zero.start();
  void context.resume().catch(() => {});

  const streams: MediaStream[] = [];
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    for (const stream of streams) for (const track of stream.getTracks()) track.stop();
    zero.stop();
    void context.close().catch(() => {});
  };

  const mediaDevices = navigator.mediaDevices;
  const real = mediaDevices.getUserMedia;
  mediaDevices.getUserMedia = async (constraints) => {
    if (!constraints?.audio) return real.call(mediaDevices, constraints);
    // A fresh stream per request: the SDK stops the tracks it no longer needs.
    const stream = new MediaStream(destination.stream.getAudioTracks().map((t) => t.clone()));
    streams.push(stream);
    return stream;
  };
  try {
    return { result: await start(), close };
  } catch (error) {
    close();
    throw error;
  } finally {
    mediaDevices.getUserMedia = real;
  }
}
