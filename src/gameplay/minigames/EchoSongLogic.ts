/**
 * Pure deterministic logic for the Waldfreund Echo Song mini-game.
 * Companion chirps 3 short playful Alpine melodies (pitches 0..3).
 * Never punishes mistakes—gently replays the pattern and shows a hint after 1 retry.
 */
export const ECHO_SONG_ROUNDS: readonly (readonly number[])[] = [
  [0, 2, 1],
  [1, 2, 3, 2],
  [0, 2, 3, 2, 0],
];

export type EchoCheckResult =
  | { status: 'continue'; progress: number; total: number }
  | { status: 'round_complete'; nextRound: number }
  | { status: 'all_complete' }
  | { status: 'retry'; round: number; retriesInRound: number };

export class EchoSongLogic {
  public round = 0;
  public inputIndex = 0;
  public retriesInRound = 0;
  public active = false;

  start(): void {
    this.round = 0;
    this.inputIndex = 0;
    this.retriesInRound = 0;
    this.active = true;
  }

  stop(): void {
    this.active = false;
  }

  getCurrentSequence(): readonly number[] {
    return ECHO_SONG_ROUNDS[this.round] ?? ECHO_SONG_ROUNDS[0];
  }

  submit(noteIndex: number): EchoCheckResult {
    const seq = this.getCurrentSequence();
    if (noteIndex !== seq[this.inputIndex]) {
      this.inputIndex = 0;
      this.retriesInRound += 1;
      return {
        status: 'retry',
        round: this.round,
        retriesInRound: this.retriesInRound,
      };
    }

    this.inputIndex += 1;
    if (this.inputIndex >= seq.length) {
      this.round += 1;
      this.inputIndex = 0;
      this.retriesInRound = 0;
      if (this.round >= ECHO_SONG_ROUNDS.length) {
        this.active = false;
        return { status: 'all_complete' };
      }
      return { status: 'round_complete', nextRound: this.round };
    }

    return { status: 'continue', progress: this.inputIndex, total: seq.length };
  }
}
