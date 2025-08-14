import { getConfig } from './config';

type LogArgs = Parameters<typeof console.log>;

function canLogErrors(): boolean {
  try {
    const cfg = getConfig();
    // Default to true if undefined to match config default behavior and tests
    return cfg.authLogErrors !== false;
  } catch {
    // If config fails to load, default to logging to avoid hiding issues
    return true;
  }
}

function canLogInfo(): boolean {
  try {
    const cfg = getConfig();
    return cfg.authDebug || ['info', 'debug'].includes(cfg.authLogLevel);
  } catch {
    return false;
  }
}

function canLogDebug(): boolean {
  try {
    const cfg = getConfig();
    return cfg.authDebug || cfg.authLogLevel === 'debug';
  } catch {
    return false;
  }
}

export const logger = {
  error: (...args: LogArgs) => {
    if (canLogErrors()) {
      console.error(...args);
    }
  },
  warn: (...args: LogArgs) => {
    if (canLogErrors()) {
      console.warn(...args);
    }
  },
  info: (...args: LogArgs) => {
    if (canLogInfo()) {
      console.info(...args);
    }
  },
  debug: (...args: LogArgs) => {
    if (canLogDebug()) {
      // Use console.log to satisfy existing tests that assert on console.log
      console.log(...args);
    }
  },
};
