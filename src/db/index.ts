import { DatabaseSync } from 'node:sqlite'

export interface User {
  id: number,
  username: string,
  password: string,
}

export const db = new DatabaseSync('./app.db')
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT,
        password TEXT
    );

    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY,
        name TEXT UNIQUE
    );

    CREATE TABLE IF NOT EXISTS boards (
        id INTEGER PRIMARY KEY,
        category_id INTEGER,
        name TEXT UNIQUE,

        FOREIGN KEY(category_id) REFERENCES categories(id)
            ON DELETE CASCADE
            ON UPDATE CASCADE
    );
`)

// insert categories
const cat_pstmt = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)')
cat_pstmt.run("General");
cat_pstmt.run("Technology");
cat_pstmt.run("Music");

// insert sample boards
const bd_pstmt = db.prepare('INSERT OR IGNORE INTO boards (name, category_id) VALUES (?, ?)')
bd_pstmt.run("Introductions", 1)
bd_pstmt.run("Programming", 2)
bd_pstmt.run("Networking", 2)
bd_pstmt.run("Retro Setups", 2)
bd_pstmt.run("Music Recommendations", 3)

console.log('DB boards created.')
