(function () {
  const focus = 128;
  const lockMs = 220;
  const targetRadius = 92;
  const sweepDistance = 154;
  const sweepDurationMs = 5600;
  const arrowFlightMs = 240;

  function quantize(value) {
    return Math.round(Math.max(0, Math.min(1, value)) * 255);
  }

  function aim(trigger, steadyMs) {
    return {
      x: 0,
      y: (focus - trigger) * 1.45,
      locked: trigger === focus && steadyMs >= lockMs
    };
  }

  function targetOffset(elapsedMs) {
    return sweepDistance * Math.sin(elapsedMs * 2 * Math.PI / sweepDurationMs);
  }

  function score(aimPoint, targetX = 0) {
    const distance = Math.hypot(aimPoint.x - targetX, aimPoint.y);
    if (distance > targetRadius) return 0;
    if (aimPoint.locked && distance <= 18) return 10;
    return Math.min(9, 10 - Math.floor(distance / 10));
  }

  window.Trigger128 = {focus, lockMs, targetRadius, arrowFlightMs, quantize, aim, targetOffset, score};
})();
