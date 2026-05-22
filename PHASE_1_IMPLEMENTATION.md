# Phase 1 Implementation Guide - Database & Backend

This guide shows you how to use the database layer and validation utilities created for TODO CRUD operations.

## Files Created for Phase 1

### 1. **lib-timezone.ts** → Create as `lib/timezone.ts`
Singapore timezone utility functions. Copy this file to your lib folder.

**Key exports:**
- `getSingaporeNow()` - Returns current datetime in ISO 8601 format, Singapore TZ
- `calculateNextRecurrenceDate()` - Used for recurring todos
- `getTodayInSingapore()` - Returns YYYY-MM-DD for today
- `formatSingaporeDate()` - Format dates for display

### 2. **lib-db.ts** → Create as `lib/db.ts`
Complete database layer with:
- Schema initialization
- Type definitions
- Validation utilities
- CRUD operations for todos, subtasks, tags, users, authenticators

## Setup Instructions

### Step 1: Create New Next.js Project

```bash
# Create new project
npx create-next-app@latest todo-app --typescript --tailwind --app

cd todo-app

# Install better-sqlite3
npm install better-sqlite3
npm install --save-dev @types/better-sqlite3
```

### Step 2: Create lib Directory Structure

```bash
mkdir -p lib
```

### Step 3: Copy Database Files

Copy the provided files:
- `lib-timezone.ts` → `lib/timezone.ts`
- `lib-db.ts` → `lib/db.ts`

### Step 4: Update package.json

Add this to scripts:
```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "next lint"
}
```

## Using the Database Layer

### Example 1: Create a Todo

```typescript
import { todoDB, validation } from '@/lib/db';

// 1. Validate input
const errors = validation.validateTodoInput({
  title: 'Buy groceries',
  priority: 'high',
  dueDate: '2026-05-23',
});

if (errors) {
  // Handle errors
  console.log(errors);
  return;
}

// 2. Create todo
const userId = 'user-123'; // From session
const todo = todoDB.create(userId, {
  title: 'Buy groceries',
  priority: 'high',
  dueDate: '2026-05-23',
  dueTime: '14:00',
  reminder: '1h',
});

console.log(todo);
```

### Example 2: Read Todos

```typescript
import { todoDB } from '@/lib/db';

// Get all todos for user
const todos = todoDB.getByUserId(userId);

// Get single todo with relations (subtasks, tags)
const todo = todoDB.getById(todoId);
```

### Example 3: Update Todo

```typescript
import { todoDB } from '@/lib/db';

const updated = todoDB.update(todoId, {
  title: 'Updated title',
  priority: 'medium',
  completed: true,
});
```

### Example 4: Delete Todo

```typescript
import { todoDB } from '@/lib/db';

todoDB.delete(todoId);
// Cascades delete to subtasks and tags
```

## Validation Usage

The `validation` object provides individual validators and a combined one:

```typescript
import { validation } from '@/lib/db';

// Validate individual fields
validation.validateTitle('');      // Error: "Title is required"
validation.validateDate('invalid'); // Error: "Date must be in YYYY-MM-DD format"

// Validate complete input
const errors = validation.validateTodoInput({
  title: 'Test',
  dueDate: '2026-05-23',
  dueTime: '14:00',
  reminder: '1h',
});

if (errors) {
  // errors = { fieldName: 'Error message' }
}
```

## API Route Pattern Example

Once the database layer is set up, create API routes following this pattern:

