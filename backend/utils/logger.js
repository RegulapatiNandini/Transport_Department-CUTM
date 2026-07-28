// Tiny timestamped console logger with levels and colour. Zero dependencies.
const COLORS = { info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m', ok: '\x1b[32m', dim: '\x1b[90m', reset: '\x1b[0m' };
const ts = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

function line(color, tag, msg) {
  // eslint-disable-next-line no-console
  console.log(`${COLORS.dim}${ts()}${COLORS.reset} ${color}${tag}${COLORS.reset} ${msg}`);
}

module.exports = {
  info: (m) => line(COLORS.info, '[info] ', m),
  ok: (m) => line(COLORS.ok, '[ ok ] ', m),
  warn: (m) => line(COLORS.warn, '[warn] ', m),
  error: (m) => line(COLORS.error, '[fail] ', m),
};
