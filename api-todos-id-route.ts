/**
 * GET /api/todos/:id - Fetch a single todo
 * PUT /api/todos/:id - Update a todo
 * DELETE /api/todos/:id - Delete a todo
 * 
 * File: app/api/todos/[id]/route.ts
 */

import { NextRequest, NextResponse } from 'next/server';
import { todoDB, validation, UpdateTodoInput } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { calculateNextRecurrenceDate, getTodayInSingapore } from '@/lib/timezone';

/**
 * GET /api/todos/:id
 * Fetch a single todo with all relationships (subtasks, tags)
 * 
 * Response: 200 OK
 * {
 *   id: string
 *   userId: string
 *   title: string
 *   description: string
 *   completed: boolean
 *   priority: string
 *   dueDate: string | null
 *   dueTime: string | null
 *   reminder: string | null
 *   recurrence: string | null
 *   recurrenceEndDate: string | null
 *   completedAt: string | null
 *   createdAt: string
 *   updatedAt: string
 *   subtasks: Subtask[]
 *   tags: Tag[]
 * }
 * 
 * Error responses:
 * - 401 Unauthorized: Not authenticated
 * - 404 Not Found: Todo not found or belongs to different user
 * - 500 Internal Server Error: Database error
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const todo = todoDB.getById(id);

    // Check existence and ownership
    if (!todo || todo.userId !== session.userId) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(todo);
  } catch (error) {
    console.error('Error fetching todo:', error);
    return NextResponse.json(
      { error: 'Failed to fetch todo' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/todos/:id
 * Update a todo. For recurring todos being completed, creates next instance.
 * 
 * Request body (all fields optional):
 * {
 *   title?: string
 *   priority?: 'high' | 'medium' | 'low'
 *   dueDate?: 'YYYY-MM-DD' | null
 *   dueTime?: 'HH:MM' | null
 *   reminder?: '15m' | '30m' | '1h' | '2h' | '1d' | '2d' | '1w' | null
 *   recurrence?: 'daily' | 'weekly' | 'monthly' | 'yearly' | null
 *   recurrenceEndDate?: 'YYYY-MM-DD' | null
 *   completed?: boolean
 *   description?: string
 * }
 * 
 * Response: 200 OK
 * For non-recurring todos:
 * {
 *   todo: Todo
 * }
 * 
 * For recurring todos being completed (if next instance created):
 * {
 *   todo: Todo,
 *   nextInstance: Todo
 * }
 * 
 * Error responses:
 * - 400 Bad Request: Validation failed
 * - 401 Unauthorized: Not authenticated
 * - 403 Forbidden: Todo belongs to different user
 * - 404 Not Found: Todo not found
 * - 500 Internal Server Error: Database error
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const todo = todoDB.getById(id);

    // Check existence and ownership
    if (!todo) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    if (todo.userId !== session.userId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    const body = await request.json();

    // Validate input
    const errors = validation.validateTodoInput(body);
    if (errors) {
      return NextResponse.json(
        { errors },
        { status: 400 }
      );
    }

    // Update todo
    const updated = todoDB.update(id, body as UpdateTodoInput);

    // Handle recurring todo completion
    let nextInstance: any = null;
    if (
      body.completed === true &&
      todo.recurrence &&
      todo.dueDate &&
      (!todo.recurrenceEndDate || todo.dueDate < todo.recurrenceEndDate)
    ) {
      // Calculate next due date
      const nextDueDate = calculateNextRecurrenceDate(todo.dueDate, todo.recurrence);

      // Check if recurrence end date has been reached
      if (!todo.recurrenceEndDate || nextDueDate <= todo.recurrenceEndDate) {
        // Create next instance
        nextInstance = todoDB.create(session.userId, {
          title: todo.title,
          description: todo.description,
          priority: todo.priority,
          dueDate: nextDueDate,
          dueTime: todo.dueTime,
          reminder: todo.reminder,
          recurrence: todo.recurrence,
          recurrenceEndDate: todo.recurrenceEndDate,
        });

        // Copy tags to next instance
        if (todo.tags && todo.tags.length > 0) {
          for (const tag of todo.tags) {
            todoDB.addTag(nextInstance.id, tag.id);
          }
        }
      }
    }

    return NextResponse.json({
      todo: updated,
      ...(nextInstance && { nextInstance }),
    });
  } catch (error) {
    console.error('Error updating todo:', error);
    return NextResponse.json(
      { error: 'Failed to update todo' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/todos/:id
 * Delete a todo. Cascades delete to subtasks and removes tag associations.
 * 
 * Response: 200 OK
 * {
 *   success: true,
 *   message: string
 * }
 * 
 * Cascading deletes:
 * - All subtasks of the todo
 * - All todo_tags associations
 * - NOTE: Does NOT delete tags (tags can be reused)
 * 
 * Error responses:
 * - 401 Unauthorized: Not authenticated
 * - 403 Forbidden: Todo belongs to different user
 * - 404 Not Found: Todo not found
 * - 500 Internal Server Error: Database error
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const todo = todoDB.getById(id);

    // Check existence and ownership
    if (!todo) {
      return NextResponse.json(
        { error: 'Not found' },
        { status: 404 }
      );
    }

    if (todo.userId !== session.userId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Delete todo (cascades subtasks and tags)
    todoDB.delete(id);

    return NextResponse.json({
      success: true,
      message: `Todo "${todo.title}" deleted`,
    });
  } catch (error) {
    console.error('Error deleting todo:', error);
    return NextResponse.json(
      { error: 'Failed to delete todo' },
      { status: 500 }
    );
  }
}
