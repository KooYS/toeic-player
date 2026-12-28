// 데스크톱 위젯. 웹앱을 그대로 띄우고, 브라우저가 못 하는 것(창 투명도 · 항상 위 · 클릭 통과)만 여기서 한다.
// 앱 코드를 복사하지 않으므로 웹을 배포하면 위젯도 그대로 따라온다.
const { app, BrowserWindow, Tray, Menu, globalShortcut, nativeImage, screen } = require('electron')
const fs = require('fs')
const path = require('path')

const URL = process.env.TOEIC_URL || 'http://localhost:8765'
const STATE = path.join(app.getPath('userData'), 'widget.json')
const LEVELS = [1, 0.85, 0.7, 0.55, 0.4, 0.25]

let st = { opacity: 0.85, zoom: 0.8, onTop: true, bounds: null }
try { st = { ...st, ...JSON.parse(fs.readFileSync(STATE, 'utf8')) } } catch {}
const save = () => fs.writeFileSync(STATE, JSON.stringify(st))

let win, tray, through = false

// 프레임이 없으니 헤더를 잡고 끌게 한다. 버튼·체크박스는 클릭이 먹어야 하므로 제외
const CSS = `
  header { -webkit-app-region: drag; padding-top: 8px; }
  header button, header label, header input { -webkit-app-region: no-drag; }
  ::-webkit-scrollbar { display: none; }
`

function create() {
  const { width } = screen.getPrimaryDisplay().workAreaSize
  win = new BrowserWindow({
    width: 340, height: 460, x: width - 360, y: 40, ...st.bounds,
    minWidth: 260, minHeight: 160,
    frame: false, skipTaskbar: true, hasShadow: true,
    webPreferences: { backgroundThrottling: false },   // 뒤에 깔려 있어도 단어 끊는 rAF 가 돌게
  })
  setOnTop(st.onTop)
  // 우클릭 = 트레이와 같은 메뉴. 메뉴바까지 손을 안 옮기고 바로 숨기거나 끈다
  win.webContents.on('context-menu', () => Menu.buildFromTemplate(menu()).popup({ window: win }))
  win.setOpacity(st.opacity)
  win.loadURL(URL)
  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS(CSS)
    win.webContents.setZoomFactor(st.zoom)
  })
  win.on('close', () => { st.bounds = win.getBounds(); save() })
}

function setOpacity(o) {
  st.opacity = Math.min(1, Math.max(0.15, Math.round(o * 100) / 100))
  win.setOpacity(st.opacity)
  save()
  paint()
}

// 글자 크기. 페이지 전체를 줌해서 버튼·여백도 같이 줄어든다
function setZoom(z) {
  st.zoom = Math.min(1.5, Math.max(0.5, Math.round(z * 100) / 100))
  win.webContents.setZoomFactor(st.zoom)
  save()
  paint()
}

function setOnTop(on) {
  st.onTop = on
  win.setAlwaysOnTop(on, 'floating')
  // 모든 데스크톱·전체화면 앱 위에 따라붙는 것도 '항상 위'의 일부다. 같이 끄지 않으면
  // 데스크톱을 바꾸거나 전체화면 앱으로 갈 때마다 위젯이 따라와 위에 뜬다
  win.setVisibleOnAllWorkspaces(on, { visibleOnFullScreen: on })
  save()
  if (tray) paint()
}

// 클릭 통과: 위젯 위를 클릭해도 뒤의 창이 받는다. 켜면 위젯을 못 누르니 단축키로만 끈다
function setThrough(on) {
  through = on
  win.setIgnoreMouseEvents(on)
  paint()
}

function paint() {
  tray.setTitle(through ? 'T·통과' : 'T')
}

function menu() {
  return [
    { label: shown() ? '숨기기  ⌥⌘W' : '보이기  ⌥⌘W', click: toggleShow },
    { label: '항상 위', type: 'checkbox', checked: st.onTop, click: () => setOnTop(!st.onTop) },
    { type: 'separator' },
    ...LEVELS.map(o => ({
      label: `불투명도 ${Math.round(o * 100)}%`, type: 'radio',
      checked: Math.abs(st.opacity - o) < 0.01, click: () => setOpacity(o),
    })),
    { label: '더 진하게  ⌥⌘↑', click: () => setOpacity(st.opacity + 0.1) },
    { label: '더 흐리게  ⌥⌘↓', click: () => setOpacity(st.opacity - 0.1) },
    { type: 'separator' },
    { label: `글자 크기 ${Math.round(st.zoom * 100)}%`, enabled: false },
    { label: '글자 크게  ⌥⌘=', click: () => setZoom(st.zoom + 0.1) },
    { label: '글자 작게  ⌥⌘-', click: () => setZoom(st.zoom - 0.1) },
    { label: '글자 원래대로  ⌥⌘0', click: () => setZoom(1) },
    { type: 'separator' },
    { label: '클릭 통과  ⌥⌘T', type: 'checkbox', checked: through, click: () => setThrough(!through) },
    { label: '여기로 불러오기  ⌥⌘R', click: rescue },
    { label: '새로고침', click: () => win.reload() },
    { type: 'separator' },
    { label: '종료', role: 'quit' },
  ]
}

