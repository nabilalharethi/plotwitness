'use strict'
const { app, BrowserWindow, Menu, session, shell } = require('electron')
const path = require('node:path')

app.setName('PlotWitness')
if (process.platform === 'win32') app.setAppUserModelId('se.nabil.plotwitness')
const sources = new Set([
  'https://huggingface.co/bigscience/mt0-small',
  'https://huggingface.co/bigscience/mt0-base',
  'https://huggingface.co/datasets/facebook/belebele',
  'https://creativecommons.org/licenses/by-sa/4.0/',
  'https://github.com/allisonhorst/palmerpenguins',
])
let windowRef
function openWorkspace() {
  const win = new BrowserWindow({
    title: 'PlotWitness',
    width: 1370,
    height: 875,
    minWidth: 750,
    minHeight: 540,
    show: false,
    backgroundColor: '#eaf0f6',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
      devTools: false,
      spellcheck: false,
      navigateOnDragDrop: false,
    },
  })
  windowRef = win
  win.on('closed', () => {
    windowRef = null
  })
  win.once('ready-to-show', () => win.show())
  win.on('page-title-updated', (event) => event.preventDefault())
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (sources.has(url)) shell.openExternal(url).catch(() => {})
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  win.webContents.on('before-input-event', (event, key) => {
    if (
      key.type !== 'keyDown' ||
      !(process.platform === 'darwin' ? key.meta : key.control)
    )
      return
    const action = { '+': 1, '=': 1, '-': -1, 0: 0 }[key.key]
    if (typeof action === 'number') {
      event.preventDefault()
      const current = win.webContents.getZoomLevel()
      win.webContents.setZoomLevel(
        action ? Math.min(3, Math.max(-3, current + action * 0.5)) : 0,
      )
    }
  })
  win.loadFile(path.join(__dirname, 'index.html'))
}

app.whenReady().then(() => {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_contents, _permission, answer) =>
    answer(false),
  )
  ses.setPermissionCheckHandler(() => false)
  ses.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_request, answer) => answer({ cancel: true }),
  )
  ses.on('will-download', (event, item) => {
    const name = path.basename(item.getFilename())
    if (
      !item.getURL().startsWith('blob:') ||
      !/^[\w. -]+\.(csv|html|json|svg|png)$/i.test(name)
    ) {
      event.preventDefault()
      return
    }
    item.setSaveDialogOptions({
      defaultPath: path.join(app.getPath('downloads'), name),
    })
  })
  Menu.setApplicationMenu(
    process.platform === 'darwin'
      ? Menu.buildFromTemplate([
          { role: 'appMenu' },
          { role: 'editMenu' },
          { role: 'windowMenu' },
        ])
      : null,
  )
  openWorkspace()
  app.on('activate', () => {
    if (!windowRef) openWorkspace()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
