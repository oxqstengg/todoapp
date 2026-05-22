# Phase 2 Implementation Guide - API Routes

This guide shows how to set up and use the 4 TODO CRUD API endpoints.

## Files Created for Phase 2

### 1. **api-todos-route.ts** → Create as `app/api/todos/route.ts`
Main API route handling:
- `POST /api/todos` - Create new todo
- `GET /api/todos` - List todos with filtering, searching, and sorting

### 2. **api-todos-id-route.ts** → Create as `app/api/todos/[id]/route.ts`
Single todo operations:
- `GET /api/todos/:id` - Fetch single todo
- `PUT /api/todos/:id` - Update todo
- `DELETE /api/todos/:id` - Delete todo

### 3. **lib-auth.ts** → Create as `lib/auth.ts`
Session management:
- `getSession()` - Get current user session from cookie
- `createSession()` - Create session after login
- `clearSession()` - Clear session on logout
- `requireAuth()` - Middleware helper to enforce authentication

## Setup Instructions

### Step 1: Create Directory Structure

```bash
mkdir -p app/api/todos
```

### Step 2: Copy API Route Files

Copy the provided files:
- `api-todos-route.ts` → `app/api/todos/route.ts`
- `api-todos-id-route.ts` → `app/api/todos/[id]/route.ts`
- `lib-auth.ts` → `lib/auth.ts`

### Step 3: Update Environment Variables

Create `.env.local`:
```
AUTH_SECRET=your-super-secret-key-at-least-32-chars
```

### Step 4: Update package.json Dependencies

Add for JWT:
```bash
npm install jose
```

## API Endpoints Reference

### 1. POST /api/todos - Create Todo

**Request:**
```bash
curl -X POST http://localhost:3000/api/todos \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Buy groceries",
    "priority": "high",
    "dueDate": "2026-05-23",
    "dueTime": "14:00",
    "reminder": "1h"
  }'
```

**Response (201 Created):**
```json
{
  "id": "todo-1716391335623-abc123",
  "userId": "user-123",
  "title": "Buy groceries",
  "description": null,
  "completed": false,
  "priority": "high",
  "dueDate": "2026-05-23",
  "dueTime": "14:00",
  "reminder": "1h",
  "recurrence": null,
  "recurrenceEndDate": null,
  "originalRecurringId": null,
  "completedAt": null,
  "createdAt": "2026-05-22T15:22:15.975Z",
  "updatedAt": "2026-05-22T15:22:15.975Z",
  "subtasks": [],
  "tags": []
}
```

**Error (400 Bad Request):**
```json
{
  "errors": {
    "title": "Title is required",
    "dueTime": "Time requires a due date"
  }
}
```

**Error (401 Unauthorized):**
```json
{
  "error": "Not authenticated"
}
```

### 2. GET /api/todos - List Todos

**Request with filters:**
```bash
# Get all incomplete high-priority todos due before May 30
curl "http://localhost:3000/api/todos?completed=false&priority=high&dueBefore=2026-05-30"

# Search for todos containing "meeting"
curl "http://localhost:3000/api/todos?search=meeting"

# Sort by due date ascending
curl "http://localhost:3000/api/todos?sortBy=dueDate&sortOrder=asc"

# Filter by tag
curl "http://localhost:3000/api/todos?tag=tag-123"
```

**Query Parameters:**
- `completed?: boolean` - Filter by status
- `priority?: string` - Filter by priority (high, medium, low)
- `search?: string` - Search title (case-insensitive)
- `tag?: string` - Filter by tag ID
- `dueAfter?: YYYY-MM-DD` - Todos due after date
- `dueBefore?: YYYY-MM-DD` - Todos due before date
- `sortBy?: string` - Sort by: dueDate, priority, created, updated
- `sortOrder?: string` - asc or desc

