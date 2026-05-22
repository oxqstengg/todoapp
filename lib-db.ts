/**
 * Database Layer - lib/db.ts
 * Complete CRUD operations for all todo entities
 * Uses better-sqlite3 (synchronous operations)
 */

import Database from 'better-sqlite3';
import path from 'path';
import { getSingaporeNow } from './timezone';

const dbPath = path.join(process.cwd(), 'todos.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema
function initializeDatabase() {
  db.exec(`
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL
    );

    -- Authenticators table (WebAuthn)
    CREATE TABLE IF NOT EXISTS authenticators (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      credentialId TEXT NOT NULL UNIQUE,
      credentialPublicKey BLOB NOT NULL,
      signCount INTEGER NOT NULL DEFAULT 0,
      transports TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Todos table
    CREATE TABLE IF NOT EXISTS todos (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      completed BOOLEAN DEFAULT 0,
      priority TEXT DEFAULT 'medium',
      dueDate TEXT,
      dueTime TEXT,
      reminder TEXT,
      recurrence TEXT,
      recurrenceEndDate TEXT,
      originalRecurringId TEXT,
      completedAt TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Subtasks table
    CREATE TABLE IF NOT EXISTS subtasks (
      id TEXT PRIMARY KEY,
      todoId TEXT NOT NULL,
      title TEXT NOT NULL,
      completed BOOLEAN DEFAULT 0,
      position INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (todoId) REFERENCES todos(id) ON DELETE CASCADE
    );

    -- Tags table
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE(userId, name),
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Todo-Tags junction table (many-to-many)
    CREATE TABLE IF NOT EXISTS todo_tags (
      todoId TEXT NOT NULL,
      tagId TEXT NOT NULL,
      PRIMARY KEY (todoId, tagId),
      FOREIGN KEY (todoId) REFERENCES todos(id) ON DELETE CASCADE,
      FOREIGN KEY (tagId) REFERENCES tags(id) ON DELETE CASCADE
    );

    -- Create indexes for performance
    CREATE INDEX IF NOT EXISTS todos_userId ON todos(userId);
    CREATE INDEX IF NOT EXISTS todos_dueDate ON todos(dueDate);
    CREATE INDEX IF NOT EXISTS todos_completed ON todos(completed);
    CREATE INDEX IF NOT EXISTS subtasks_todoId ON subtasks(todoId);
    CREATE INDEX IF NOT EXISTS tags_userId ON tags(userId);
    CREATE INDEX IF NOT EXISTS todo_tags_tagId ON todo_tags(tagId);
    CREATE INDEX IF NOT EXISTS authenticators_userId ON authenticators(userId);
  `);
}

// Call initialization
initializeDatabase();

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type ReminderOffset = '15m' | '30m' | '1h' | '2h' | '1d' | '2d' | '1w';
export type RecurrencePattern = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Priority = 'high' | 'medium' | 'low';

export interface User {
  id: string;
  username: string;
  createdAt: string;
}

export interface Authenticator {
  id: string;
  userId: string;
  credentialId: string;
  credentialPublicKey: Buffer;
  signCount: number;
  transports: string | null;
  createdAt: string;
}

export interface Todo {
  id: string;
  userId: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: Priority;
  dueDate: string | null;
  dueTime: string | null;
  reminder: ReminderOffset | null;
  recurrence: RecurrencePattern | null;
  recurrenceEndDate: string | null;
  originalRecurringId: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  subtasks?: Subtask[];
  tags?: Tag[];
}

export interface Subtask {
  id: string;
  todoId: string;
  title: string;
  completed: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  userId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface CreateTodoInput {
  title: string;
  priority?: Priority;
  dueDate?: string;
  dueTime?: string;
  reminder?: ReminderOffset | null;
  recurrence?: RecurrencePattern | null;
  recurrenceEndDate?: string | null;
  description?: string;
}

export interface UpdateTodoInput {
  title?: string;
  priority?: Priority;
  dueDate?: string | null;
  dueTime?: string | null;
  reminder?: ReminderOffset | null;
  recurrence?: RecurrencePattern | null;
  recurrenceEndDate?: string | null;
  completed?: boolean;
  description?: string;
}

// ============================================================================
// VALIDATION UTILITIES
// ============================================================================

export const validation = {
  validateTitle: (title: string): string | null => {
    if (!title?.trim()) {
      return 'Title is required';
    }
    if (title.length > 255) {
      return 'Title must be 255 characters or less';
    }
    return null;
  },

  validatePriority: (priority: string): string | null => {
    if (priority && !['high', 'medium', 'low'].includes(priority)) {
      return 'Invalid priority level';
    }
    return null;
  },

  validateDate: (date: string): string | null => {
    if (!date) return null;
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(date)) {
      return 'Date must be in YYYY-MM-DD format';
    }
    const parsed = new Date(date + 'T00:00:00Z');
    if (isNaN(parsed.getTime())) {
      return 'Invalid date';
    }
    return null;
  },

  validateTime: (time: string | undefined, dueDate: string | undefined): string | null => {
    if (!time) return null;
    const regex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!regex.test(time)) {
      return 'Time must be in HH:MM format (00:00 to 23:59)';
    }
    if (time && !dueDate) {
      return 'Time requires a due date';
    }
    return null;
  },

  validateReminder: (reminder: string | undefined, dueDate: string | undefined): string | null => {
    const validReminders = ['15m', '30m', '1h', '2h', '1d', '2d', '1w'];
    if (reminder && !validReminders.includes(reminder)) {
      return 'Invalid reminder offset';
    }
    if (reminder && !dueDate) {
      return 'Reminder requires a due date';
    }
    return null;
  },

  validateRecurrence: (
    recurrence: string | undefined,
    dueDate: string | undefined,
    recurrenceEndDate: string | undefined
  ): string | null => {
    const validRecurrences = ['daily', 'weekly', 'monthly', 'yearly'];
    if (recurrence && !validRecurrences.includes(recurrence)) {
      return 'Invalid recurrence pattern';
    }
    if (recurrence && !dueDate) {
      return 'Recurrence requires a due date';
    }
    if (recurrenceEndDate && dueDate && recurrenceEndDate < dueDate) {
      return 'Recurrence end date must be after due date';
    }
    return null;
  },

  validateTodoInput: (data: CreateTodoInput | UpdateTodoInput): Record<string, string> | null => {
    const errors: Record<string, string> = {};

    if ('title' in data && data.title !== undefined) {
      const titleError = validation.validateTitle(data.title);
      if (titleError) errors.title = titleError;
    }

    if ('priority' in data && data.priority) {
      const priorityError = validation.validatePriority(data.priority);
      if (priorityError) errors.priority = priorityError;
    }

    if ('dueDate' in data && data.dueDate !== undefined) {
      const dateError = validation.validateDate(data.dueDate || '');
      if (dateError) errors.dueDate = dateError;
    }

    if ('dueTime' in data) {
      const timeError = validation.validateTime(
        data.dueTime as string | undefined,
        data.dueDate as string | undefined
      );
      if (timeError) errors.dueTime = timeError;
    }

    if ('reminder' in data) {
      const reminderError = validation.validateReminder(
        data.reminder as string | undefined,
        data.dueDate as string | undefined
      );
      if (reminderError) errors.reminder = reminderError;
    }

    if ('recurrence' in data) {
      const recurrenceError = validation.validateRecurrence(
        data.recurrence as string | undefined,
        data.dueDate as string | undefined,
        data.recurrenceEndDate as string | undefined
      );
      if (recurrenceError) errors.recurrence = recurrenceError;
    }

    return Object.keys(errors).length > 0 ? errors : null;
  },
};

