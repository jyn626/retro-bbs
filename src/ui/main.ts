import * as blessed from 'blessed'
import { client } from '../client'
import { createJsonLineReader } from '../framing'
import { CreateReplyMessage, CreateThreadMessage, GetThreadMessage, ListThreadsMessage } from '../protocol'
import { createDiscussionBoard } from './board'

interface BaseAuthSchema {
  username: string;
  password: string;
}

interface LoginSchema extends BaseAuthSchema {}
interface RegisterSchema extends BaseAuthSchema {}

// tracks a LOGIN request so the board is only shown after a successful login
let awaitingLogin = false

const screen = blessed.screen({
  smartCSR: true,
  title: "BBS Client"
});

// Welcome title
const title = blessed.box({
  parent: screen,
  top: "25%",
  left: "center",
  width: "60%",
  height: 3,
  content: "WELCOME TO MY BBS",
  align: "center",
  style: {
    fg: "cyan",
    bold: true
  }
});

// Main menu
const menu = blessed.list({
  parent: screen,
  top: "40%",
  left: "center",
  width: 30,
  height: 7,
  items: ["Login", "Register", "Exit"],
  keys: true,
  border: {
    type: "line"
  },
  style: {
    border: { fg: "cyan" },
    selected: {
      fg: "black",
      bg: "cyan",
      bold: true
    }
  }
});

// Status message
const status = blessed.box({
  parent: screen,
  bottom: 1,
  left: 0,
  width: "100%",
  height: 1,
  content: "Use arrow keys to navigate",
  align: "center"
});

const loginScreen = blessed.box({
    parent: screen,
    width: '100%',
    height: '100%',
    content: 'Welcome to the LOGIN SCREEN. Press key 1 to go back to menu.',
    border: 'line',
    hidden: true
})


const loginForm = blessed.form({
    parent: loginScreen,
    keys: true,
    height: 15,
    left: 'center',
    top: 'center',
    label: 'Login',
    border: 'line',
    style: {
        border: { fg: 'cyan' }
    }
})

// --- text inputs ---
// username input
const usernameInput = blessed.textbox({
    parent: loginForm,
    label: "Username",
    name: 'username',
    top: 2,
    left: 3,
    width: '90%',
    height: 3,
    border: 'line',
    style: {
        border: { fg: 'cyan' },
        focus: { border: { fg: 'green' } }
    },

    mouse: true,
    keys: true,
    inputOnFocus: true,
})


const passwordInput = blessed.textbox({
  parent: loginForm,
  label: 'Password',
  name: 'password',
  height: 3,
  top: 6,
  left: 3,
  width: '90%',
  censor: true, // Masks characters with '*'
  border: 'line',
  style: {
      border: { fg: 'cyan' },
      focus: { border: { fg: 'green' } }
    },
    mouse: true,
    key: true,
    inputOnFocus: true,
});

const loginSubmitBtn = blessed.button({
  parent: loginForm,
  mouse: true,
  keys: true,
  shrink: true,
  name: 'submit',
  content: 'Login',
  left: 'center',
  top: 10,
  padding: { left: 2, right: 2},
  style: {
    bg: 'blue',
    fg: 'white',
    focus: {
      bg: 'green'
    },
    hover: {
      bg: 'green'
    }
  }
})



const registrationScreen = blessed.box({
  parent: screen,
  width: '100%',
  height: '100%',
  content: 'Welcome to the REGISTRATION SCREEN. Press key 1 to go back to menu.',
  border: 'line',
  hidden: true
})


const registrationForm = blessed.form({
  parent: registrationScreen,
  keys: true,
  height: 15,
  left: 'center',
  top: 'center',
  label: 'Registration',
  border: 'line',
  style: {
    border: { fg: 'cyan' }
  }
})


const registrationUsernameInput = blessed.textbox({
  parent: registrationForm,
  label: 'Username',
  name: 'username',
  height: 3,
  top: 2,
  left: 3,
  width: '90%',
  border: 'line',
  style: {
    border: { fg: 'cyan' },
    focus: { border: { fg: 'green' }}
  },
  mouse: true,
  keys: true,
  inputOnFocus: true
})

const registrationPasswordInput = blessed.textbox({
  parent: registrationForm,
  label: 'Password',
  name: 'password',
  height: 3,
  top: 6,
  left: 3,
  censor: true,
  width: '90%',
  border: 'line',
  style: {
    border: { fg: 'cyan' },
    focus: { border: { fg: 'green' }}
  },
  mouse: true,
  keys: true,
  inputOnFocus: true
})