**Response (200 OK):**
```json
{
  "todos": [
    {
      "id": "todo-1",
      "userId": "user-123",
      "title": "Buy groceries",
      "completed": false,
      "priority": "high",
      "dueDate": "2026-05-23",
      "dueTime": "14:00",
      "reminder": "1h",
      "recurrence": null,
      "recurrenceEndDate": null,
      "originalRecurringId": null,
      "completedAt": null,
      "createdAt": "2026-05-22T15:22:15.975Z",
      "updatedAt": "2026-05-22T15:22:15.975Z",
      "subtasks": [],
      "tags": []
    }
  ],
  "total": 1
}
```

### 3. GET /api/todos/:id - Get Single Todo

**Request:**
```bash
curl http://localhost:3000/api/todos/todo-1716391335623-abc123
```

**Response (200 OK):**
```json
{
  "id": "todo-1716391335623-abc123",
  "userId": "user-123",
  "title": "Buy groceries",
  "description": null,
  "completed": false,
  "priority": "high",
  "dueDate": "2026-05-23",
  "dueTime": "14:00",
  "reminder": "1h",
  "recurrence": null,
  "recurrenceEndDate": null,
  "originalRecurringId": null,
  "completedAt": null,
  "createdAt": "2026-05-22T15:22:15.975Z",
  "updatedAt": "2026-05-22T15:22:15.975Z",
  "subtasks": [
    {
      "id": "subtask-1",
      "todoId": "todo-1716391335623-abc123",
      "title": "Buy milk",
      "completed": false,
      "position": 0,
      "createdAt": "2026-05-22T15:22:15.975Z",
      "updatedAt": "2026-05-22T15:22:15.975Z"
    }
  ],
  "tags": [
    {
      "id": "tag-1",
      "userId": "user-123",
      "name": "shopping",
      "color": "#3B82F6",
      "createdAt": "2026-05-22T15:22:15.975Z"
    }
  ]
}
```

### 4. PUT /api/todos/:id - Update Todo

**Request:**
```bash
curl -X PUT http://localhost:3000/api/todos/todo-1716391335623-abc123 \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Buy groceries and cook",
    "priority": "medium",
    "completed": false
  }'
```

**Response (200 OK) - Non-recurring:**
```json
{
  "todo": {
    "id": "todo-1716391335623-abc123",
    "userId": "user-123",
    "title": "Buy groceries and cook",
    "completed": false,
    "priority": "medium",
    "dueDate": "2026-05-23",
    "dueTime": "14:00",
    "reminder": "1h",
    "recurrence": null,
    "recurrenceEndDate": null,
    "originalRecurringId": null,
    "completedAt": null,
    "createdAt": "2026-05-22T15:22:15.975Z",
    "updatedAt": "2026-05-22T15:23:45.890Z",
    "subtasks": [],
    "tags": []
  }
}
```

**Response (200 OK) - Completing Recurring Todo:**
```json
{
  "todo": {
    "id": "todo-daily-1",
    "userId": "user-123",
    "title": "Daily standup",
    "completed": true,
    "priority": "medium",
    "dueDate": "2026-05-22",
    "dueTime": "09:00",
    "reminder": "15m",
    "recurrence": "daily",
    "recurrenceEndDate": null,
    "originalRecurringId": null,
    "completedAt": "2026-05-22T15:23:45.890Z",
    "createdAt": "2026-05-22T15:22:15.975Z",
    "updatedAt": "2026-05-22T15:23:45.890Z",
    "subtasks": [],
    "tags": []
  },
  "nextInstance": {
    "id": "todo-daily-2",
    "userId": "user-123",
    "title": "Daily standup",
    "completed": false,
    "priority": "medium",
    "dueDate": "2026-05-23",
    "dueTime": "09:00",
    "reminder": "15m",
    "recurrence": "daily",
    "recurrenceEndDate": null,
    "originalRecurringId": null,
    "completedAt": null,
    "createdAt": "2026-05-22T15:23:45.890Z",
    "updatedAt": "2026-05-22T15:23:45.890Z",
    "subtasks": [],
    "tags": []
  }
}
```

### 5. DELETE /api/todos/:id - Delete Todo

