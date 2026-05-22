# Phase 1 Resources & File Manifest

All Phase 1 files are located in: `C:\Users\chron\Downloads\AI-SDLC-Workshop-Day1n2-main\`

## File Manifest

### Core Database Files (Copy to lib/)

| File | Destination | Size | Purpose |
|------|-------------|------|---------|
| `lib-timezone.ts` | `lib/timezone.ts` | 4.3 KB | Singapore timezone utilities |
| `lib-db.ts` | `lib/db.ts` | 20 KB | Complete database layer + CRUD + validation |

### Configuration Files (Copy to root/)

| File | Destination | Size | Purpose |
|------|-------------|------|---------|
| `tsconfig-json.txt` | `tsconfig.json` | 668 B | TypeScript configuration |
| `next-config.ts` | `next.config.ts` | 218 B | Next.js configuration |
| `todo-app-package.json` | `package.json` | 752 B | npm dependencies |

### Documentation Files

| File | Purpose | Lines |
|------|---------|-------|
| `PHASE_1_IMPLEMENTATION.md` | Setup & usage guide | 400+ |
| `PHASE_1_COMPLETE.md` | Summary & next steps | 300+ |
| `01-todo-crud-operations.md` | Complete PRP specification | 1000+ |

## Quick Copy Commands

Once you've created your Next.js project at `C:\Users\chron\Downloads\todo-app\`, run these commands:

```bash
cd C:\Users\chron\Downloads\todo-app\

# Copy database layer files
mkdir lib
copy "C:\Users\chron\Downloads\AI-SDLC-Workshop-Day1n2-main\lib-timezone.ts" lib\timezone.ts
copy "C:\Users\chron\Downloads\AI-SDLC-Workshop-Day1n2-main\lib-db.ts" lib\db.ts

# Copy config files (replace content of existing files)
# Edit tsconfig.json with content from tsconfig-json.txt
# Edit next.config.ts with content from next-config.ts
# Edit package.json with content from todo-app-package.json

# Install dependencies
npm install better-sqlite3
npm install --save-dev @types/better-sqlite3

# Start development
npm run dev
```

## File Dependencies

```
app/
  ├── page.tsx (uses todoDB, validation from lib/db.ts)
  ├── api/
  │   └── todos/
  │       ├── route.ts (uses todoDB, validation)
  │       └── [id]/
  │           └── route.ts (uses todoDB, validation)
  └── layout.tsx

lib/
  ├── timezone.ts ← lib-timezone.ts (used by db.ts)
  ├── db.ts ← lib-db.ts (imports getSingaporeNow from timezone.ts)
  └── auth.ts (not yet implemented - needed for session validation in API routes)

public/

next.config.ts ← next-config.ts
tsconfig.json ← tsconfig-json.txt
package.json ← todo-app-package.json
```

## What Each File Contains

### lib/timezone.ts
- `getSingaporeNow()` - Get current time in Singapore TZ (ISO 8601)
- `getTodayInSingapore()` - Get today's date (YYYY-MM-DD)
- `formatSingaporeDate()` - Format dates for display
- `addDaysToSingaporeDate()` - Add days to date
- `addWeeksToSingaporeDate()` - Add weeks to date
- `addMonthToSingaporeDate()` - Add months to date
- `addYearToSingaporeDate()` - Add years to date
- `calculateNextRecurrenceDate()` - Calculate next occurrence based on pattern
- `isPastDate()`, `isToday()`, `isFutureDate()` - Date comparison helpers

### lib/db.ts (20 KB, ~700 lines)

**Type Definitions:**
- `Todo` interface with all fields
- `CreateTodoInput` and `UpdateTodoInput` interfaces
- `Subtask`, `Tag`, `User`, `Authenticator` interfaces
- Type unions: `Priority`, `ReminderOffset`, `RecurrencePattern`

**Validation Object:**
- `validateTitle(title)`
- `validatePriority(priority)`
- `validateDate(date)`
- `validateTime(time, dueDate)`
- `validateReminder(reminder, dueDate)`
- `validateRecurrence(recurrence, dueDate, recurrenceEndDate)`
- `validateTodoInput(data)` - Combined validation returning error object

**Database Objects (CRUD):**

1. **todoDB**
   - `create(userId, data)` - Create new todo
   - `getById(id)` - Get single todo with subtasks + tags
   - `getByUserId(userId)` - Get all user's todos
   - `update(id, data)` - Update todo fields
   - `delete(id)` - Delete todo (cascades subtasks, tags)
   - `getSubtasks(todoId)` - Get todo's subtasks
   - `getTags(todoId)` - Get todo's tags
   - `addTag(todoId, tagId)` - Associate tag with todo
   - `removeTag(todoId, tagId)` - Remove tag from todo

2. **subtaskDB**
   - `create(todoId, title, position)` - Create subtask
   - `getById(id)` - Get single subtask
   - `update(id, data)` - Update subtask
   - `delete(id)` - Delete subtask

3. **tagDB**
   - `create(userId, name, color)` - Create tag
   - `getById(id)` - Get single tag
   - `getByUserId(userId)` - Get user's tags
   - `update(id, data)` - Update tag
   - `delete(id)` - Delete tag

4. **userDB**
   - `create(id, username)` - Create user
   - `getById(id)` - Get user
   - `getByUsername(username)` - Get user by username

5. **authenticatorDB**
   - `create()` - Create WebAuthn authenticator
   - `getById()` - Get authenticator
   - `getByCredentialId()` - Get by credential ID
   - `getByUserId()` - Get user's authenticators
   - `updateSignCount()` - Update signature counter
   - `delete()` - Delete authenticator

## Database Schema

```sql
-- Core tables
users (id, username, createdAt)
  ├── authenticators (id, userId, credentialId, credentialPublicKey, signCount, transports, createdAt)
  ├── todos (id, userId, title, description, completed, priority, dueDate, dueTime, reminder, recurrence, recurrenceEndDate, originalRecurringId, completedAt, createdAt, updatedAt)
  │   ├── subtasks (id, todoId, title, completed, position, createdAt, updatedAt)
  │   └── todo_tags (todoId, tagId) → tags
  └── tags (id, userId, name, color, createdAt)

