/**
 * Deterministic logic for Tannheim Village's Alpine Christmas Bell Chimes puzzle.
 * 3 rounds of cozy Stille-Nacht-inspired 4-bell harmonies (indices 0..3 -> C5, D5, E5, G5).
 */
export const BELL_ROUNDS: readonly (readonly number[])[] = [
  [0, 2, 3],
  [2, 3, 2, 0],
  [0, 1, 2, 3, 2],
];

export type BellCheckResult =
  | { status: 'continue'; progress: number; total: number }
  | { status: 'round_complete'; nextRound: number }
  | { status: 'all_complete' }
  | { status: 'mistake'; round: number };

export class BellChimesLogic {
  public round = 0;
  public inputIndex = 0;
  public active = false;

  start(): void {
    this.round = 0;
    this.inputIndex = 0;
    this.active = true;
  }

  stop(): void {
    this.active = false;
  }

  getCurrentSequence(): readonly number[] {
    return BELL_ROUNDS[this.round] ?? BELL_ROUNDS[0];
  }

  submit(bellIndex: number): BellCheckResult {
    const seq = this.getCurrentSequence();
    if (bellIndex !== seq[this.inputIndex]) {
      this.inputIndex = 0;
      return { status: 'mistake', round: this.round };
    }
    this.inputIndex++;
    if (this.inputIndex >= seq.length) {
      this.round++;
      this.inputIndex = 0;
      if (this.round >= BELL_ROUNDS.length) {
        this.active = false;
        return { status: 'all_complete' };
      }
      return { status: 'round_complete', nextRound: this.round };
    }
    return { status: 'continue', progress: this.inputIndex, total: seq.length };
  }
}
