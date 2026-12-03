// Ember Ridge GP — skid marks, dust puffs and speed lines: the small
// effects that make speed visible without sound.

export function makeParticles() {
  return {
    skids: [], // {x, y, angle, life} — dark tyre marks, fade slowly.
    dust: [], // {x, y, vx, vy, life, size} — off-track puffs.
    addSkid(x, y, angle) {
      const list = this.skids;
      list.push({ x, y, angle, life: 1 });
      if (list.length > 420) list.splice(0, list.length - 420);
    },
    addDust(x, y, vx, vy) {
      const list = this.dust;
      list.push({ x, y, vx, vy, life: 1, size: 5 + Math.random() * 7 });
      if (list.length > 160) list.splice(0, list.length - 160);
    },
    step(dt) {
      for (let i = this.skids.length - 1; i >= 0; i -= 1) {
        this.skids[i].life -= dt * 0.12;
        if (this.skids[i].life <= 0) this.skids.splice(i, 1);
      }
      for (let i = this.dust.length - 1; i >= 0; i -= 1) {
        const d = this.dust[i];
        d.life -= dt * 1.6;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.life <= 0) this.dust.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const s of this.skids) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = `rgba(15,15,18,${0.4 * s.life})`;
        ctx.fillRect(-9, -2.5, 18, 5);
        ctx.restore();
      }
      for (const d of this.dust) {
        ctx.fillStyle = `rgba(200,180,140,${0.35 * d.life})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * (1.6 - d.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}