-- Cascading deletes ensure data integrity
-- All tables use indexes for performance
```

## Usage Pattern

```typescript
// Import
import { todoDB, validation, calculateNextRecurrenceDate } from '@/lib/db';
import { getSingaporeNow, getTodayInSingapore } from '@/lib/timezone';

// Validate
const errors = validation.validateTodoInput(input);
if (errors) return handleErrors(errors);

// Create
const todo = todoDB.create(userId, {
  title: 'My task',
  priority: 'high',
  dueDate: '2026-05-25',
});

// Read with relations
const todo = todoDB.getById(todoId);
console.log(todo.subtasks); // Array<Subtask>
console.log(todo.tags);     // Array<Tag>

// Update
const updated = todoDB.update(todoId, {
  completed: true,
  dueDate: '2026-05-26',
});

// Delete (cascades)
todoDB.delete(todoId);

// Recurrence
if (todo.recurrence && todo.completed) {
  const nextDate = calculateNextRecurrenceDate(todo.dueDate, todo.recurrence);
  const nextTodo = todoDB.create(userId, {
    ...todo,
    dueDate: nextDate,
    completed: false,
  });
}
```

## Testing Phase 1

Create a test file to verify the database layer works:

```typescript
// lib/__tests__/db.test.ts
import { todoDB, validation, userDB } from '../db';

describe('todoDB', () => {
  const userId = 'test-user-123';

  // Create test user
  userDB.create(userId, 'testuser');

  it('should create a todo', () => {
    const todo = todoDB.create(userId, {
      title: 'Test todo',
      priority: 'high',
    });
    expect(todo.id).toBeDefined();
    expect(todo.title).toBe('Test todo');
  });

  it('should validate input', () => {
    const errors = validation.validateTodoInput({
      title: '', // Empty - invalid
    });
    expect(errors?.title).toBeDefined();
  });
});
```

## Performance Characteristics

- **Create Todo:** O(1) - Single INSERT
- **Read Todo:** O(log n) - Indexed by userId, dueDate, completed
- **Update Todo:** O(log n) - Indexed query + UPDATE
- **Delete Todo:** O(k) - k = number of subtasks and tag associations
- **List Todos:** O(n) - Full table scan by userId

All operations use prepared statements and are safe from SQL injection.

## Next Phase (Phase 2)

Phase 2 will implement 4 API routes:
- `POST /api/todos` - Uses `todoDB.create()` and `validation.validateTodoInput()`
- `GET /api/todos` - Uses `todoDB.getByUserId()`
- `GET /api/todos/:id` - Uses `todoDB.getById()`
- `PUT /api/todos/:id` - Uses `todoDB.update()` and validation
- `DELETE /api/todos/:id` - Uses `todoDB.delete()`

All routes will follow the pattern provided in `PHASE_1_IMPLEMENTATION.md`.

---

**Phase 1 Status:** ✅ Complete
**Ready for:** Phase 2 (API Routes)
**Estimated Time:** Phase 2 = 2-3 hours
