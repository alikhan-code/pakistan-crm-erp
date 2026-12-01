// Pakistan CRM & ERP — Electron shell
// Starts the local server (Express + SQLite) and opens it in a desktop window.
// Data is stored in the OS user-data folder, so it survives app updates/reinstalls.
//
// v1.0.1 fix: the old version quit SILENTLY when the server failed to start,
// so on the user's PC "install works but nothing opens". This version added:
//  - a "Starting..." splash window, server.log, port fallback 8080..8089,
//    and a visible error dialog instead of a silent quit.
// v1.0.3 fix (ROOT CAUSE — from the user's real server.log): the server
// crashed on require('express') with "Cannot find module
// 'call-bind-apply-helpers'" — a transitive dep of dunder-proto (via
// get-proto → get-intrinsic → side-channel → qs → body-parser → express).
// The top-level copy existed in node_modules locally but was MISSING from the
// packaged app.asar (only a nested copy under call-bind/ was packed, which
// Node's resolution never sees from dunder-proto). v1.0.2's fail-fast dialog
// showed code=1, and v1.0.1's code=0 exits were almost certainly the same
// missing module, hidden because v1.0.1 captured no server output.
// Fix: call-bind-apply-helpers is now an EXPLICIT direct dependency, and the
// build is verified by extracting the asar and booting the server from it.
// Safety net (kept): if the utility child ever fails, the server starts
// IN-PROCESS automatically and the app opens anyway — a fatal dialog only
// appears if BOTH the child AND the in-process server fail.
const { app, BrowserWindow, dialog, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');

let serverProc = null;
let serverInProcess = false;
let inProcessAttempted = false;
let mainWindow = null;
let splashWindow = null;
let quitting = false;
let logPath = '';

// Synchronous append: the log must be on disk even if the process is killed
// (a buffered stream can lose the last lines — exactly the lines that matter).
function logLine(msg) {
  if (!logPath) return;
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try { fs.appendFileSync(logPath, line); } catch (e) { /* log file unavailable */ }
}

function basePort() {
  const p = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;
  return Number.isFinite(p) && p > 0 ? p : 8080;
}

// Probe whether a TCP port is free (server binds loopback, so probe the same way).
function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

async function findFreePort() {
  const start = basePort();
  for (let port = start; port <= start + 9; port++) {
    // eslint-disable-next-line no-await-in-loop
    if (await isPortFree(port)) return port;
    logLine(`Port ${port} is busy, trying next...`);
  }
  return null;
}

// Poll until the server answers. Rejects IMMEDIATELY (instead of waiting the
// full 30s) if the server process already died — v1.0.1 waited the whole
// timeout even when the child had exited after 5 seconds.
function waitForServer(port, isDead, tries = 60) {
  const http = require('http');
  return new Promise((resolve, reject) => {
    let done = false;
    const attempt = () => {
      if (isDead()) {
        if (done) return;
        done = true;
        return reject(new Error('Server process exited before it could answer'));
      }
      http.get({ host: '127.0.0.1', port, path: '/api/business-types', timeout: 2000 }, (res) => {
        if (done) return;
        if (res.statusCode === 200) { done = true; return resolve(); }
        retry();
      }).on('error', retry);
    };
    const retry = () => {
      if (done) return;
      if (--tries <= 0) { done = true; return reject(new Error('Server did not answer within 30 seconds')); }
      setTimeout(attempt, 500);
    };
    attempt();
  });
}

function showStartupError(reason) {
  const msg =
    `Pakistan CRM & ERP could not start.\n\nReason: ${reason}\n\n` +
    `A detailed log was saved here:\n${logPath}\n\n` +
    `Common fixes:\n` +
    `• Close any other copy of the app (check Task Manager for "Pakistan CRM & ERP")\n` +
    `• If your antivirus blocked the app, allow it and try again\n` +
    `• Send the log file above to support so the exact error can be fixed`;
  try {
    dialog.showErrorBox('Pakistan CRM & ERP did not start', msg);
  } catch (e) {
    // Last resort: if no dialog can be shown, at least leave the reason in the log.
    logLine(`ERROR DIALOG FAILED: ${e.message}`);
  }
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 250,
    resizable: false,
    minimizable: false,
    maximizable: false,
    frame: true,
    title: 'Pakistan CRM & ERP',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.on('closed', () => { splashWindow = null; });
}

function closeSplash() {
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
}

// In-process server (v1.0.2 safety net, v1.0.3 automatic fallback): run the
// server inside this (main) process. Used when the utility child cannot be
// forked at all, or when it exits / never answers — the app then opens
// anyway instead of showing a fatal dialog. Server console output is
// mirrored to server.log so a crash here is diagnosable too. Only attempted
// once per launch (a failed require() must not be retried — Node may return
// the half-loaded module from cache on a second require).
function startServerInProcess(serverPath, port, dataDir, reason) {
  if (inProcessAttempted) throw new Error('In-process server already attempted this launch');
  inProcessAttempted = true;
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { try { fs.appendFileSync(logPath, `${a.join(' ')}\n`); } catch (e) { /* ignore */ } origLog(...a); };
  console.error = (...a) => { try { fs.appendFileSync(logPath, `${a.join(' ')}\n`); } catch (e) { /* ignore */ } origErr(...a); };
  process.env.PORT = String(port);
  process.env.PAKCRM_DATA_DIR = dataDir;
  require(serverPath);
  serverInProcess = true;
  logLine(`Server running in-process (fallback: ${reason})`);
}

async function createWindow() {
  const userData = app.getPath('userData');
  try { fs.mkdirSync(userData, { recursive: true }); } catch (e) { /* continue; dialog will report */ }
  logPath = path.join(userData, 'server.log');
  logLine('=== Pakistan CRM & ERP starting (v1.0.3) ===');

  createSplash();

  // 1. Find a free port (8080..8089).
  const port = await findFreePort();
  if (port === null) {
    const reason = `All ports ${basePort()}-${basePort() + 9} are busy. Close the program using those ports and try again.`;
    logLine(`FATAL: ${reason}`);
    closeSplash();
    showStartupError(reason);
    quitting = true;
    app.quit();
    return;
  }
  if (port !== basePort()) logLine(`Preferred port ${basePort()} busy — using port ${port} instead.`);
  logLine(`Using port ${port}`);

  // 2. Start the server as a lightweight Node utility process — NOT a second
  // full Electron/Chromium process (v1.0.1's approach died on Windows during
  // Chromium startup, before the server script ever ran). Its output goes to
  // the log file so a crash is diagnosable.
  const serverPath = path.join(__dirname, '..', 'server', 'index.js');
  const dataDir = path.join(userData, 'data');
  let serverError = '';
  let serverExitedEarly = false;
  let serverExitInfo = '';
  // Once the in-process fallback has taken over, the utility child's state no
  // longer matters — isDead() must not report the server dead.
  const isDead = () => serverExitedEarly && !serverInProcess;
  const appendToLog = (chunk) => { try { fs.appendFileSync(logPath, chunk); } catch (e) { /* ignore */ } };
  try {
    serverProc = utilityProcess.fork(serverPath, [], {
      stdio: 'pipe',
      env: { ...process.env, PORT: String(port), PAKCRM_DATA_DIR: dataDir },
      serviceName: 'pakistan-crm-erp-server',
    });
  } catch (err) {
    serverError = `Could not start the server process: ${err.message}`;
    logLine(`FATAL utilityProcess.fork failed: ${err.message} — falling back to in-process server`);
    try {
      startServerInProcess(serverPath, port, dataDir, 'utilityProcess.fork threw');
    } catch (err2) {
      serverError = `Server failed to start in-process too: ${err2.message}`;
      logLine(`FATAL in-process server failed: ${err2.stack || err2.message}`);
    }
  }
  if (serverProc) {
    if (serverProc.stdout) serverProc.stdout.on('data', appendToLog);
    if (serverProc.stderr) serverProc.stderr.on('data', appendToLog);
    serverProc.on('spawn', () => logLine(`Server process started (pid ${serverProc.pid}, utility process)`));
    serverProc.on('exit', (code, signal) => {
      serverExitInfo = `code=${code}, signal=${signal}`;
      logLine(`Server process exited (${serverExitInfo})`);
      if (serverInProcess) {
        // The in-process fallback already took over — the child's exit is
        // expected (we may have killed it) and must not kill the app.
        return;
      }
      if (!quitting && mainWindow) {
        // Server died after the window opened — tell the user instead of a blank window.
        showStartupError(`The internal server stopped unexpectedly (${serverExitInfo}). See the log file.`);
        quitting = true;
        app.quit();
      } else if (!quitting) {
        serverExitedEarly = true;
      }
    });
    serverProc.on('error', (err) => {
      serverError = `Could not launch the server process: ${err.message}`;
      logLine(`FATAL server process error: ${err.message}`);
    });
  }

  // 3. Wait for the server to answer. If the utility child died or never
  // answered, AUTOMATICALLY fall back to the in-process server and open the
  // app anyway — a child-process failure must never be fatal when the
  // in-process server can run. The error dialog appears ONLY if BOTH the
  // child AND the in-process server fail.
  let serverUp = false;
  let lastError = null;
  try {
    await waitForServer(port, isDead);
    serverUp = true;
  } catch (e) {
    lastError = e;
    logLine(`Utility server did not come up (${e.message}${serverExitInfo ? ` (${serverExitInfo})` : ''}) — trying in-process fallback`);
  }
  if (!serverUp && !serverInProcess) {
    // Kill a stuck-but-alive child first so the port is free for in-process.
    if (serverProc && !serverExitedEarly) {
      try { serverProc.kill(); } catch (err) { /* ignore */ }
      await new Promise((r) => setTimeout(r, 800));
    }
    try {
      startServerInProcess(serverPath, port, dataDir, `utility child failed (${lastError ? lastError.message : 'no answer'}${serverExitInfo ? `, ${serverExitInfo}` : ''})`);
      serverExitedEarly = false;
      await waitForServer(port, () => false);
      serverUp = true;
      logLine('In-process fallback server is up');
    } catch (err2) {
      lastError = err2;
      logLine(`FATAL in-process fallback failed: ${err2.stack || err2.message}`);
    }
  }
  if (!serverUp) {
    const reason = `${serverError || (lastError ? lastError.message : 'Server did not start')}${serverExitInfo ? ` (${serverExitInfo})` : ''}. The server may have crashed on startup — see the log file for the exact error.`;
    logLine(`FATAL: ${reason}`);
    if (serverProc) { try { serverProc.kill(); } catch (err) { /* ignore */ } }
    closeSplash();
    showStartupError(reason);
    quitting = true;
    app.quit();
    return;
  }
  logLine(`Server is up on port ${port} (${serverInProcess ? 'in-process fallback' : 'utility process'})`);

  // 4. Open the main window.
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'Pakistan CRM & ERP',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDescription) => {
    logLine(`Window failed to load (${errorCode}): ${errorDescription}`);
    showStartupError(`The app window could not load the server page (${errorDescription}). See the log file.`);
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  closeSplash();
  if (mainWindow) mainWindow.focus();
}

// One instance only: a second launch must not silently pile up behind a stuck first one.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.whenReady().then(() => {
    dialog.showErrorBox(
      'Pakistan CRM & ERP is already running',
      'Another copy of Pakistan CRM & ERP is already running.\n\n' +
      'If you cannot see its window, open Task Manager, end "Pakistan CRM & ERP", then start the app again.'
    );
    app.quit();
  });
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
    else if (splashWindow) { splashWindow.focus(); }
  });
  app.whenReady().then(createWindow);
}

app.on('window-all-closed', () => { app.quit(); });
app.on('before-quit', () => {
  quitting = true;
  if (serverProc) { try { serverProc.kill(); } catch (e) { /* ignore */ } }
});
