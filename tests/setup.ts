process.env.NODE_ENV = 'test';
process.env.DATA_STORE = process.env.DATA_STORE ?? 'memory';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-slicecraft-0123456789';
process.env.SEED_ON_START = 'false';
process.env.LOG_LEVEL = 'silent';
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;
delete process.env.RAZORPAY_WEBHOOK_SECRET;

// jsdom ships no canvas backend, so every 2D/WebGL probe would emit a jsdom
// "Not implemented" error to stderr. Return null explicitly instead: components
// must cope with a missing context (see canUseConfetti and useWebGL), and the
// confetti/3D behaviour they guard is covered by dedicated tests.
if (typeof window !== 'undefined' && typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
}
