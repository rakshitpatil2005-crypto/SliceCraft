type Level = 'info' | 'warn' | 'error' | 'debug';

const enabled = (level: Level): boolean => {
  if (process.env.NODE_ENV === 'test') return level === 'error';
  if (process.env.LOG_LEVEL === 'silent') return false;
  if (process.env.LOG_LEVEL === 'debug') return true;
  return level !== 'debug';
};

const write = (level: Level, message: string, meta?: unknown) => {
  if (!enabled(level)) return;
  const line = {
    level,
    at: new Date().toISOString(),
    message,
    ...(meta !== undefined ? { meta } : {}),
  };
  const text = JSON.stringify(line);
  if (level === 'error') console.error(text);
  else if (level === 'warn') console.warn(text);
  else console.log(text);
};

export const logger = {
  info: (message: string, meta?: unknown) => write('info', message, meta),
  warn: (message: string, meta?: unknown) => write('warn', message, meta),
  error: (message: string, meta?: unknown) => write('error', message, meta),
  debug: (message: string, meta?: unknown) => write('debug', message, meta),
};