// ============================================================================
// TODO DATABASE CRUD OPERATIONS
// ============================================================================

export const todoDB = {
  create: (userId: string, data: CreateTodoInput): Todo => {
    const id = `todo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = getSingaporeNow();

    const stmt = db.prepare(`
      INSERT INTO todos (
        id, userId, title, priority, dueDate, dueTime, reminder,
        recurrence, recurrenceEndDate, completed, description, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `);

    stmt.run(
      id,
      userId,
      data.title,
      data.priority || 'medium',
      data.dueDate || null,
      data.dueTime || null,
      data.reminder || null,
      data.recurrence || null,
      data.recurrenceEndDate || null,
      data.description || null,
      now,
      now
    );

    return todoDB.getById(id)!;
  },

  getById: (id: string): Todo | null => {
    const stmt = db.prepare('SELECT * FROM todos WHERE id = ?');
    const todo = stmt.get(id) as any;
    if (!todo) return null;

    const subtasks = todoDB.getSubtasks(id);
    const tags = todoDB.getTags(id);

    return {
      ...todo,
      completed: Boolean(todo.completed),
      subtasks,
      tags,
    };
  },

  getByUserId: (userId: string): Todo[] => {
    const stmt = db.prepare('SELECT * FROM todos WHERE userId = ? ORDER BY createdAt DESC');
    const todos = stmt.all(userId) as any[];

    return todos.map((todo) => {
      const subtasks = todoDB.getSubtasks(todo.id);
      const tags = todoDB.getTags(todo.id);
      return {
        ...todo,
        completed: Boolean(todo.completed),
        subtasks,
        tags,
      };
    });
  },

  update: (id: string, data: UpdateTodoInput): Todo => {
    const now = getSingaporeNow();
    const current = todoDB.getById(id);

    if (!current) {
      throw new Error('Todo not found');
    }

    const updates: string[] = [];
    const values: any[] = [];

    if ('title' in data && data.title !== undefined) {
      updates.push('title = ?');
      values.push(data.title);
    }
    if ('priority' in data && data.priority !== undefined) {
      updates.push('priority = ?');
      values.push(data.priority);
    }
    if ('dueDate' in data && data.dueDate !== undefined) {
      updates.push('dueDate = ?');
      values.push(data.dueDate);
    }
    if ('dueTime' in data && data.dueTime !== undefined) {
      updates.push('dueTime = ?');
      values.push(data.dueTime);
    }
    if ('reminder' in data && data.reminder !== undefined) {
      updates.push('reminder = ?');
      values.push(data.reminder);
    }
    if ('recurrence' in data && data.recurrence !== undefined) {
      updates.push('recurrence = ?');
      values.push(data.recurrence);
    }
    if ('recurrenceEndDate' in data && data.recurrenceEndDate !== undefined) {
      updates.push('recurrenceEndDate = ?');
      values.push(data.recurrenceEndDate);
    }
    if ('completed' in data && data.completed !== undefined) {
      updates.push('completed = ?');
      if (data.completed) {
        values.push(1);
        updates.push('completedAt = ?');
        values.push(now);
      } else {
        values.push(0);
      }
    }
    if ('description' in data && data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }

    updates.push('updatedAt = ?');
    values.push(now);
    values.push(id);

    if (updates.length > 1) {
      const stmt = db.prepare(`UPDATE todos SET ${updates.join(', ')} WHERE id = ?`);
      stmt.run(...values);
    }

    return todoDB.getById(id)!;
  },

  delete: (id: string): void => {
    const stmt = db.prepare('DELETE FROM todos WHERE id = ?');
    stmt.run(id);
  },

  getSubtasks: (todoId: string): Subtask[] => {
    const stmt = db.prepare('SELECT * FROM subtasks WHERE todoId = ? ORDER BY position ASC');
    return stmt.all(todoId) as Subtask[];
  },

  getTags: (todoId: string): Tag[] => {
    const stmt = db.prepare(`
      SELECT t.* FROM tags t
      JOIN todo_tags tt ON t.id = tt.tagId
      WHERE tt.todoId = ?
    `);
    return stmt.all(todoId) as Tag[];
  },

  addTag: (todoId: string, tagId: string): void => {
    const stmt = db.prepare('INSERT OR IGNORE INTO todo_tags (todoId, tagId) VALUES (?, ?)');
    stmt.run(todoId, tagId);
  },

  removeTag: (todoId: string, tagId: string): void => {
    const stmt = db.prepare('DELETE FROM todo_tags WHERE todoId = ? AND tagId = ?');
    stmt.run(todoId, tagId);
  },
};

// ============================================================================
// SUBTASK DATABASE CRUD OPERATIONS
// ============================================================================

export const subtaskDB = {
  create: (todoId: string, title: string, position: number): Subtask => {
    const id = `subtask-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = getSingaporeNow();

    const stmt = db.prepare(`
      INSERT INTO subtasks (id, todoId, title, completed, position, createdAt, updatedAt)
      VALUES (?, ?, ?, 0, ?, ?, ?)
    `);

    stmt.run(id, todoId, title, position, now, now);

    return subtaskDB.getById(id)!;
  },

  getById: (id: string): Subtask | null => {
    const stmt = db.prepare('SELECT * FROM subtasks WHERE id = ?');
    return stmt.get(id) as Subtask | null;
  },

  update: (id: string, data: { title?: string; completed?: boolean }): Subtask => {
    const now = getSingaporeNow();
    const updates: string[] = [];
    const values: any[] = [];

    if (data.title !== undefined) {
      updates.push('title = ?');
      values.push(data.title);
    }
    if (data.completed !== undefined) {
      updates.push('completed = ?');
      values.push(data.completed ? 1 : 0);
    }

    updates.push('updatedAt = ?');
    values.push(now);
    values.push(id);

    const stmt = db.prepare(`UPDATE subtasks SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return subtaskDB.getById(id)!;
  },

  delete: (id: string): void => {
    const stmt = db.prepare('DELETE FROM subtasks WHERE id = ?');
    stmt.run(id);
  },
};

// ============================================================================
// TAG DATABASE CRUD OPERATIONS
// ============================================================================

export const tagDB = {
  create: (userId: string, name: string, color: string): Tag => {
    const id = `tag-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = getSingaporeNow();

    const stmt = db.prepare(`
      INSERT INTO tags (id, userId, name, color, createdAt) VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(id, userId, name, color, now);

    return tagDB.getById(id)!;
  },

  getById: (id: string): Tag | null => {
    const stmt = db.prepare('SELECT * FROM tags WHERE id = ?');
    return stmt.get(id) as Tag | null;
  },

  getByUserId: (userId: string): Tag[] => {
    const stmt = db.prepare('SELECT * FROM tags WHERE userId = ? ORDER BY name ASC');
    return stmt.all(userId) as Tag[];
  },

  update: (id: string, data: { name?: string; color?: string }): Tag => {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.color !== undefined) {
      updates.push('color = ?');
      values.push(data.color);
    }

    values.push(id);

    const stmt = db.prepare(`UPDATE tags SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return tagDB.getById(id)!;
  },

  delete: (id: string): void => {
    const stmt = db.prepare('DELETE FROM tags WHERE id = ?');
    stmt.run(id);
  },
};

// ============================================================================
// USER DATABASE OPERATIONS
// ============================================================================

export const userDB = {
  create: (id: string, username: string): User => {
    const now = getSingaporeNow();
    const stmt = db.prepare('INSERT INTO users (id, username, createdAt) VALUES (?, ?, ?)');
    stmt.run(id, username, now);
    return userDB.getById(id)!;
  },

  getById: (id: string): User | null => {
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id) as User | null;
  },

  getByUsername: (username: string): User | null => {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    return stmt.get(username) as User | null;
  },
};

// ============================================================================
// AUTHENTICATOR DATABASE OPERATIONS
// ============================================================================

export const authenticatorDB = {
  create: (
    userId: string,
    credentialId: string,
    credentialPublicKey: Buffer,
    signCount: number,
    transports?: string
  ): Authenticator => {
    const id = `auth-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = getSingaporeNow();

    const stmt = db.prepare(`
      INSERT INTO authenticators (id, userId, credentialId, credentialPublicKey, signCount, transports, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(id, userId, credentialId, credentialPublicKey, signCount, transports || null, now);

    return authenticatorDB.getById(id)!;
  },

  getById: (id: string): Authenticator | null => {
    const stmt = db.prepare('SELECT * FROM authenticators WHERE id = ?');
    return stmt.get(id) as Authenticator | null;
  },

  getByCredentialId: (credentialId: string): Authenticator | null => {
    const stmt = db.prepare('SELECT * FROM authenticators WHERE credentialId = ?');
    return stmt.get(credentialId) as Authenticator | null;
  },

  getByUserId: (userId: string): Authenticator[] => {
    const stmt = db.prepare('SELECT * FROM authenticators WHERE userId = ?');
    return stmt.all(userId) as Authenticator[];
  },

  updateSignCount: (id: string, signCount: number): Authenticator => {
    const stmt = db.prepare('UPDATE authenticators SET signCount = ? WHERE id = ?');
    stmt.run(signCount, id);
    return authenticatorDB.getById(id)!;
  },

  delete: (id: string): void => {
    const stmt = db.prepare('DELETE FROM authenticators WHERE id = ?');
    stmt.run(id);
  },
};

export { db };
