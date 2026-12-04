import * as blessed from 'blessed'
import { ReplySummary, ThreadDetailMessage, ThreadSummary } from '../protocol'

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
const BOARD_HINTS = ' [Up/Down] Navigate   [Enter] Open   [n] New Thread   [b] Boards   [Esc/C-c] Quit '
const THREAD_HINTS = ' [Up/Down] Scroll   [r] Reply   [b] Back   [Esc/C-c] Quit '

export interface CreateThreadInput {
  boardId: number
  title: string
  body: string
}

export interface CreateReplyInput {
  threadId: number
  body: string
}

export interface DiscussionBoardOptions {
  onCreateThread?: (input: CreateThreadInput) => void
  onCreateReply?: (input: CreateReplyInput) => void
  onListThreads?: (boardId: number) => void
  onGetThread?: (threadId: number) => void
}

export interface DiscussionBoard {
  container: blessed.Widgets.BoxElement
  boardList: blessed.Widgets.ListElement
  threadList: blessed.Widgets.ListElement
  start: () => void
  loadThreads: (boardId: number) => void
  setThreads: (threads: ThreadSummary[]) => void
  showThread: (payload: ThreadDetailMessage['payload']) => void
  addReply: (reply: ReplySummary) => void
  setStatus: (message: string) => void
}

const authorName = (name: string | null) => name ?? 'anonymous'

const replyLabel = (count: number) =>
  `${count} ${count === 1 ? 'reply' : 'replies'}`