// 다른 앱에서 ⌥⌘H(다른 항목 가리기)나 위젯에서 ⌘H 를 누르면 macOS 가 앱째로 가린다.
// 이때 창은 자기가 보이는 줄 알아서(isVisible = true) '보이기'가 도리어 hide() 를 불렀다
const shown = () => win.isVisible() && !app.isHidden()

function toggleShow() {
  shown() ? win.hide() : bringBack()
  paint()
}

// 보이기는 '지금 보고 있는 화면'에 띄운다. 앱째 가려졌으면 풀고, 항상 위를 끈 창은 숨겼던
// 데스크톱(Space)에 남아 있으니 모든 데스크톱에 잠깐 붙여서 지금 데스크톱으로 데려온다.
// 포커스는 뺏지 않는다 — 치던 글이 끊기지 않게
function bringBack() {
  app.show()
  win.setVisibleOnAllWorkspaces(true)
  win.showInactive()
  win.moveTop()
  win.setVisibleOnAllWorkspaces(st.onTop, { visibleOnFullScreen: st.onTop })
}

// 그래도 안 보이면(모니터를 뺐거나 창이 화면 밖으로 나갔을 때) 마우스가 있는 화면 오른쪽 위로 옮긴다
function rescue() {
  const { x, y, width } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  win.setBounds({ x: x + width - 360, y: y + 40, width: 340, height: 460 })
  bringBack()
  paint()
}

app.dock?.hide()   // 메뉴바에만 산다
app.whenReady().then(() => {
  create()
  tray = new Tray(nativeImage.createEmpty())
  // 메뉴를 누를 때마다 새로 만든다. 미리 만들어 두면 macOS 가 앱을 가린 뒤에도 '숨기기'로 남는다
  const pop = () => tray.popUpContextMenu(Menu.buildFromTemplate(menu()))
  tray.on('click', pop)
  tray.on('right-click', pop)
  paint()
  globalShortcut.register('Alt+Command+Up', () => setOpacity(st.opacity + 0.1))
  globalShortcut.register('Alt+Command+Down', () => setOpacity(st.opacity - 0.1))
  globalShortcut.register('Alt+Command+T', () => setThrough(!through))
  globalShortcut.register('Alt+Command+W', toggleShow)
  globalShortcut.register('Alt+Command+R', rescue)
  globalShortcut.register('Alt+Command+=', () => setZoom(st.zoom + 0.1))
  globalShortcut.register('Alt+Command+-', () => setZoom(st.zoom - 0.1))
  globalShortcut.register('Alt+Command+0', () => setZoom(1))
  // 다른 앱에서 일하는 중에도 듣기를 조작한다. 웹앱의 전역 함수(toggle/play/i)를 그대로 부른다
  // 듣기 화면이면 단어를, 퀴즈 화면이면 문제를 넘긴다. ⌥⌘1~4 는 퀴즈 보기 선택
  const run = js => () => win.webContents.executeJavaScript(js).catch(() => {})
  const listen = js => `!$('list').hidden && (${js})`
  const quiz = js => `!$('quiz').hidden && $('qnext') && (${js})`
  globalShortcut.register('Alt+Command+P', run(listen('toggle()')))
  globalShortcut.register('Alt+Command+Right', run(`${quiz("$('qnext').click()")} || ${listen('play(i + 1)')}`))
  globalShortcut.register('Alt+Command+Left', run(`${quiz("$('qprev').click()")} || ${listen('play(i - 1)')}`))
  for (const n of [1, 2, 3, 4])
    globalShortcut.register(`Alt+Command+${n}`, run(quiz(`$('qopts').children[${n - 1}]?.click()`)))
})
app.on('will-quit', () => globalShortcut.unregisterAll())
