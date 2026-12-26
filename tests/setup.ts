process.env.NODE_ENV = 'test';
process.env.DATA_STORE = process.env.DATA_STORE ?? 'memory';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-slicecraft-0123456789';
process.env.SEED_ON_START = 'false';
process.env.LOG_LEVEL = 'silent';
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;
delete process.env.RAZORPAY_WEBHOOK_SECRET;