**Request:**
```bash
curl -X DELETE http://localhost:3000/api/todos/todo-1716391335623-abc123
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Todo \"Buy groceries\" deleted"
}
```

**Cascading Deletes:**
- All subtasks associated with todo
- All todo_tags associations
- Tags table entries are NOT deleted (reusable)

## Testing the API

### Using curl

```bash
# Create todo
curl -X POST http://localhost:3000/api/todos \
  -H "Content-Type: application/json" \
  -d '{"title":"Test","priority":"high","dueDate":"2026-05-25"}'

# List todos
curl http://localhost:3000/api/todos

# Get single todo
curl http://localhost:3000/api/todos/todo-xxx

# Update todo
curl -X PUT http://localhost:3000/api/todos/todo-xxx \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete todo
curl -X DELETE http://localhost:3000/api/todos/todo-xxx
```

### Using JavaScript/Fetch

```typescript
// Create todo
const response = await fetch('/api/todos', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: 'Buy milk',
    priority: 'medium',
    dueDate: '2026-05-25',
  }),
});
const todo = await response.json();

// List todos
const listResponse = await fetch('/api/todos?priority=high&sortBy=dueDate');
const { todos, total } = await listResponse.json();

// Get single todo
const getResponse = await fetch(`/api/todos/${todo.id}`);
const fullTodo = await getResponse.json();

// Update todo
const updateResponse = await fetch(`/api/todos/${todo.id}`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ completed: true }),
});
const updated = await updateResponse.json();

// Delete todo
await fetch(`/api/todos/${todo.id}`, { method: 'DELETE' });
```

## Session Management (lib/auth.ts)

### In API Routes

All endpoints use `getSession()` automatically:
```typescript
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }
  // Use session.userId
}
```

### Creating Session (after WebAuthn verification)

```typescript
import { createSession } from '@/lib/auth';

// After WebAuthn verification succeeds
await createSession(userId, username);
// Session cookie is set automatically
```

### Clearing Session (on logout)

```typescript
import { clearSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  await clearSession();
  return NextResponse.json({ success: true });
}
```

## Error Handling

All endpoints follow these error patterns:

**400 Bad Request** - Input validation failed
```json
{
  "errors": {
    "fieldName": "Error message for this field"
  }
}
```

**401 Unauthorized** - No valid session
```json
{
  "error": "Not authenticated"
}
```

**403 Forbidden** - User trying to access/modify another user's todo
```json
{
  "error": "Forbidden"
}
```

**404 Not Found** - Todo doesn't exist (never shows 403 to prevent information leakage)
```json
{
  "error": "Not found"
}
```

**500 Internal Server Error** - Database or unexpected error
```json
{
  "error": "Failed to create todo"
}
```

## Recurring Todo Logic

When completing a recurring todo:
1. Current todo is marked `completed: true` with `completedAt` timestamp
2. Next instance is automatically created with:
   - Same title, priority, tags, reminder, recurrence pattern
   - Due date calculated based on recurrence pattern
   - `completed: false`
3. Response includes both original todo and new instance

**Recurrence End Date Handling:**
- If `recurrenceEndDate` is set and the next calculated date would exceed it, no new instance is created
- Last instance simply completes without creating a successor

## What's Included in Phase 2

✅ POST /api/todos - Create todo with validation
✅ GET /api/todos - List with filtering, searching, sorting
✅ GET /api/todos/:id - Fetch single todo with relations
✅ PUT /api/todos/:id - Update with recurring todo support
✅ DELETE /api/todos/:id - Delete with cascading deletes
✅ Session management - JWT in HTTP-only cookies
✅ Authorization checks - User-scoped queries
✅ Error handling - Proper HTTP status codes
✅ Validation - Reuses Phase 1 validation utilities

## Next Steps: Phase 3

Phase 3 will implement React components to use these API endpoints:
- `TodoList` component displaying todos
- `TodoForm` component for creating/editing
- Custom hooks for API calls with optimistic updates
- Error display and loading states

All components will use the API endpoints created in Phase 2.
