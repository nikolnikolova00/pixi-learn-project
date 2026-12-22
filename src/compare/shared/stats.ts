export class StatsMeter {
  fps = 0;
  cpuMs = 0;
  drawCalls = 0;

  private frames = 0;
  private elapsed = 0;
  private workAcc = 0;

  frame(dtMs: number, workMs: number, drawCalls: number): void {
    this.frames++;
    this.elapsed += dtMs;
    this.workAcc += workMs;
    this.drawCalls = drawCalls;

    if (this.elapsed >= 500) {
      this.fps = (this.frames * 1000) / this.elapsed;
      this.cpuMs = this.workAcc / this.frames;
      this.frames = 0;
      this.elapsed = 0;
      this.workAcc = 0;
    }
  }
}