### app/api/todos/route.ts

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { todoDB, validation } from '@/lib/db';
import { getSession } from '@/lib/auth'; // You'll implement this

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    // Validate input
    const errors = validation.validateTodoInput(body);
    if (errors) {
      return NextResponse.json({ errors }, { status: 400 });
    }

    // Create todo
    const todo = todoDB.create(session.userId, body);
    
    return NextResponse.json(todo, { status: 201 });
  } catch (error) {
    console.error('Error creating todo:', error);
    return NextResponse.json(
      { error: 'Failed to create todo' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const todos = todoDB.getByUserId(session.userId);
    return NextResponse.json({ todos, total: todos.length });
  } catch (error) {
    console.error('Error fetching todos:', error);
    return NextResponse.json(
      { error: 'Failed to fetch todos' },
      { status: 500 }
    );
  }
}
```

### app/api/todos/[id]/route.ts

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { todoDB, validation } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const todo = todoDB.getById(id);
    
    if (!todo || todo.userId !== session.userId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json(todo);
  } catch (error) {
    console.error('Error fetching todo:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const todo = todoDB.getById(id);
    
    if (!todo || todo.userId !== session.userId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await request.json();
    const errors = validation.validateTodoInput(body);
    
    if (errors) {
      return NextResponse.json({ errors }, { status: 400 });
    }

    const updated = todoDB.update(id, body);
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating todo:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const todo = todoDB.getById(id);
    
    if (!todo || todo.userId !== session.userId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    todoDB.delete(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting todo:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
```

## Type Definitions Available

You can use these types in your components and API routes:

```typescript
import {
  Todo,
  CreateTodoInput,
  UpdateTodoInput,
  Priority,
  ReminderOffset,
  RecurrencePattern,
  Subtask,
  Tag,
  User,
  Authenticator,
} from '@/lib/db';

// Example usage
const myTodo: Todo = {
  id: 'todo-123',
  userId: 'user-456',
  title: 'Buy milk',
  completed: false,
  priority: 'medium',
  dueDate: '2026-05-23',
  dueTime: '14:00',
  reminder: '1h',
  recurrence: 'daily',
  // ... other fields
};
```

## Database Operations Reference

### todoDB

```typescript
// Create
const todo = todoDB.create(userId, input);

// Read
const todo = todoDB.getById(id);
const todos = todoDB.getByUserId(userId);

// Update
const updated = todoDB.update(id, updates);

// Delete
todoDB.delete(id);

// Relations
const subtasks = todoDB.getSubtasks(todoId);
const tags = todoDB.getTags(todoId);
todoDB.addTag(todoId, tagId);
todoDB.removeTag(todoId, tagId);
```

### subtaskDB

```typescript
const subtask = subtaskDB.create(todoId, title, position);
const subtask = subtaskDB.getById(id);
const updated = subtaskDB.update(id, { title?, completed? });
subtaskDB.delete(id);
```

### tagDB

```typescript
const tag = tagDB.create(userId, name, color);
const tag = tagDB.getById(id);
const tags = tagDB.getByUserId(userId);
const updated = tagDB.update(id, { name?, color? });
tagDB.delete(id);
```

### userDB & authenticatorDB

```typescript
// Users
const user = userDB.create(id, username);
const user = userDB.getById(id);
const user = userDB.getByUsername(username);

// Authenticators (WebAuthn)
const auth = authenticatorDB.create(userId, credentialId, publicKey, signCount);
const auth = authenticatorDB.getByCredentialId(credentialId);
const auths = authenticatorDB.getByUserId(userId);
authenticatorDB.updateSignCount(id, newCount);
```

## What's Included in Phase 1

✅ Database schema with proper constraints and indexes
✅ Timezone handling (Singapore only)
✅ Type definitions for all entities
✅ Validation utilities (field-level and combined)
✅ CRUD operations for:
  - Todos (with subtasks and tags)
  - Subtasks
  - Tags
  - Users
  - Authenticators (WebAuthn)
✅ Cascading deletes
✅ Prepared statements (SQL injection safe)

## Next Steps: Phase 2

When you're ready, implement the API routes:
- POST /api/todos (create)
- GET /api/todos (list)
- GET /api/todos/:id (read)
- PUT /api/todos/:id (update)
- DELETE /api/todos/:id (delete)

Phase 2 will use these database functions and validation utilities to build the complete REST API.
