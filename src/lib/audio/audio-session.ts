type NavigatorWithAudioSession = Navigator & {
  audioSession?: { type: string };
};

/**
 * Asks the system to treat the page audio as media playback, so iOS keeps it playing with the
 * silent switch on and with the screen locked. Browsers without the Audio Session API get the
 * same behavior by playing a silent media element alongside the Web Audio graph.
 * Must be called from a user gesture.
 * @param silenceUrl URL of a short silent audio file.
 */
export function enablePlaybackAudioSession(silenceUrl: string) {
  const { audioSession } = navigator as NavigatorWithAudioSession;
  if (audioSession) {
    audioSession.type = "playback";
    return;
  }

  const silence = new Audio(silenceUrl);
  silence.loop = true;
  silence.setAttribute("x-webkit-airplay", "deny");
  silence.play().catch((error: unknown) => console.warn("Silent audio could not start", error));
}
