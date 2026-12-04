import * as blessed from 'blessed'
import { ThreadCreatedMessage } from '../protocol'

type BoardEntry = {
  label: string
  // null means the entry is only a category heading, not a real board
  boardId: number | null
}

const BOARDS: BoardEntry[] = [
  { label: 'General', boardId: null },
  { label: '  Introductions', boardId: 1 },
  { label: 'Technology', boardId: null },
  { label: '  Programming', boardId: 2 },
  { label: '  Networking', boardId: 3 },
  { label: '  Retro Setups', boardId: 4 },
  { label: 'Music', boardId: null },
  { label: '  Music Recommendations', boardId: 5 },
]

const THREADS_PLACEHOLDER = '(no threads yet - press n to create one)'
const HINTS = ' [Up/Down] Navigate   [n] New Thread   [Esc/C-c] Quit'

export interface CreateThreadInput {
  boardId: number
  title: string
  body: string
}

export interface DiscussionBoardOptions {
  onCreateThread?: (input: CreateThreadInput) => void
}

export interface DiscussionBoard {
  container: blessed.Widgets.BoxElement
  boardList: blessed.Widgets.ListElement
  threadList: blessed.Widgets.ListElement
  addThread: (thread: ThreadCreatedMessage['payload']) => void
  setStatus: (message: string) => void
}

// --- TEMPORARY: Discussion Board UI (shown instead of main menu) ---
export function createDiscussionBoard(
  parent: blessed.Widgets.Screen,
  options: DiscussionBoardOptions = {}
): DiscussionBoard {
  const screen = parent

  const container = blessed.box({
    parent: screen,
    width: '100%',
    height: '100%',
  })

  blessed.box({
    parent: container,
    top: 0,
    left: 0,
    width: '100%',
    height: 3,
    content: '{bold}DISCUSSION BOARD{/bold}',
    tags: true,
    align: 'center',
    valign: 'middle',
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'cyan',
    },
  })

  blessed.box({
    parent: container,
    top: 3,
    left: 0,
    width: '100%',
    height: 1,
    content: HINTS,
    align: 'center',
    style: {
      fg: 'white',
    },
  })

  const boardList = blessed.list({
    parent: container,
    label: ' Boards ',
    top: 4,
    left: 0,
    width: '30%',
    height: '100%-8',
    items: BOARDS.map((board) => board.label),
    keys: true,
    mouse: true,
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      selected: { fg: 'black', bg: 'cyan', bold: true },
      item: { fg: 'white' },
    },
  })

  const threadList = blessed.list({
    parent: container,
    label: ' Threads ',
    top: 4,
    left: '30%',
    width: '70%',
    height: '100%-8',
    items: [THREADS_PLACEHOLDER],
    keys: true,
    mouse: true,
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      selected: { fg: 'black', bg: 'cyan', bold: true },
      item: { fg: 'white' },
    },
  })

  const footer = blessed.box({
    parent: container,
    bottom: 0,
    left: 0,
    width: '100%',
    height: 4,
    content: HINTS + '\n ',
    align: 'center',
    valign: 'middle',
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'gray',
    },
  })

  let threadCount = 0

  const setStatus = (message: string) => {
    footer.setContent(HINTS + '\n ' + message)
    screen.render()
  }

  // --- new thread dialog ---
  const form = blessed.box({
    parent: container,
    label: ' New Thread ',
    top: 'center',
    left: 'center',
    width: '60%',
    height: 12,
    hidden: true,
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'white',
    },
  })

  const titleInput = blessed.textbox({
    parent: form,
    label: ' Title ',
    name: 'title',
    top: 1,
    left: 2,
    width: '95%',
    height: 3,
    border: { type: 'line' },
    inputOnFocus: true,
    keys: true,
    mouse: true,
    style: {
      border: { fg: 'cyan' },
      focus: { border: { fg: 'green' } },
    },
  })

  const bodyInput = blessed.textarea({
    parent: form,
    label: ' Body ',
    name: 'body',
    top: 4,
    left: 2,
    width: '95%',
    height: 4,
    border: { type: 'line' },
    inputOnFocus: true,
    keys: true,
    mouse: true,
    style: {
      border: { fg: 'cyan' },
      focus: { border: { fg: 'green' } },
    },
  })

  const createButton = blessed.button({
    parent: form,
    name: 'create',
    content: 'Create',
    top: 9,
    left: '30%',
    shrink: true,
    padding: { left: 2, right: 2 },
    keys: true,
    mouse: true,
    style: {
      bg: 'blue',
      fg: 'white',
      focus: { bg: 'green' },
      hover: { bg: 'green' },
    },
  })

  const cancelButton = blessed.button({
    parent: form,
    name: 'cancel',
    content: 'Cancel',
    top: 9,
    left: '60%',
    shrink: true,
    padding: { left: 2, right: 2 },
    keys: true,
    mouse: true,
    style: {
      bg: 'blue',
      fg: 'white',
      focus: { bg: 'green' },
      hover: { bg: 'green' },
    },
  })

  const selectedBoardId = (): number | null => {
    // blessed keeps the highlighted index on `selected` but does not type it
    const index = (boardList as unknown as { selected?: number }).selected ?? 0
    return BOARDS[index]?.boardId ?? null
  }

  const closeForm = () => {
    form.hide()
    boardList.focus()
    screen.render()
  }

  const openForm = () => {
    if (selectedBoardId() === null) {
      setStatus('Select a board, not a category.')
      return
    }

    titleInput.clearValue()
    bodyInput.clearValue()
    form.setFront()
    form.show()
    titleInput.focus()
    screen.render()
  }

  const submitForm = () => {
    const boardId = selectedBoardId()
    const title = titleInput.getValue().trim()
    const body = bodyInput.getValue().trim()

    if (boardId === null) {
      setStatus('Select a board, not a category.')
      return
    }

    if (!title) {
      setStatus('A thread title is required.')
      titleInput.focus()
      screen.render()
      return
    }

    options.onCreateThread?.({ boardId, title, body })
    closeForm()
    setStatus('Creating thread...')
  }

  boardList.key(['n'], openForm)
  titleInput.key(['enter', 'tab'], () => bodyInput.focus())
  titleInput.key('C-s', submitForm)
  bodyInput.key('tab', () => createButton.focus())
  bodyInput.key('C-s', submitForm)
  createButton.key('tab', () => titleInput.focus())
  createButton.on('press', submitForm)
  cancelButton.on('press', closeForm)

  const addThread = (thread: ThreadCreatedMessage['payload']) => {
    const label = thread.title

    if (threadCount === 0) {
      threadList.setItems([label])
    } else {
      threadList.addItem(label)
    }

    threadCount += 1
    threadList.select(threadCount - 1)
    screen.render()
  }

  return { container, boardList, threadList, addThread, setStatus }
}
