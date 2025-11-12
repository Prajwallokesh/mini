import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const ensureTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id uuid PRIMARY KEY,
      title text,
      language text DEFAULT 'en',
      created_at timestamptz DEFAULT now()
    )
  `)
  await pool.query(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS language text DEFAULT 'en'`)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS messages (
      id uuid PRIMARY KEY,
      session_id uuid REFERENCES sessions(id) ON DELETE CASCADE,
      role text NOT NULL,
      content text NOT NULL,
      language text DEFAULT 'en',
      created_at timestamptz DEFAULT now()
    )
  `)
  await pool.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS language text DEFAULT 'en'`)
}

export { pool, ensureTables }