// --- TEMPORARY: Discussion Board UI (shown instead of main menu) ---
export function createDiscussionBoard(
  parent: blessed.Widgets.Screen,
  options: DiscussionBoardOptions = {}
): DiscussionBoard {
  const screen = parent

  let view: 'board' | 'thread' = 'board'
  let activeBoardId: number | null = null
  let threads: ThreadSummary[] = []
  let currentThread: ThreadDetailMessage['payload']['thread'] | null = null
  let currentReplies: ReplySummary[] = []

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

  const hintsBox = blessed.box({
    parent: container,
    top: 3,
    left: 0,
    width: '100%',
    height: 1,
    content: BOARD_HINTS,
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
    height: '100%-7',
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
    height: '100%-7',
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

  const detailBox = blessed.box({
    parent: container,
    label: ' Thread ',
    top: 4,
    left: 0,
    width: '100%',
    height: '100%-7',
    hidden: true,
    scrollable: true,
    alwaysScroll: true,
    keys: true,
    mouse: true,
    border: { type: 'line' },
    padding: { left: 1, right: 1, top: 0, bottom: 0 },
    style: {
      border: { fg: 'cyan' },
      fg: 'white',
    },
  })

  const footer = blessed.box({
    parent: container,
    bottom: 0,
    left: 0,
    width: '100%',
    height: 3,
    content: '',
    align: 'center',
    valign: 'middle',
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'gray',
    },
  })

  const setStatus = (message: string) => {
    footer.setContent(' ' + message)
    screen.render()
  }

  const setHints = (hints: string) => {
    hintsBox.setContent(hints)
    screen.render()
  }

  // --- new thread dialog ---
  const threadForm = blessed.box({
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
    parent: threadForm,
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
    parent: threadForm,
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
    parent: threadForm,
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
    parent: threadForm,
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

  // --- reply dialog ---
  const replyForm = blessed.box({
    parent: container,
    label: ' Reply ',
    top: 'center',
    left: 'center',
    width: '60%',
    height: 9,
    hidden: true,
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'white',
    },
  })

  const replyInput = blessed.textarea({
    parent: replyForm,
    label: ' Message ',
    name: 'reply',
    top: 1,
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

  const replyButton = blessed.button({
    parent: replyForm,
    name: 'reply',
    content: 'Post Reply',
    top: 6,
    left: '28%',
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

  const replyCancelButton = blessed.button({
    parent: replyForm,
    name: 'cancel',
    content: 'Cancel',
    top: 6,
    left: '62%',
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

  let threadFormBoardId: number | null = null
  let replyThreadId: number | null = null

  const selectedIndex = (list: blessed.Widgets.ListElement) => {
    // blessed keeps the highlighted index on `selected` but does not type it
    return (list as unknown as { selected?: number }).selected ?? 0
  }

  const selectedBoardId = (): number | null => {
    return BOARDS[selectedIndex(boardList)]?.boardId ?? null
  }

  const renderThreadContent = () => {
    if (currentThread === null) return

    const lines: string[] = [
      currentThread.title,
      `by ${authorName(currentThread.authorName)} on ${currentThread.createdAt}`,
      '',
      currentThread.body || '(no body)',
      '',
      '----------------------------------------',
      `Replies (${currentReplies.length})`,
      '----------------------------------------',
      '',
    ]

    if (currentReplies.length === 0) {
      lines.push('(no replies yet - press r to reply)')
    }

    for (const reply of currentReplies) {
      lines.push(`#${reply.id} ${authorName(reply.authorName)} on ${reply.createdAt}`)
      lines.push(reply.body)
      lines.push('')
    }

    detailBox.setContent(lines.join('\n'))
  }

  const formatThread = (thread: ThreadSummary) => {
    return `${thread.title}  (${replyLabel(thread.replyCount)})`
  }

  const loadThreads = (boardId: number) => {
    activeBoardId = boardId
    threads = []
    threadList.setItems(['Loading threads...'])
    setStatus('Loading threads...')
    options.onListThreads?.(boardId)
    screen.render()
  }

  const setThreads = (list: ThreadSummary[]) => {
    threads = list

    if (view === 'board') {
      if (threads.length === 0) {
        threadList.setItems([THREADS_PLACEHOLDER])
      } else {
        threadList.setItems(threads.map(formatThread))
      }

      threadList.focus()
      setStatus(`${threads.length} ${threads.length === 1 ? 'thread' : 'threads'}`)
    }

    screen.render()
  }

  const showThread = (payload: ThreadDetailMessage['payload']) => {
    currentThread = payload.thread
    currentReplies = [...payload.replies]
    view = 'thread'

    boardList.hide()
    threadList.hide()
    detailBox.show()
    renderThreadContent()
    detailBox.setScrollPerc(0)
    detailBox.setFront()
    detailBox.focus()
    setHints(THREAD_HINTS)
    setStatus('')
    screen.render()
  }

  const closeThread = () => {
    view = 'board'
    currentThread = null
    currentReplies = []

    detailBox.hide()
    boardList.show()
    threadList.show()
    setHints(BOARD_HINTS)

    if (activeBoardId !== null) {
      loadThreads(activeBoardId)
    }

    threadList.focus()
    screen.render()
  }

  const openSelectedThread = () => {
    const thread = threads[selectedIndex(threadList)]

    if (thread === undefined) {
      setStatus('Select a thread first.')
      return
    }

    setStatus('Loading thread...')
    options.onGetThread?.(thread.id)
  }

  const selectBoard = () => {
    const boardId = selectedBoardId()

    if (boardId === null) {
      setStatus('Select a board, not a category.')
      return
    }

    loadThreads(boardId)
  }

  const closeThreadForm = () => {
    threadForm.hide()

    if (view === 'thread') {
      detailBox.focus()
    } else if (threads.length > 0) {
      threadList.focus()
    } else {
      boardList.focus()
    }

    screen.render()
  }

  const openThreadForm = (boardId: number | null) => {
    if (boardId === null) {
      setStatus('Select a board, not a category.')
      return
    }

    threadFormBoardId = boardId
    titleInput.clearValue()
    bodyInput.clearValue()
    threadForm.setFront()
    threadForm.show()
    titleInput.focus()
    screen.render()
  }

  const submitThreadForm = () => {
    const boardId = threadFormBoardId
    const title = titleInput.getValue().trim()
    const body = bodyInput.getValue().trim()

    if (boardId === null) {
      closeThreadForm()
      return
    }

    if (!title) {
      setStatus('A thread title is required.')
      titleInput.focus()
      screen.render()
      return
    }

    options.onCreateThread?.({ boardId, title, body })
    closeThreadForm()
    setStatus('Creating thread...')
  }

  const closeReplyForm = () => {
    replyForm.hide()
    replyThreadId = null
    detailBox.focus()
    screen.render()
  }

  const openReplyForm = () => {
    if (currentThread === null) return

    replyThreadId = currentThread.id
    replyInput.clearValue()
    replyForm.setFront()
    replyForm.show()
    replyInput.focus()
    screen.render()
  }

  const submitReplyForm = () => {
    const threadId = replyThreadId
    const body = replyInput.getValue().trim()

    if (threadId === null) {
      closeReplyForm()
      return
    }

    if (!body) {
      setStatus('A reply message is required.')
      replyInput.focus()
      screen.render()
      return
    }

    options.onCreateReply?.({ threadId, body })
    closeReplyForm()
    setStatus('Posting reply...')
  }

  boardList.on('select', selectBoard)
  boardList.key(['n'], () => openThreadForm(selectedBoardId()))

  threadList.on('select', openSelectedThread)
  threadList.key(['b'], () => boardList.focus())
  threadList.key(['n'], () => openThreadForm(activeBoardId))

  detailBox.key(['r'], openReplyForm)
  detailBox.key(['b'], closeThread)

  titleInput.key(['enter', 'tab'], () => bodyInput.focus())
  titleInput.key('C-s', submitThreadForm)
  bodyInput.key('tab', () => createButton.focus())
  bodyInput.key('C-s', submitThreadForm)
  createButton.key('tab', () => titleInput.focus())
  createButton.on('press', submitThreadForm)
  cancelButton.on('press', closeThreadForm)

  replyInput.key('tab', () => replyButton.focus())
  replyInput.key('C-s', submitReplyForm)
  replyButton.key('tab', () => replyInput.focus())
  replyButton.on('press', submitReplyForm)
  replyCancelButton.on('press', closeReplyForm)

  const start = () => {
    const firstBoard = BOARDS.findIndex((board) => board.boardId !== null)

    if (firstBoard >= 0) {
      boardList.select(firstBoard)
    }

    const boardId = selectedBoardId()

    if (boardId !== null) {
      loadThreads(boardId)
    }

    boardList.focus()
    screen.render()
  }

  const addReply = (reply: ReplySummary) => {
    if (currentThread === null || currentThread.id !== reply.threadId) return

    currentReplies.push(reply)
    renderThreadContent()
    detailBox.setScrollPerc(100)
    setStatus('Reply posted.')
    screen.render()
  }

  return {
    container,
    boardList,
    threadList,
    start,
    loadThreads,
    setThreads,
    showThread,
    addReply,
    setStatus,
  }
}