const registrationSubmitBtn = blessed.button({
  parent: registrationForm,
  mouse: true,
  keys: true,
  shrink: true,
  name: 'submit',
  content: 'Register',
  left: 'center',
  top: 10,
  padding: { left: 2, right: 2},
  style: {
    bg: 'blue',
    fg: 'white',
    focus: {
      bg: 'green'
    }
  }
})


const message = blessed.message({
    parent: screen,
    top: 'center',
    left: 'center',
    width: 'shrink',
    height: 'shrink',
    border: 'line',
    tags: true,
    padding: 1,
    hidden: true
})

message.display('HOHOOHO', 3);

// Handle selection
menu.on("select", (_item, index) => {
  switch (index) {
    case 0:
      // status.setContent("Login selected");
          loginScreen.show();
          usernameInput.focus()
      break;
    case 1:
          registrationScreen.show()
          registrationUsernameInput.focus()
      break;
    case 2:
      shutdown();
      return;
  }

  screen.render();
});

loginSubmitBtn.on('press', () => {
  loginForm.submit()
})

loginForm.on('submit', (data: LoginSchema) => {
    awaitingLogin = true

    const requestPayload = {
        id: Math.floor(Math.random() * 100),
        type: 'LOGIN',
        payload: {
          username: data.username,
          password: data.password
        }
    }
    const serialized = JSON.stringify(requestPayload);

    client.write(serialized + '\n');
})


registrationSubmitBtn.on('press', () => {
  registrationForm.submit()
})

registrationForm.on('submit', (data: RegisterSchema) => {
  awaitingLogin = false

  const requestPayload = {
      id: Math.floor(Math.random() * 100),
      type: 'REGISTER',
      payload: {
        username: data.username,
        password: data.password
      }
  }
  const serialized = JSON.stringify(requestPayload);

  client.write(serialized + '\n');
})


function shutdown() {
  screen.destroy();
  process.exit(0);
}

screen.key(["escape", "C-c"], shutdown);
screen.key(['1'], () => {
    // once logged in the board owns the screen, so don't steal its focus
    if (!board.container.hidden) return

    loginScreen.hide()
    registrationScreen.hide()
    menu.show()

    menu.focus()
    screen.render()
})


menu.focus();
screen.render();

// TEMPORARY: gate the board UI behind login, since posting requires a session.
title.hide();
menu.hide();
status.hide();
message.hide();

const board = createDiscussionBoard(screen, {
  onCreateThread: ({ boardId, title, body }) => {
    const requestPayload: CreateThreadMessage = {
      id: Math.floor(Math.random() * 100),
      type: 'CREATE_THREAD',
      payload: {
        boardId,
        title,
        body
      }
    }

    client.write(JSON.stringify(requestPayload) + '\n')
  },
  onCreateReply: ({ threadId, body }) => {
    const requestPayload: CreateReplyMessage = {
      id: Math.floor(Math.random() * 100),
      type: 'CREATE_REPLY',
      payload: {
        threadId,
        body
      }
    }

    client.write(JSON.stringify(requestPayload) + '\n')
  },
  onListThreads: (boardId) => {
    const requestPayload: ListThreadsMessage = {
      id: Math.floor(Math.random() * 100),
      type: 'LIST_THREADS',
      payload: {
        boardId
      }
    }

    client.write(JSON.stringify(requestPayload) + '\n')
  },
  onGetThread: (threadId) => {
    const requestPayload: GetThreadMessage = {
      id: Math.floor(Math.random() * 100),
      type: 'GET_THREAD',
      payload: {
        threadId
      }
    }

    client.write(JSON.stringify(requestPayload) + '\n')
  }
})

createJsonLineReader(
  client,
  (data) => {
    switch (data.type) {
      case 'THREAD_CREATED':
        board.setStatus(`Thread created: ${data.payload.title}`)
        board.loadThreads(data.payload.boardId)
        break
      case 'THREAD_LIST':
        board.setThreads(data.payload.threads)
        break
      case 'THREAD_DETAIL':
        board.showThread(data.payload)
        break
      case 'REPLY_CREATED':
        board.addReply(data.payload.reply)
        break
      case 'ERROR':
        board.setStatus(data.payload.message)
        if (awaitingLogin) {
          message.display(data.payload.message, () => {})
        }
        break
      case 'RESPONSE':
        board.setStatus(data.payload.message)
        if (awaitingLogin) {
          awaitingLogin = false
          loginScreen.hide()
          registrationScreen.hide()
          menu.hide()
          board.container.show()
          board.start()
        }
        break
    }
  },
  (err) => {
    board.setStatus('Invalid response from server: ' + err.message)
  }
)

board.container.hide()
loginScreen.show()
usernameInput.focus()
screen.render();
