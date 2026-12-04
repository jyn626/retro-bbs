import * as blessed from 'blessed'

export interface DiscussionBoard {
  container: blessed.Widgets.BoxElement
  boardList: blessed.Widgets.ListElement
  threadList: blessed.Widgets.ListElement
}

// --- TEMPORARY: Discussion Board UI (shown instead of main menu) ---
export function createDiscussionBoard(parent: blessed.Widgets.Screen): DiscussionBoard {
  const container = blessed.box({
    parent,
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
    content: ' [Up/Down] Navigate   [Enter] Open   [Esc/C-c] Quit ',
    align: 'center',
    style: {
      fg: 'gray',
    },
  })

  const boardList = blessed.list({
    parent: container,
    label: ' Boards ',
    top: 4,
    left: 0,
    width: '30%',
    height: '100%-7',
    items: [
      'General',
      '  Introductions',
      'Technology',
      '  Programming',
      '  Networking',
      '  Retro Setups',
      'Music',
      '  Music Recommendations',
    ],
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
    items: [
      '[Pinned] Welcome to the BBS!',
      '[12 replies] Introduce yourself here',
      '[5 replies] Rules and guidelines',
      '[0 replies] First post - say hi',
      '[3 replies] What brought you here?',
      '[8 replies] Favorite terminal tools',
      '[1 reply]   Board suggestions',
    ],
    keys: true,
    mouse: true,
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      selected: { fg: 'black', bg: 'cyan', bold: true },
      item: { fg: 'white' },
    },
  })

  blessed.box({
    parent: container,
    bottom: 0,
    left: 0,
    width: '100%',
    height: 3,
    content: ' [Up/Down] Navigate   [Enter] Open   [Esc/C-c] Quit ',
    align: 'center',
    valign: 'middle',
    border: { type: 'line' },
    style: {
      border: { fg: 'cyan' },
      fg: 'gray',
    },
  })

  return { container, boardList, threadList }
}
